// Minimal, dependency-free OpenStreetMap PBF reader (https://wiki.openstreetmap.org/wiki/PBF_Format).
// Streams blobs from disk, inflates them with node:zlib and decodes the protobuf by hand.
// Handles dense nodes, plain nodes, ways and relations; metadata (info / denseinfo) is skipped.
import { closeSync, openSync, readSync } from "node:fs";
import { inflateSync } from "node:zlib";

const td = new TextDecoder();

class Pb {
  constructor(buf, pos = 0, end = buf.length) {
    this.buf = buf;
    this.pos = pos;
    this.end = end;
  }
  get more() {
    return this.pos < this.end;
  }
  varint() {
    // plain Number maths: exact up to 2^53, enough for OSM ids and coordinates
    let val = 0, mul = 1, b;
    do {
      b = this.buf[this.pos++];
      val += (b & 0x7f) * mul;
      mul *= 128;
    } while (b & 0x80);
    return val;
  }
  svarint() {
    const v = this.varint();
    return v % 2 === 0 ? v / 2 : -(v + 1) / 2;
  }
  key() {
    const t = this.varint();
    return [Math.floor(t / 8), t & 7];
  }
  bytes() {
    const len = this.varint();
    const start = this.pos;
    this.pos += len;
    return this.buf.subarray(start, start + len);
  }
  sub() {
    const len = this.varint();
    const p = new Pb(this.buf, this.pos, this.pos + len);
    this.pos += len;
    return p;
  }
  skip(wire) {
    if (wire === 0) this.varint();
    else if (wire === 1) this.pos += 8;
    else if (wire === 2) {
      const len = this.varint(); // read first: `pos += varint()` would use the stale pos
      this.pos += len;
    }
    else if (wire === 5) this.pos += 4;
    else throw new Error(`unsupported protobuf wire type ${wire}`);
  }
  /** Packed repeated varints, optionally zigzag-signed and delta-coded. */
  packed(signed = false, delta = false) {
    const p = this.sub();
    const out = [];
    let acc = 0;
    while (p.more) {
      const v = signed ? p.svarint() : p.varint();
      acc = delta ? acc + v : v;
      out.push(acc);
    }
    return out;
  }
}

function tagsOf(keys, vals, st) {
  if (!keys.length) return null;
  const t = {};
  for (let i = 0; i < keys.length; i++) t[st[keys[i]]] = st[vals[i]];
  return t;
}

function readBlob(fd, pos, size) {
  const buf = Buffer.allocUnsafe(size);
  readSync(fd, buf, 0, size, pos);
  return buf;
}

/** Iterate over the file's blobs, yielding [type, decompressed data]. */
function* blobs(path) {
  const fd = openSync(path, "r");
  try {
    let pos = 0;
    const lenBuf = Buffer.alloc(4);
    for (;;) {
      if (readSync(fd, lenBuf, 0, 4, pos) < 4) return;
      const hlen = lenBuf.readUInt32BE(0);
      pos += 4;
      const hp = new Pb(readBlob(fd, pos, hlen));
      pos += hlen;
      let type = "", dataSize = 0;
      while (hp.more) {
        const [f, w] = hp.key();
        if (f === 1) type = td.decode(hp.bytes());
        else if (f === 3) dataSize = hp.varint();
        else hp.skip(w);
      }
      const bp = new Pb(readBlob(fd, pos, dataSize));
      pos += dataSize;
      let data = null;
      while (bp.more) {
        const [f, w] = bp.key();
        if (f === 1) data = bp.bytes();
        else if (f === 3) data = inflateSync(bp.bytes());
        else if (f === 4 || f === 7) throw new Error("lzma/zstd PBF blobs are not supported");
        else bp.skip(w);
      }
      if (data) yield [type, data];
    }
  } finally {
    closeSync(fd);
  }
}

