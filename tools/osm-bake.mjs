// Bake OpenStreetMap data for all of Dhaka into the game's streamed tile format.
// x = east, z = south (north is -z), metres from the origin at Karwan Bazar.
//
// Usage: node tools/osm-bake.mjs [in.osm.pbf] [outDir]
//   in:  data/raw/bangladesh-latest.osm.pbf (Geofabrik extract, see README)
//   out: public/world/dhaka/
//
// Output:
//   index.json        origin, bounds, tile size, roads, rails, canals, big water/parks, places, landmarks, tile list
//   t/<i>_<j>.json    buildings, small water/parks, mosques and named shops/services in the tile
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { readPbf } from "./osm-pbf.mjs";

const IN = process.argv[2] ?? "data/raw/bangladesh-latest.osm.pbf";
const OUT = process.argv[3] ?? "public/world/dhaka";
// optional: machine-detected footprints from Overture Maps (tools/overture-buildings.py) for blocks OSM lacks
const OVERTURE = process.argv[4] ?? "data/raw/overture-dhaka.json";
// optional: measured heights on the game grid from Google Open Buildings 2.5D (tools/building-heights.py)
const HEIGHTS = process.argv[5] ?? "data/raw/dhaka-heights.bin";
// Dhaka North + South city corporations, Uttara down to the Buriganga
const BOX = { s: 23.68, w: 90.33, n: 23.885, e: 90.5 };
const LAT0 = 23.744;
const LON0 = 90.393;
const KX = Math.cos((LAT0 * Math.PI) / 180) * 111320;
const KZ = 110540;
const TILE = 400;

const ROAD_WIDTH = {
  motorway: 16, trunk: 16, primary: 14, secondary: 11, tertiary: 9,
  motorway_link: 8, trunk_link: 8, primary_link: 8, secondary_link: 7, tertiary_link: 7,
  unclassified: 6, residential: 5, living_street: 4, service: 3.5,
};
const PARK_LANDUSE = new Set(["grass", "recreation_ground", "cemetery", "forest", "meadow", "village_green", "orchard"]);

const r1 = (v) => Math.round(v * 10) / 10;
const projX = (lon) => r1((lon - LON0) * KX);
const projZ = (lat) => r1(-(lat - LAT0) * KZ);
const inBox = (lat, lon) => lat >= BOX.s && lat <= BOX.n && lon >= BOX.w && lon <= BOX.e;

function hash(id) {
  let x = id % 2147483647 | 0;
  x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
  return (x >>> 0) / 4294967295;
}
function area(p) {
  let a = 0;
  for (let i = 0; i < p.length; i += 2) {
    const j = (i + 2) % p.length;
    a += p[i] * p[j + 1] - p[j] * p[i + 1];
  }
  return Math.abs(a / 2);
}
function centroid(p) {
  let x = 0, z = 0;
  for (let i = 0; i < p.length; i += 2) { x += p[i]; z += p[i + 1]; }
  return [x / (p.length / 2), z / (p.length / 2)];
}
function extent(p) {
  let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
  for (let i = 0; i < p.length; i += 2) {
    a = Math.min(a, p[i]); b = Math.max(b, p[i]);
    c = Math.min(c, p[i + 1]); d = Math.max(d, p[i + 1]);
  }
  return Math.max(b - a, d - c);
}
function stripClose(p) {
  if (p.length >= 4 && p[0] === p[p.length - 2] && p[1] === p[p.length - 1]) p.splice(-2, 2);
  return p;
}
const tileKey = (x, z) => `${Math.floor(x / TILE)}_${Math.floor(z / TILE)}`;

