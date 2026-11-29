import { describe, expect, it } from "vitest";
import type { MapIndex, TileData } from "../src/world/city";
import { Filler } from "../src/world/filler";
import { centroid, pointInPoly } from "../src/world/geo";
import { clearLandmarkGrounds, intrudesLandmark, LANDMARKS, landmarkOfFootprint, landmarkSiteAt, PLACED, solidAt } from "../src/world/landmarks";
import rawIndex from "../public/world/dhaka/index.json";

// The whole baked city, run through the same infill and culling the game and the map use.
const index = clearLandmarkGrounds(structuredClone(rawIndex) as unknown as MapIndex);
const tiles = import.meta.glob<TileData>("../public/world/dhaka/t/*.json", { eager: true, import: "default" });
const filler = new Filler(index);
// infill lots are the ones tagged k:"f" (the bake never uses that kind)
const built: { b: TileData["buildings"][number] }[] = [];
for (const [key, d] of Object.entries(tiles)) {
  const [, i, j] = key.match(/(-?\d+)_(-?\d+)\.json$/)!.map(Number);
  for (const b of filler.extend(i, j, structuredClone(d)).buildings) built.push({ b });
}

function segDist(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

describe("landmark sites", () => {
  it("every landmark model has a site footprint", () => {
    expect(PLACED.length).toBe(LANDMARKS.length);
    for (const p of PLACED) expect(p.site.top, p.def.id).toBeGreaterThan(0.5);
  });

  it("no building stands in the walls, halls or gates of a landmark model", () => {
    const bad = built.filter(({ b }) => !landmarkOfFootprint(b.n, ...centroid(b.p)) && intrudesLandmark(b.p)).map(({ b }) => centroid(b.p).map(Math.round));
    expect(bad).toEqual([]);
  }, 60_000);

  it("no infill lot stands on a landmark's grounds", () => {
    const bad = built.filter(({ b }) => b.k === "f" && [0, 2, 4, 6].some((k) => landmarkSiteAt(b.p[k], b.p[k + 1]))).map(({ b }) => centroid(b.p).map(Math.round));
    expect(bad).toEqual([]);
  });

  it("drops the platform sheds under Kamalapur's canopies", () => {
    for (const [x, z] of [[3422.0, 1233.3], [3392.7, 1218.4]])
      expect(built.some(({ b }) => b.k !== "f" && Math.hypot(centroid(b.p)[0] - x, centroid(b.p)[1] - z) < 3), `${x},${z}`).toBe(false);
  });

  it("no landmark model stands on a carriageway at grade", () => {
    const bad = new Set<string>();
    for (const r of index.roads) {
      // service drives run under gates, porches and terminal canopies by design
      if (r.t === "service" || r.e?.some((y) => y > 2)) continue;
      for (let i = 0; i + 3 < r.p.length; i += 2) {
        const [ax, az, bx, bz] = r.p.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L));
        const nx = -(bz - az) / (L || 1), nz = (bx - ax) / (L || 1), half = r.w / 2 - 0.5;
        for (let k = 0; k <= n; k++) {
          const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
          for (const pl of PLACED) {
            if (x < pl.minX - 10 || x > pl.maxX + 10 || z < pl.minZ - 10 || z > pl.maxZ + 10) continue;
            for (const o of [-half, 0, half]) if (solidAt(pl, x + nx * o, z + nz * o)) bad.add(`${pl.def.id} on ${r.t} ${r.n || ""} at ${Math.round(x / 4) * 4},${Math.round(z / 4) * 4}`);
          }
        }
      }
    }
    expect([...bad]).toEqual([]);
  }, 60_000);

  it("no service road is paved through a landmark's grounds", () => {
    const bad = index.roads.filter((r) => r.t === "service" && r.p.every((_, k) => k % 2 === 1 || landmarkSiteAt(r.p[k], r.p[k + 1])));
    expect(bad).toEqual([]);
  }, 120_000);
});

describe("buildings and roads", () => {
  // carriageway segments at grade, bucketed
  const CELL = 50, grid = new Map<string, number[][]>();
  for (const r of index.roads) {
    if (r.t === "service" || r.e?.some((y) => y > 2)) continue;
    for (let i = 0; i + 3 < r.p.length; i += 2) {
      const s = [r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3], r.w / 2];
      for (let cx = Math.floor(Math.min(s[0], s[2]) / CELL); cx <= Math.floor(Math.max(s[0], s[2]) / CELL); cx++)
        for (let cz = Math.floor(Math.min(s[1], s[3]) / CELL); cz <= Math.floor(Math.max(s[1], s[3]) / CELL); cz++) {
          const k = cx + "," + cz;
          (grid.get(k) ?? grid.set(k, []).get(k)!).push(s);
        }
    }
  }
  const near = (p: number[]) => {
    const xs = p.filter((_, k) => k % 2 === 0), zs = p.filter((_, k) => k % 2 === 1), out = new Set<number[]>();
    for (let cx = Math.floor(Math.min(...xs) / CELL) - 1; cx <= Math.floor(Math.max(...xs) / CELL) + 1; cx++)
      for (let cz = Math.floor(Math.min(...zs) / CELL) - 1; cz <= Math.floor(Math.max(...zs) / CELL) + 1; cz++) for (const s of grid.get(cx + "," + cz) ?? []) out.add(s);
    return out;
  };

  it("no road centreline runs through a building", () => {
    const bad: number[][] = [];
    for (const { b } of built) {
      if (landmarkOfFootprint(b.n, ...centroid(b.p))) continue;
      const xs = b.p.filter((_, k) => k % 2 === 0), zs = b.p.filter((_, k) => k % 2 === 1);
      const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
      for (const s of near(b.p)) {
        if (Math.max(s[0], s[2]) < x0 || Math.min(s[0], s[2]) > x1 || Math.max(s[1], s[3]) < z0 || Math.min(s[1], s[3]) > z1) continue;
        const L = Math.hypot(s[2] - s[0], s[3] - s[1]), n = Math.max(1, Math.ceil(L / 0.75));
        let hit = false;
        for (let k = 0; k <= n && !hit; k++) {
          const x = s[0] + ((s[2] - s[0]) * k) / n, z = s[1] + ((s[3] - s[1]) * k) / n;
          if (!pointInPoly(x, z, b.p)) continue;
          let e = Infinity;
          for (let q = 0; q < b.p.length; q += 2) { const w = (q + 2) % b.p.length; e = Math.min(e, segDist(x, z, b.p[q], b.p[q + 1], b.p[w], b.p[w + 1])); }
          hit = e > 1;
        }
        if (hit) { bad.push(centroid(b.p).map(Math.round)); break; }
      }
    }
    expect(bad).toEqual([]);
  }, 120_000);

  it("no infill lot reaches onto a carriageway", () => {
    const bad: number[][] = [];
    for (const { b } of built) {
      if (b.k !== "f") continue;
      const hit = [...near(b.p)].some((s) => {
        for (let k = 0; k < 8; k += 2) if (segDist(b.p[k], b.p[k + 1], s[0], s[1], s[2], s[3]) < s[4]) return true;
        for (let t = 0; t <= 10; t++) { const x = s[0] + ((s[2] - s[0]) * t) / 10, z = s[1] + ((s[3] - s[1]) * t) / 10; if (pointInPoly(x, z, b.p)) return true; }
        return false;
      });
      if (hit) bad.push(centroid(b.p).map(Math.round));
    }
    expect(bad).toEqual([]);
  }, 120_000);
});
