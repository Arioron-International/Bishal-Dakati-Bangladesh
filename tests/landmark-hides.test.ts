import { describe, expect, it } from "vitest";
import { LANDMARKS } from "../src/world/landmarks";
import { centroid } from "../src/world/geo";

// every footprint centroid in the baked tiles, computed the way the city does when it hides landmark footprints
const tiles = import.meta.glob<{ buildings: { p: number[] }[] }>("../public/world/dhaka/t/*.json", { eager: true, import: "default" });
const centres: [number, number][] = [];
for (const t of Object.values(tiles)) for (const b of t.buildings) centres.push(centroid(b.p));

describe("landmark hideAt points", () => {
  it("loads the baked tiles", () => expect(centres.length).toBeGreaterThan(100000));
  for (const l of LANDMARKS)
    for (const [x, z] of l.hideAt ?? [])
      it(`${l.id} (${x}, ${z}) hides a real footprint`, () => {
        let d = Infinity;
        for (const [cx, cz] of centres) d = Math.min(d, Math.hypot(cx - x, cz - z));
        expect(d).toBeLessThan(8);
      });
});