// ---------------------------------------------------------------- pass 1: multipolygon relations
const t0 = Date.now();
const relWant = (t) => t && t.type === "multipolygon" && (t.building || t.natural === "water" || t.water || t.leisure === "park" || PARK_LANDUSE.has(t.landuse));
const rels = [];
const relWays = new Set();
readPbf(IN, {
  relation(id, members, tags) {
    if (!relWant(tags)) return;
    const outer = members.filter((m) => m.type === "way" && m.role !== "inner").map((m) => m.ref);
    if (!outer.length) return;
    rels.push({ id, tags, outer });
    for (const w of outer) relWays.add(w);
  },
});
console.log(`pass 1: ${rels.length} multipolygons (${((Date.now() - t0) / 1000).toFixed(1)}s)`);

// ---------------------------------------------------------------- pass 2: nodes + ways
// node ids arrive sorted, so a growable typed array + binary search keeps millions of nodes cheap
let cap = 1 << 22, nn = 0;
let nodeId = new Float64Array(cap), nodeX = new Float32Array(cap), nodeZ = new Float32Array(cap);
let sorted = true;
const pois = [];
const wayGeom = new Map(); // relation member way id -> node ids
const ways = [];
readPbf(IN, {
  node(id, lat, lon, tags) {
    if (!inBox(lat, lon)) return;
    if (nn === cap) {
      cap *= 2;
      const a = new Float64Array(cap); a.set(nodeId); nodeId = a;
      const b = new Float32Array(cap); b.set(nodeX); nodeX = b;
      const c = new Float32Array(cap); c.set(nodeZ); nodeZ = c;
    }
    if (nn && id < nodeId[nn - 1]) sorted = false;
    nodeId[nn] = id; nodeX[nn] = projX(lon); nodeZ[nn] = projZ(lat);
    nn++;
    if (tags && (tags.name || tags.amenity === "place_of_worship")) pois.push({ x: projX(lon), z: projZ(lat), tags });
    else if (tags && (tags.highway === "bus_stop" || tags.highway === "traffic_signals" || tags.amenity === "fuel"))
      pois.push({ x: projX(lon), z: projZ(lat), tags });
  },
  way(id, refs, tags) {
    if (relWays.has(id)) wayGeom.set(id, refs);
    if (!tags) return;
    if ((tags.highway && ROAD_WIDTH[tags.highway]) || tags.building || tags.natural === "water" || tags.waterway ||
      tags.leisure === "park" || PARK_LANDUSE.has(tags.landuse) ||
      tags.railway === "rail" || tags.railway === "subway" || tags.railway === "light_rail")
      ways.push({ id, refs, tags });
  },
});
if (!sorted) throw new Error("PBF nodes are not sorted by id; re-sort the extract first");
console.log(`pass 2: ${nn} nodes in Dhaka, ${ways.length} candidate ways (${((Date.now() - t0) / 1000).toFixed(1)}s)`);

function find(id) {
  let lo = 0, hi = nn - 1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    const v = nodeId[m];
    if (v === id) return m;
    if (v < id) lo = m + 1;
    else hi = m - 1;
  }
  return -1;
}
/** Projected path; ways that leave the box keep their longest inside run. ids (optional) receives the kept node ids. */
function path(refs, ids = null) {
  let best = [], cur = [], bestIds = [], curIds = [];
  for (const id of refs) {
    const i = find(id);
    if (i < 0) {
      if (cur.length > best.length) [best, bestIds] = [cur, curIds];
      cur = [];
      curIds = [];
      continue;
    }
    cur.push(r1(nodeX[i]), r1(nodeZ[i]));
    curIds.push(id);
  }
  if (cur.length > best.length) [best, bestIds] = [cur, curIds];
  if (ids) ids.push(...bestIds);
  return best;
}

