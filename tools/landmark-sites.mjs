// Ground footprints of the hand-modelled landmarks, read from their GLBs, for the city and the infill.
//
//   node tools/landmark-sites.mjs            (npm run models runs it after exporting)
//
// Writes src/world/landmark-sites.json: for each public/models/landmarks/<id>.glb, in the model's own
// frame (+x east, +z south before yaw), the bounding box of everything it draws, its height, and a 2 m
// occupancy grid of the cells where it blocks the way at street level: some part of it stands between
// 1.5 and 4.5 m up (walls, halls, gate piers, columns and posts). Lawns, plinths and paving are lower;
// gate arches, canopies and elevated drives are higher, so a street may pass under them. The city drops any
// OpenStreetMap building that would stand inside that grid, and the infill keeps every lot off the box.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const DIR = resolve(root, "public/models/landmarks");
const OUT = resolve(root, "src/world/landmark-sites.json");
const CELL = 2;
const SOLID_LO = 1.5;
const SOLID_HI = 4.5;

/** Every triangle of a GLB in model space, as flat [x,y,z, x,y,z, x,y,z] arrays. */
export function glbTriangles(buf) {
  if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error("not a GLB");
  const jlen = buf.readUInt32LE(12);
  const j = JSON.parse(buf.subarray(20, 20 + jlen).toString());
  if (j.extensionsRequired?.length) throw new Error(`unsupported extensions ${j.extensionsRequired}`);
  const binStart = 20 + jlen + 8;
  const read = (ai) => {
    const a = j.accessors[ai], bv = j.bufferViews[a.bufferView];
    const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const size = { 5126: 4, 5125: 4, 5123: 2, 5121: 1 }[a.componentType];
    const get = { 5126: "readFloatLE", 5125: "readUInt32LE", 5123: "readUInt16LE", 5121: "readUInt8" }[a.componentType];
    const stride = bv.byteStride ?? n * size;
    const base = binStart + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const out = new Array(a.count * n);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) out[i * n + k] = buf[get](base + i * stride + k * size);
    return out;
  };
  const tris = [];
  const walk = (ni, pm) => {
    const node = j.nodes[ni];
    const m = mul(pm, local(node));
    if (node.mesh !== undefined)
      for (const prim of j.meshes[node.mesh].primitives) {
        if ((prim.mode ?? 4) !== 4) continue;
        const pos = read(prim.attributes.POSITION);
        const idx = prim.indices !== undefined ? read(prim.indices) : [...Array(pos.length / 3).keys()];
        const w = [];
        for (let i = 0; i < pos.length; i += 3) {
          const x = pos[i], y = pos[i + 1], z = pos[i + 2];
          w.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
        }
        for (let t = 0; t + 2 < idx.length; t += 3) {
          const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
          tris.push([w[a], w[a + 1], w[a + 2], w[b], w[b + 1], w[b + 2], w[c], w[c + 1], w[c + 2]]);
        }
      }
    for (const c of node.children ?? []) walk(c, m);
  };
  for (const r of j.scenes[j.scene ?? 0].nodes) walk(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  return tris;
}

function local(n) {
  if (n.matrix) return n.matrix;
  const t = n.translation ?? [0, 0, 0], [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], s = n.scale ?? [1, 1, 1];
  const m = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0,
    2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, t[0], t[1], t[2], 1];
  for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) m[i * 4 + k] *= s[i];
  return m;
}

function mul(a, b) {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}

const r1 = (v) => Math.round(v * 10) / 10;

/** The site record for one GLB. */
export function siteOf(buf) {
  const tris = glbTriangles(buf);
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity, top = 0;
  for (const t of tris)
    for (let k = 0; k < 9; k += 3) {
      x0 = Math.min(x0, t[k]); x1 = Math.max(x1, t[k]);
      z0 = Math.min(z0, t[k + 2]); z1 = Math.max(z1, t[k + 2]);
      top = Math.max(top, t[k + 1]);
    }
  const gx0 = Math.floor(x0 / CELL) * CELL, gz0 = Math.floor(z0 / CELL) * CELL;
  const cols = Math.ceil((x1 - gx0) / CELL) + 1, rows = Math.ceil((z1 - gz0) / CELL) + 1;
  const band = new Uint8Array(cols * rows); // something stands 1.5-4.5 m up in this cell
  const cover = new Uint8Array(cols * rows); // something stands 1.5 m or more up (roofs, soffits included)
  for (const t of tris) {
    if (Math.max(t[1], t[4], t[7]) < SOLID_LO) continue;
    // sample the triangle densely enough, in plan and in height, that no cell or band it crosses is skipped
    const span = Math.max(Math.hypot(t[3] - t[0], t[5] - t[2]), Math.hypot(t[6] - t[0], t[8] - t[2]), Math.hypot(t[6] - t[3], t[8] - t[5]));
    const rise = Math.max(t[1], t[4], t[7]) - Math.min(t[1], t[4], t[7]);
    const n = Math.max(1, Math.ceil(span / (CELL * 0.4)), Math.ceil(rise / 1.0));
    for (let i = 0; i <= n; i++)
      for (let k = 0; k <= n - i; k++) {
        const a = i / n, b = k / n, c = 1 - a - b;
        const y = t[1] * c + t[4] * a + t[7] * b;
        if (y < SOLID_LO) continue;
        const x = t[0] * c + t[3] * a + t[6] * b, z = t[2] * c + t[5] * a + t[8] * b;
        const ci = Math.floor((x - gx0) / CELL), ck = Math.floor((z - gz0) / CELL);
        if (ci < 0 || ck < 0 || ci >= cols || ck >= rows) continue;
        cover[ck * cols + ci] = 1;
        if (y <= SOLID_HI) band[ck * cols + ci] = 1;
      }
  }
  // Inside a closed building only the walls are at street level, but the whole floor is the building. A
  // roofed cell counts as solid unless it can be reached from outside without crossing a street-level wall:
  // gate arches, platform canopies and porches stay passable, halls and malls are solid right through.
  const reached = new Uint8Array(cols * rows), stack = [];
  for (let i = 0; i < cols; i++) for (const k of [0, rows - 1]) stack.push(k * cols + i);
  for (let k = 0; k < rows; k++) for (const i of [0, cols - 1]) stack.push(k * cols + i);
  while (stack.length) {
    const c = stack.pop();
    if (reached[c] || band[c]) continue;
    reached[c] = 1;
    const i = c % cols, k = (c - i) / cols;
    if (i > 0) stack.push(c - 1);
    if (i < cols - 1) stack.push(c + 1);
    if (k > 0) stack.push(c - cols);
    if (k < rows - 1) stack.push(c + cols);
  }
  const bits = new Uint8Array(Math.ceil((cols * rows) / 8));
  for (let c = 0; c < cols * rows; c++) if (band[c] || (cover[c] && !reached[c])) bits[c >> 3] |= 1 << (c & 7);
  return { x0: r1(x0), z0: r1(z0), x1: r1(x1), z1: r1(z1), top: r1(top), gx0, gz0, cell: CELL, cols, rows, solid: Buffer.from(bits).toString("base64") };
}

if (process.argv[1] === import.meta.filename) {
  const out = {};
  for (const f of readdirSync(DIR).filter((f) => f.endsWith(".glb")).sort()) out[f.slice(0, -4)] = siteOf(readFileSync(resolve(DIR, f)));
  writeFileSync(OUT, "{\n" + Object.entries(out).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(",\n") + "\n}\n");
  console.log(`wrote ${Object.keys(out).length} landmark sites to src/world/landmark-sites.json`);
}
