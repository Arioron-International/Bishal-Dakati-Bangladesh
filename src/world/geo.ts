import * as THREE from "three";

/** Growable geometry accumulator so thousands of buildings/roads merge into a few draw calls. */
export class GeoBuilder {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  col: number[] = [];
  idx: number[] = [];

  get count(): number {
    return this.pos.length / 3;
  }

  vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, r = 1, g = 1, b = 1): number {
    this.pos.push(x, y, z);
    this.nor.push(nx, ny, nz);
    this.uv.push(u, v);
    this.col.push(r, g, b);
    return this.count - 1;
  }

  tri(a: number, b: number, c: number): void {
    this.idx.push(a, b, c);
  }

  quad(a: number, b: number, c: number, d: number): void {
    this.idx.push(a, b, c, a, c, d);
  }

  build(colors = true): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    if (colors) g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }
}

/** Deterministic PRNG. */
export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function pointInPoly(x: number, z: number, p: number[]): boolean {
  let inside = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

export function polyArea(p: number[]): number {
  let a = 0;
  for (let i = 0; i < p.length; i += 2) {
    const j = (i + 2) % p.length;
    a += p[i] * p[j + 1] - p[j] * p[i + 1];
  }
  return Math.abs(a / 2);
}

export function centroid(p: number[]): [number, number] {
  let x = 0, z = 0;
  const n = p.length / 2;
  for (let i = 0; i < p.length; i += 2) {
    x += p[i];
    z += p[i + 1];
  }
  return [x / n, z / n];
}

/** Flat ribbon along a polyline (roads, sidewalks, canals). UV: u across, v along (metres / vScale). */
/** Flat strip along a polyline; `lift` raises each point (flyovers, ramps, viaducts). */
export function ribbon(
  b: GeoBuilder, p: number[], width: number, y: number, vScale: number,
  color: [number, number, number] = [1, 1, 1], lift?: number[],
): void {
  const n = p.length / 2;
  if (n < 2) return;
  const half = width / 2;
  let dist = 0;
  let prevL = -1, prevR = -1;
  for (let i = 0; i < n; i++) {
    const x = p[i * 2], z = p[i * 2 + 1];
    // averaged direction for a mitred join
    let dx = 0, dz = 0;
    if (i > 0) {
      const l = Math.hypot(x - p[i * 2 - 2], z - p[i * 2 - 1]) || 1;
      dx += (x - p[i * 2 - 2]) / l;
      dz += (z - p[i * 2 - 1]) / l;
      dist += l;
    }
    if (i < n - 1) {
      const l = Math.hypot(p[i * 2 + 2] - x, p[i * 2 + 3] - z) || 1;
      dx += (p[i * 2 + 2] - x) / l;
      dz += (p[i * 2 + 3] - z) / l;
    }
    const dl = Math.hypot(dx, dz) || 1;
    dx /= dl;
    dz /= dl;
    // left normal for (dx,dz) with x east, z south: (dz, -dx)
    let nx = dz, nz = -dx;
    // miter length compensation (limited)
    let m = 1;
    if (i > 0 && i < n - 1) {
      const sx = (x - p[i * 2 - 2]), sz = (z - p[i * 2 - 1]);
      const sl = Math.hypot(sx, sz) || 1;
      const cos = (sz / sl) * nx + (-sx / sl) * nz;
      m = Math.min(2, 1 / Math.max(0.5, Math.abs(cos)));
    }
    nx *= half * m;
    nz *= half * m;
    const v = dist / vScale;
    const yy = y + (lift ? lift[i] : 0);
    const L = b.vert(x + nx, yy, z + nz, 0, 1, 0, 0, v, ...color);
    const R = b.vert(x - nx, yy, z - nz, 0, 1, 0, 1, v, ...color);
    if (prevL >= 0) {
      // CCW seen from above
      b.tri(prevL, prevR, R);
      b.tri(prevL, R, L);
    }
    prevL = L;
    prevR = R;
  }
}

/** Flat polygon (parks, water) triangulated, facing up. */
export function flatPoly(b: GeoBuilder, p: number[], y: number, uvScale: number, color: [number, number, number] = [1, 1, 1]): void {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < p.length; i += 2) pts.push(new THREE.Vector2(p[i], p[i + 1]));
  if (pts.length < 3) return;
  const faces = THREE.ShapeUtils.triangulateShape(pts, []);
  const base = b.count;
  for (const v of pts) b.vert(v.x, y, v.y, 0, 1, 0, v.x / uvScale, v.y / uvScale, ...color);
  for (const [a, c, d] of faces) upTri(b, base + a, base + c, base + d);
}

/** Add a triangle ensuring it faces +y. */
export function upTri(b: GeoBuilder, a: number, c: number, d: number): void {
  const P = b.pos;
  const ux = P[c * 3] - P[a * 3], uz = P[c * 3 + 2] - P[a * 3 + 2];
  const vx = P[d * 3] - P[a * 3], vz = P[d * 3 + 2] - P[a * 3 + 2];
  const ny = uz * vx - ux * vz;
  if (ny >= 0) b.tri(a, c, d);
  else b.tri(a, d, c);
}