// ---------------------------------------------------------------- elevation: flyovers, expressway, metro viaduct
// Elevated ways (bridge / viaduct / layer > 0) rise from "touchdown" nodes they share with ground-level ways at a
// road-like slope, up to a deck height set by their layer. Short canal bridges become gentle humps; flyovers get
// real ramps; Metro Line 6 (railway=subway on a viaduct) sits on its 12 m deck.
const isElevated = (t) => !t.tunnel && ((t.bridge && t.bridge !== "no") || Number(t.layer) > 0);
const isRoad = (t) => t.highway && ROAD_WIDTH[t.highway];
const isRail = (t) => t.railway === "rail" || t.railway === "subway" || t.railway === "light_rail";
const deckOf = (t) => (isRail(t) ? (t.railway === "subway" || t.railway === "light_rail" ? 12 : 7.5) : 7.5 * Math.max(1, Math.min(3, Number(t.layer) || 1)));

function elevationField(kind, slope) {
  const touch = new Set();
  const adj = new Map(); // node id -> [[id, metres]]
  const link = (a, b, d) => {
    if (!adj.has(a)) adj.set(a, []);
    adj.get(a).push([b, d]);
  };
  for (const w of ways) {
    if (!kind(w.tags)) continue;
    if (!isElevated(w.tags)) {
      for (const id of w.refs) touch.add(id);
      continue;
    }
    for (let k = 1; k < w.refs.length; k++) {
      const a = find(w.refs[k - 1]), b = find(w.refs[k]);
      if (a < 0 || b < 0) continue;
      const d = Math.hypot(nodeX[a] - nodeX[b], nodeZ[a] - nodeZ[b]);
      link(w.refs[k - 1], w.refs[k], d);
      link(w.refs[k], w.refs[k - 1], d);
    }
  }
  // multi-source Dijkstra from touchdowns over the elevated network
  const dist = new Map();
  const heap = [];
  const pushH = (d, id) => {
    heap.push([d, id]);
    for (let i = heap.length - 1; i > 0;) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const popH = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };
  for (const id of adj.keys()) if (touch.has(id)) { dist.set(id, 0); pushH(0, id); }
  while (heap.length) {
    const [d, id] = popH();
    if (d > dist.get(id)) continue;
    for (const [n, w] of adj.get(id)) {
      const nd = d + w;
      if (nd < (dist.get(n) ?? Infinity)) { dist.set(n, nd); pushH(nd, n); }
    }
  }
  return (id, deck) => (adj.has(id) ? Math.min(deck, slope * (dist.get(id) ?? Infinity)) : 0);
}
const roadLift = elevationField(isRoad, 0.065);
const railLift = elevationField(isRail, 0.035);
/** Heights for an elevated way's kept points, or null when it stays (nearly) on the ground. */
function lift(w, ids, fn) {
  if (!isElevated(w.tags)) return null;
  const deck = deckOf(w.tags);
  const e = ids.map((id) => r1(fn(id, deck)));
  return Math.max(...e) > 0.3 ? e : null;
}
let elevated = 0;

// ---------------------------------------------------------------- classify
const roads = [], canals = [], rails = [];
const bigWater = [], bigParks = [];
const tiles = new Map();
const tileOf = (x, z) => {
  const k = tileKey(x, z);
  let t = tiles.get(k);
  if (!t) tiles.set(k, (t = { buildings: [], water: [], parks: [], mosques: [], shops: [], stops: [], fuel: [] }));
  return t;
};
let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
let tagged = 0, measured = 0;
const calib = []; // [mapped height, measured height] pairs
const pendingMeasured = []; // buildings whose height comes from the measured grid
const pendingBuildings = [];

