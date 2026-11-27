/** Pure helpers for the streamed tile grid (see tools/osm-bake.mjs). No rendering. */

export const tileKey = (i: number, j: number): string => `${i}_${j}`;
export const tileOf = (x: number, z: number, size: number): [number, number] => [Math.floor(x / size), Math.floor(z / size)];

/**
 * Split a polyline [x0,z0,x1,z1,...] into runs of consecutive segments, one run per stretch inside a
 * tile (a segment belongs to the tile holding its midpoint). Neighbouring runs share their joint point,
 * so the ribbons built from them meet without gaps. `i0` is the index of the run's first point in `p`,
 * for slicing per-point data such as elevations.
 */
export function splitRuns(p: number[], size: number): { key: string; p: number[]; i0: number }[] {
  const out: { key: string; p: number[]; i0: number }[] = [];
  let cur: { key: string; p: number[]; i0: number } | null = null;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const [ti, tj] = tileOf((p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2, size);
    const key = tileKey(ti, tj);
    if (!cur || cur.key !== key) {
      cur = { key, p: [p[i], p[i + 1]], i0: i / 2 };
      out.push(cur);
    }
    cur.p.push(p[i + 2], p[i + 3]);
  }
  return out;
}

/** Chebyshev ring distance between two tiles. */
export const ringDist = (ai: number, aj: number, bi: number, bj: number): number => Math.max(Math.abs(ai - bi), Math.abs(aj - bj));

/** Tiles within `rings` of (ci,cj), nearest first. */
export function tilesAround(ci: number, cj: number, rings: number): [number, number][] {
  const out: [number, number][] = [];
  for (let dj = -rings; dj <= rings; dj++) for (let di = -rings; di <= rings; di++) out.push([ci + di, cj + dj]);
  return out.sort((a, b) => Math.hypot(a[0] - ci, a[1] - cj) - Math.hypot(b[0] - ci, b[1] - cj));
}

export interface Box {
  minX: number;
  minZ: number;
  maxX: number;
  maxZ: number;
}

/** Axis-aligned bounds of a flat [x,z,...] point list. */
export function bbox(p: number[]): Box {
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < p.length; i += 2) {
    if (p[i] < minX) minX = p[i];
    if (p[i] > maxX) maxX = p[i];
    if (p[i + 1] < minZ) minZ = p[i + 1];
    if (p[i + 1] > maxZ) maxZ = p[i + 1];
  }
  return { minX, minZ, maxX, maxZ };
}

/** Grid cells (of `size` metres) a box overlaps. */
export function cellsOf(b: Box, size: number): string[] {
  const out: string[] = [];
  for (let j = Math.floor(b.minZ / size); j <= Math.floor(b.maxZ / size); j++)
    for (let i = Math.floor(b.minX / size); i <= Math.floor(b.maxX / size); i++) out.push(tileKey(i, j));
  return out;
}

/** Stable per-tile seed so a tile rebuilt after streaming out looks the same. */
export const tileSeed = (i: number, j: number): number => (Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ 0x5bd1e995) >>> 0;
