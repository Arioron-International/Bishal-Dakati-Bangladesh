import { describe, expect, it } from "vitest";
import type { MapIndex, TileData } from "../src/world/city";
import { Filler } from "../src/world/filler";
import { pointInPoly } from "../src/world/geo";

// one 400 m tile crossed by a main road along z=200 and a lane along x=100, a park in one corner and
// a mapped building beside the lane
const index = {
  origin: { lat: 0, lon: 0 },
  bounds: { minX: 0, maxX: 400, minZ: 0, maxZ: 400 },
  tile: 400,
  attribution: "",
  roads: [
    { t: "primary", w: 12, n: "Main", bn: "", o: 0, p: [0, 200, 400, 200] },
    { t: "residential", w: 5, n: "Lane", bn: "", o: 0, p: [100, 0, 100, 400] },
  ],
  rails: [],
  canals: [],
  water: [],
  parks: [{ n: "Park", p: [300, 300, 400, 300, 400, 400, 300, 400] }],
  places: [],
  landmarks: [],
  tiles: { "0_0": 1 },
} as unknown as MapIndex;
const tile: TileData = { buildings: [{ h: 10, p: [110, 120, 125, 120, 125, 140, 110, 140] }], water: [], parks: [], mosques: [] };

const corners = (p: number[]) => [0, 2, 4, 6].map((k) => [p[k], p[k + 1]]);

describe("empty-lot infill", () => {
  const lots = new Filler(index).lots(0, 0, tile);

  it("fills empty lots near streets, the same way every time", () => {
    expect(lots.length).toBeGreaterThan(20);
    expect(new Filler(index).lots(0, 0, tile)).toEqual(lots);
  });

  it("keeps off the main road and its footpath, and off the lane", () => {
    for (const b of lots)
      for (const [x, z] of corners(b.p)) {
        expect(Math.abs(z - 200)).toBeGreaterThan(6 + 5.4 - 0.01);
        expect(Math.abs(x - 100)).toBeGreaterThan(2.5 + 2.2 - 0.01);
      }
  });

  it("never covers the park, a mapped building or another lot", () => {
    const mapped = tile.buildings[0].p;
    for (const b of lots) {
      for (const [x, z] of corners(b.p)) {
        expect(pointInPoly(x, z, index.parks[0].p)).toBe(false);
        expect(pointInPoly(x, z, mapped)).toBe(false);
        for (const o of lots) if (o !== b) expect(pointInPoly(x, z, o.p)).toBe(false);
      }
      for (const [x, z] of corners(mapped)) expect(pointInPoly(x, z, b.p)).toBe(false);
    }
  });

  it("leaves land far from any street open", () => {
    for (const b of lots) {
      const [cx, cz] = [(b.p[0] + b.p[4]) / 2, (b.p[1] + b.p[5]) / 2];
      const dRoad = Math.min(Math.abs(cz - 200) - 6, Math.abs(cx - 100) - 2.5);
      expect(dRoad).toBeLessThanOrEqual(48 + 0.01);
    }
  });

  it("lines the main road with a near-continuous row of buildings right behind the footpath", () => {
    // stretch of the main road clear of the lane (x=100) and the park (x>=300): x 120..290, both sides
    for (const side of [1, -1]) {
      const covered = new Set<number>();
      for (const b of lots)
        for (let x = 120; x < 290; x++) {
          const z = 200 + side * (6 + 5.4 + 1);
          if (pointInPoly(x + 0.5, z, b.p)) covered.add(x);
        }
      expect(covered.size / 170).toBeGreaterThan(0.6);
    }
  });
});