// measured heights grid: header minX, minZ (float32), width, height (uint32), then uint16 decimetres
let heightGrid = null;
if (existsSync(HEIGHTS)) {
  const buf = readFileSync(HEIGHTS);
  const hx = buf.readFloatLE(0), hz = buf.readFloatLE(4), w = buf.readUInt32LE(8), hh = buf.readUInt32LE(12);
  heightGrid = { x0: hx, z0: hz, w, h: hh, cell: 4, v: new Uint16Array(buf.buffer, buf.byteOffset + 16, w * hh) };
}
/** Typical measured height (m) inside a footprint, or 0 when the grid has nothing there. */
function measuredHeight(p) {
  if (!heightGrid) return 0;
  const g = heightGrid;
  let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
  for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); b = Math.max(b, p[i]); c = Math.min(c, p[i + 1]); d = Math.max(d, p[i + 1]); }
  const vals = [];
  for (let z = c + g.cell / 2; z < d; z += g.cell)
    for (let x = a + g.cell / 2; x < b; x += g.cell) {
      let inside = false;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1];
        if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
      }
      if (!inside) continue;
      const col = Math.floor((x - g.x0) / g.cell), row = Math.floor((z - g.z0) / g.cell);
      if (col < 0 || row < 0 || col >= g.w || row >= g.h) continue;
      const v = g.v[row * g.w + col];
      if (v) vals.push(v);
    }
  if (vals.length < 2) return 0;
  vals.sort((x, y) => x - y);
  return vals[Math.floor(vals.length * 0.75)] / 10;
}

function addBuilding(id, t, p) {
  if (t.location === "underground" || Number(t.layer) < 0 || t.building === "bridge" || t.building === "roof") return;
  stripClose(p);
  if (p.length < 6) return;
  const a = area(p);
  if (a < 12) return;
  let h = Number.parseFloat(t.height), raw = 0;
  const levels = Number.parseFloat(t["building:levels"]);
  if (h > 0) tagged++;
  else if (levels > 0) {
    h = levels * 3.2;
    tagged++;
  }
  if (h > 0 && heightGrid) {
    // check the measured grid against buildings whose height is mapped
    const m = measuredHeight(p);
    if (m > 0) calib.push([h, m]);
  } else if ((h = measuredHeight(p)) >= 2.5) {
    raw = h; // calibrated against mapped heights once every building is in (see below)
    measured++;
  } else {
    const r = hash(id);
    // Dhaka: mostly 4-10 storeys; tiny sheds low, large footprints taller
    const base = a < 40 ? 1 + r * 2 : a < 300 ? 4 + r * 6 : 6 + r * 10;
    h = Math.round(base) * 3.2;
  }
  const b = { h: r1(Math.min(h, 160)), p };
  if (raw) pendingMeasured.push(b), (b.raw = raw);
  const name = t["name:en"] ?? t.name;
  if (name) b.n = name;
  if (t.building === "mosque" || t.amenity === "place_of_worship") b.k = "m";
  else if (t.building === "commercial" || t.building === "office" || t.office || h >= 28) b.k = "c";
  pendingBuildings.push(b);
}
function addArea(pick, big, p, name) {
  stripClose(p);
  if (p.length < 6) return;
  const item = { p, n: name ?? "" };
  if (extent(p) > TILE) big.push(item);
  else {
    const [cx, cz] = centroid(p);
    pick(tileOf(cx, cz)).push(item);
  }
}

for (const w of ways) {
  const t = w.tags;
  const ids = [];
  const p = path(w.refs, ids);
  if (p.length < 4) continue;
  if (t.highway && ROAD_WIDTH[t.highway]) {
    const lanes = Number(t.lanes);
    let width = ROAD_WIDTH[t.highway];
    if (lanes > 0) width = Math.max(width * 0.6, lanes * 3.3);
    const r = { t: t.highway, w: r1(width), n: t["name:en"] ?? t.name ?? "", bn: t["name:bn"] ?? "", o: t.oneway === "yes" ? 1 : 0, p };
    if (isElevated(t)) r.b = 1;
    const e = lift(w, ids, roadLift);
    if (e) {
      r.e = e;
      elevated++;
    }
    roads.push(r);
    for (let i = 0; i < p.length; i += 2) {
      minX = Math.min(minX, p[i]); maxX = Math.max(maxX, p[i]);
      minZ = Math.min(minZ, p[i + 1]); maxZ = Math.max(maxZ, p[i + 1]);
    }
  } else if (t.railway) {
    const r = { t: t.railway, p, b: isElevated(t) ? 1 : 0, n: t["name:en"] ?? t.name ?? "" };
    const e = lift(w, ids, railLift);
    if (e) {
      r.e = e;
      elevated++;
    }
    rails.push(r);
  }
  else if (t.building) addBuilding(w.id, t, p);
  else if (t.natural === "water") addArea((x) => x.water, bigWater, p, t.name);
  else if (t.waterway) canals.push({ p, w: t.waterway === "river" ? 30 : t.waterway === "canal" ? 10 : 4 });
  else addArea((x) => x.parks, bigParks, p, t.name);
}