/**
 * Read a .osm.pbf file.
 * handlers: { node(id, lat, lon, tags|null), way(id, refs, tags|null), relation(id, members, tags|null) }
 * members are { type: "node" | "way" | "relation", ref, role }.
 * Omit a handler to skip decoding that element type (much faster).
 */
export function readPbf(path, handlers) {
  const MTYPE = ["node", "way", "relation"];
  for (const [type, data] of blobs(path)) {
    if (type !== "OSMData") continue;
    const p = new Pb(data);
    const st = [];
    const groups = [];
    let gran = 100, latOff = 0, lonOff = 0;
    while (p.more) {
      const [f, w] = p.key();
      if (f === 1) {
        const s = p.sub();
        while (s.more) {
          const [sf, sw] = s.key();
          if (sf === 1) st.push(td.decode(s.bytes()));
          else s.skip(sw);
        }
      } else if (f === 2) groups.push(p.sub());
      else if (f === 17) gran = p.varint();
      else if (f === 19) latOff = p.varint();
      else if (f === 20) lonOff = p.varint();
      else p.skip(w);
    }
    const lat = (v) => 1e-9 * (latOff + gran * v);
    const lon = (v) => 1e-9 * (lonOff + gran * v);

    for (const g of groups) {
      while (g.more) {
        const [f, w] = g.key();
        if (f === 2 && handlers.node) {
          // DenseNodes
          const d = g.sub();
          let ids = [], lats = [], lons = [], kv = [];
          while (d.more) {
            const [df, dw] = d.key();
            if (df === 1) ids = d.packed(true, true);
            else if (df === 8) lats = d.packed(true, true);
            else if (df === 9) lons = d.packed(true, true);
            else if (df === 10) kv = d.packed();
            else d.skip(dw);
          }
          let k = 0;
          for (let i = 0; i < ids.length; i++) {
            let tags = null;
            while (k < kv.length && kv[k] !== 0) {
              tags ??= {};
              tags[st[kv[k]]] = st[kv[k + 1]];
              k += 2;
            }
            k++;
            handlers.node(ids[i], lat(lats[i]), lon(lons[i]), tags);
          }
        } else if (f === 1 && handlers.node) {
          const n = g.sub();
          let id = 0, la = 0, lo = 0, keys = [], vals = [];
          while (n.more) {
            const [nf, nw] = n.key();
            if (nf === 1) id = n.svarint();
            else if (nf === 2) keys = n.packed();
            else if (nf === 3) vals = n.packed();
            else if (nf === 8) la = n.svarint();
            else if (nf === 9) lo = n.svarint();
            else n.skip(nw);
          }
          handlers.node(id, lat(la), lon(lo), tagsOf(keys, vals, st));
        } else if (f === 3 && handlers.way) {
          const wy = g.sub();
          let id = 0, keys = [], vals = [], refs = [];
          while (wy.more) {
            const [wf, ww] = wy.key();
            if (wf === 1) id = wy.varint();
            else if (wf === 2) keys = wy.packed();
            else if (wf === 3) vals = wy.packed();
            else if (wf === 8) refs = wy.packed(true, true);
            else wy.skip(ww);
          }
          handlers.way(id, refs, tagsOf(keys, vals, st));
        } else if (f === 4 && handlers.relation) {
          const r = g.sub();
          let id = 0, keys = [], vals = [], roles = [], mem = [], types = [];
          while (r.more) {
            const [rf, rw] = r.key();
            if (rf === 1) id = r.varint();
            else if (rf === 2) keys = r.packed();
            else if (rf === 3) vals = r.packed();
            else if (rf === 8) roles = r.packed();
            else if (rf === 9) mem = r.packed(true, true);
            else if (rf === 10) types = r.packed();
            else r.skip(rw);
          }
          const members = mem.map((ref, i) => ({ type: MTYPE[types[i]], ref, role: st[roles[i]] }));
          handlers.relation(id, members, tagsOf(keys, vals, st));
        } else g.skip(w);
      }
    }
  }
}