// multipolygons: stitch outer member ways into rings
let relDone = 0;
for (const r of rels) {
  const segs = r.outer.map((id) => wayGeom.get(id)).filter(Boolean).map((a) => a.slice());
  while (segs.length) {
    let ring = segs.shift();
    for (let grew = true; grew && ring[0] !== ring[ring.length - 1];) {
      grew = false;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i], end = ring[ring.length - 1];
        if (s[0] === end) ring = ring.concat(s.slice(1));
        else if (s[s.length - 1] === end) ring = ring.concat(s.slice(0, -1).reverse());
        else continue;
        segs.splice(i, 1);
        grew = true;
        break;
      }
    }
    const p = path(ring);
    if (p.length < 6) continue;
    const t = r.tags;
    if (t.building) addBuilding(r.id, t, p);
    else if (t.natural === "water" || t.water) addArea((x) => x.water, bigWater, p, t.name);
    else addArea((x) => x.parks, bigParks, p, t.name);
    relDone++;
  }
}

// free PBF lookup arrays before road-clearance pass
ways.length = 0;
wayGeom.clear();
nodeId = nodeX = nodeZ = null;

// ---------------------------------------------------------------- Overture footprints where OSM has none
let overtureAdded = 0;
if (existsSync(OVERTURE)) {
  const G = 40;
  const grid = new Map();
  const put = (k, v) => { const l = grid.get(k); if (l) l.push(v); else grid.set(k, [v]); };
  const box = (p) => {
    let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
    for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); b = Math.max(b, p[i]); c = Math.min(c, p[i + 1]); d = Math.max(d, p[i + 1]); }
    return [a, b, c, d];
  };
  const index = (p) => {
    const [a, b, c, d] = box(p);
    for (let gx = Math.floor(a / G); gx <= Math.floor(b / G); gx++)
      for (let gz = Math.floor(c / G); gz <= Math.floor(d / G); gz++) put(gx + "," + gz, p);
  };
  const inside = (x, z, p) => {
    let c = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
    }
    return c;
  };
  for (const b of pendingBuildings) index(b.p);
  const list = JSON.parse(readFileSync(OVERTURE, "utf8"));
  let overlap = 0;
  for (const o of list) {
    const p = [];
    let ok = true;
    for (let i = 0; i < o.p.length; i += 2) {
      if (!inBox(o.p[i + 1], o.p[i])) { ok = false; break; }
      p.push(projX(o.p[i]), projZ(o.p[i + 1]));
    }
    if (!ok || p.length < 6 || area(p) < 12) continue;
    // drop it if it touches any building already placed (OSM first, then earlier Overture ones)
    const [a, b2, c, d] = box(p);
    const [cx, cz] = centroid(p);
    let hit = false;
    for (let gx = Math.floor(a / G); gx <= Math.floor(b2 / G) && !hit; gx++)
      for (let gz = Math.floor(c / G); gz <= Math.floor(d / G) && !hit; gz++)
        for (const q of grid.get(gx + "," + gz) ?? []) {
          if (inside(cx, cz, q)) { hit = true; break; }
          for (let i = 0; i < p.length && !hit; i += 2) if (inside(p[i], p[i + 1], q)) hit = true;
          for (let i = 0; i < q.length && !hit; i += 2) if (inside(q[i], q[i + 1], p)) hit = true;
          if (hit) break;
        }
    if (hit) { overlap++; continue; }
    const tags = {};
    if (o.h) tags.height = String(o.h);
    if (o.f) tags["building:levels"] = String(o.f);
    const before = pendingBuildings.length;
    addBuilding(Math.round(cx * 7919 + cz * 104729) >>> 0, tags, p);
    if (pendingBuildings.length > before) { index(p); overtureAdded++; }
  }
  console.log(`overture: ${list.length} footprints, ${overtureAdded} added, ${overlap} overlapped mapped buildings`);
}

// ---------------------------------------------------------------- calibrate measured heights
// Satellite height estimates run high on small sheds and low on mid-rise blocks. Map each measured height
// to the median mapped (OSM) height of buildings measured alike, in 2 m bins, smoothed and kept increasing.
if (pendingMeasured.length) {
  const BIN = 2, NB = 40;
  const bins = Array.from({ length: NB }, () => []);
  for (const [mapped, m] of calib) bins[Math.min(NB - 1, Math.floor(m / BIN))].push(mapped);
  const curve = new Float32Array(NB);
  let last = 0;
  for (let i = 0; i < NB; i++) {
    const l = bins[i].sort((x, y) => x - y);
    let v = l.length >= 20 ? l[l.length >> 1] : (i + 0.5) * BIN / 0.75; // thin bins: undo the typical 25% shortfall
    v = Math.max(v, last);
    curve[i] = last = v;
  }
  for (const b of pendingMeasured) {
    const m = b.raw, i = Math.min(NB - 1, Math.floor(m / BIN));
    b.h = r1(Math.min(160, Math.max(3, curve[i])));
    delete b.raw;
  }
  const after = calib.map(([a, m]) => curve[Math.min(NB - 1, Math.floor(m / BIN))] / a).sort((x, y) => x - y);
  console.log(`heights: ${pendingMeasured.length} measured, calibrated on ${calib.length} mapped; ` +
    `measured/mapped median ${calib.map(([a, m]) => m / a).sort((x, y) => x - y)[calib.length >> 1].toFixed(2)} -> ${after[after.length >> 1].toFixed(2)}; ` +
    `curve ${[2, 6, 10, 16, 24, 40].map((m) => `${m}->${curve[Math.floor(m / BIN)].toFixed(1)}`).join(" ")}`);
}

// ---------------------------------------------------------------- clear buildings from ground-level roads
{
  const GRID = 50;
  const segs = [];
  const grid = new Map();
  for (const r of roads) {
    if (r.b) continue;
    const half = r.w * 0.5 + 0.35;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const ax = r.p[i], az = r.p[i + 1], bx = r.p[i + 2], bz = r.p[i + 3];
      const dx = bx - ax, dz = bz - az;
      const len2 = dx * dx + dz * dz;
      if (len2 < 0.01) continue;
      const len = Math.sqrt(len2);
      const seg = { ax, az, bx, bz, dx, dz, len2, len, half };
      const si = segs.length;
      segs.push(seg);
      const gx0 = Math.floor((Math.min(ax, bx) - half) / GRID), gx1 = Math.floor((Math.max(ax, bx) + half) / GRID);
      const gz0 = Math.floor((Math.min(az, bz) - half) / GRID), gz1 = Math.floor((Math.max(az, bz) + half) / GRID);
      for (let gz = gz0; gz <= gz1; gz++) {
        for (let gx = gx0; gx <= gx1; gx++) {
          const k = `${gx}_${gz}`;
          let cell = grid.get(k);
          if (!cell) grid.set(k, (cell = []));
          cell.push(si);
        }
      }
    }
  }

  let droppedOnRoad = 0, trimmedOnRoad = 0;
  const seen = new Set();
  for (const b of pendingBuildings) {
    const p = b.p;
    let bx0 = Infinity, bz0 = Infinity, bx1 = -Infinity, bz1 = -Infinity;
    for (let i = 0; i < p.length; i += 2) {
      if (p[i] < bx0) bx0 = p[i]; if (p[i] > bx1) bx1 = p[i];
      if (p[i + 1] < bz0) bz0 = p[i + 1]; if (p[i + 1] > bz1) bz1 = p[i + 1];
    }
    seen.clear();
    const gx0 = Math.floor(bx0 / GRID), gx1 = Math.floor(bx1 / GRID);
    const gz0 = Math.floor(bz0 / GRID), gz1 = Math.floor(bz1 / GRID);
    const near = [];
    for (let gz = gz0; gz <= gz1; gz++) {
      for (let gx = gx0; gx <= gx1; gx++) {
        const cell = grid.get(`${gx}_${gz}`);
        if (!cell) continue;
        for (const si of cell) {
          if (!seen.has(si)) { seen.add(si); near.push(segs[si]); }
        }
      }
    }

    let [cx, cz] = centroid(p);
    let drop = false;
    for (const s of near) {
      const t = Math.max(0, Math.min(1, ((cx - s.ax) * s.dx + (cz - s.az) * s.dz) / s.len2));
      const d = Math.hypot(cx - (s.ax + t * s.dx), cz - (s.az + t * s.dz));
      if (d < s.half * 0.85) { drop = true; break; }
    }
    if (drop) { droppedOnRoad++; continue; }

    let trimmed = false;
    for (const s of near) {
      const cSide = s.dx * (cz - s.az) - s.dz * (cx - s.ax);
      // unit normal pointing toward centroid's side of the road line
      let nx = -s.dz / s.len, nz = s.dx / s.len;
      if (cSide < 0) { nx = -nx; nz = -nz; }
      for (let i = 0; i < p.length; i += 2) {
        const vx = p[i], vz = p[i + 1];
        const rawT = ((vx - s.ax) * s.dx + (vz - s.az) * s.dz) / s.len2;
        const t = Math.max(0, Math.min(1, rawT));
        const px = s.ax + t * s.dx, pz = s.az + t * s.dz;
        const d = Math.hypot(vx - px, vz - pz);
        const vSide = s.dx * (vz - s.az) - s.dz * (vx - s.ax);
        const wrongSide = rawT > 0 && rawT < 1 && cSide * vSide < 0;
        if (d < s.half || wrongSide) {
          if (rawT > 0 && rawT < 1) {
            p[i] = r1(px + nx * s.half);
            p[i + 1] = r1(pz + nz * s.half);
          } else {
            let ux = vx - px, uz = vz - pz;
            if (d < 1e-3) { ux = cx - px; uz = cz - pz; }
            const ul = Math.hypot(ux, uz) || 1;
            p[i] = r1(px + (ux / ul) * s.half);
            p[i + 1] = r1(pz + (uz / ul) * s.half);
          }
          trimmed = true;
        }
      }
    }
    if (trimmed) {
      if (area(p) < 12) { droppedOnRoad++; continue; }
      [cx, cz] = centroid(p);
      trimmedOnRoad++;
    }
    tileOf(cx, cz).buildings.push(b);
  }
  console.log(`road clearance: trimmed ${trimmedOnRoad}, dropped ${droppedOnRoad} buildings`);
}

// ---------------------------------------------------------------- points: mosques, places, landmarks
const places = [], landmarks = [], stations = [], signals = [];
// businesses whose real names go up on the shopfront signs nearest to them
const SIGN_AMENITY = new Set(["bank", "restaurant", "cafe", "fast_food", "pharmacy", "hospital", "clinic", "school", "college",
  "university", "fuel", "atm", "bureau_de_change", "dentist", "doctors", "marketplace", "bus_station", "community_centre", "library"]);
const isMetro = (t) => (t.railway === "station" || t.public_transport === "station") &&
  (t.station === "subway" || t.subway === "yes" || /metro/i.test(t.name ?? "") || /metro/i.test(t.network ?? ""));
for (const { x, z, tags: t } of pois) {
  const name = t["name:en"] ?? t.name;
  if ((t.shop || SIGN_AMENITY.has(t.amenity) || t.office) && name)
    tileOf(x, z).shops.push([x, z, name.slice(0, 40), (t["name:bn"] ?? "").slice(0, 40), t.shop ?? t.amenity ?? "office"]);
  if (isMetro(t) && name && !/depot/i.test(name)) stations.push({ x, z, n: name, bn: t["name:bn"] ?? "" });
  if (t.highway === "traffic_signals") signals.push([x, z]);
  if (t.highway === "bus_stop") tileOf(x, z).stops.push([x, z, (name ?? "").slice(0, 40), (t["name:bn"] ?? "").slice(0, 40)]);
  if (t.amenity === "fuel") tileOf(x, z).fuel.push([x, z, (t.brand ?? name ?? "").slice(0, 30)]);
  if (t.amenity === "place_of_worship" && t.religion === "muslim") tileOf(x, z).mosques.push([x, z]);
  if (t.place && ["suburb", "neighbourhood", "quarter", "town", "village"].includes(t.place) && t.name)
    places.push({ x, z, n: t["name:en"] ?? t.name, bn: t["name:bn"] ?? "", k: t.place });
  if ((t.tourism && ["attraction", "museum", "viewpoint"].includes(t.tourism)) || t.historic || t.memorial)
    landmarks.push({ x, z, n: t["name:en"] ?? t.name ?? "", bn: t["name:bn"] ?? "", k: t.historic ?? t.tourism ?? "memorial" });
}

// ---------------------------------------------------------------- write
rmSync(OUT, { recursive: true, force: true });
mkdirSync(`${OUT}/t`, { recursive: true });
const tileList = {};
let nb = 0, bytes = 0;
for (const [k, t] of tiles) {
  const s = JSON.stringify(t);
  writeFileSync(`${OUT}/t/${k}.json`, s);
  tileList[k] = t.buildings.length;
  nb += t.buildings.length;
  bytes += s.length;
}
const index = {
  origin: { lat: LAT0, lon: LON0 },
  bounds: { minX, maxX, minZ, maxZ },
  tile: TILE,
  attribution: ["© OpenStreetMap contributors (ODbL)", overtureAdded ? "Overture Maps Foundation" : "", heightGrid ? "heights: Google Open Buildings 2.5D (CC-BY 4.0)" : ""].filter(Boolean).join("; "),
  roads, rails, canals, water: bigWater, parks: bigParks, places, landmarks, stations, signals,
  tiles: tileList,
};
const is = JSON.stringify(index);
writeFileSync(`${OUT}/index.json`, is);
console.log(`elevated ways ${elevated}`);
console.log(`roads ${roads.length}, rails ${rails.length}, canals ${canals.length}, big water ${bigWater.length}, big parks ${bigParks.length}`);
console.log(`buildings ${nb} in ${tiles.size} tiles (${tagged} with mapped heights, ${measured} measured from Open Buildings 2.5D), multipolygon rings ${relDone}`);
console.log(`places ${places.length}, landmarks ${landmarks.length}, metro stations ${stations.length}, signals ${signals.length}, bus stops ${[...tiles.values()].reduce((a, t) => a + t.stops.length, 0)}, fuel ${[...tiles.values()].reduce((a, t) => a + t.fuel.length, 0)}, shops ${[...tiles.values()].reduce((a, t) => a + t.shops.length, 0)}`);
console.log(`index ${(is.length / 1e6).toFixed(1)} MB, tiles ${(bytes / 1e6).toFixed(1)} MB total`);
console.log(`bounds x ${minX}..${maxX}, z ${minZ}..${maxZ}; ${((Date.now() - t0) / 1000).toFixed(1)}s`);
