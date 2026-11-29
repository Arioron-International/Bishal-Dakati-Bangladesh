import { describe, expect, it } from "vitest";
import { saneHeights, type TileData } from "../src/world/city";

const tile = (buildings: TileData["buildings"]): TileData => ({ buildings, water: [], parks: [], mosques: [] });
const square = (w: number) => [0, 0, w, 0, w, w, 0, w];

describe("saneHeights", () => {
  it("cuts a needle on a tiny footprint down to a plausible height", () => {
    const d = saneHeights(tile([{ p: square(5), h: 95 } as TileData["buildings"][number]]));
    expect(d.buildings[0].h).toBeLessThanOrEqual(20);
  });
  it("leaves real towers and low buildings alone", () => {
    const d = saneHeights(tile([
      { p: square(30), h: 96 } as TileData["buildings"][number],
      { p: square(4), h: 9.6 } as TileData["buildings"][number],
    ]));
    expect(d.buildings.map((b) => b.h)).toEqual([96, 9.6]);
  });
  it("applies the hand corrections by name", () => {
    const d = saneHeights(tile([{ p: square(40), h: 51.2, n: "3rd class Workers associatioon of DMC, and medical store" } as TileData["buildings"][number]]));
    expect(d.buildings[0].h).toBe(9);
  });
});

describe("saneHeights in the Old Dhaka core", () => {
  const at = (x: number, z: number, w: number) => [x, z, x + w, z, x + w, z + w, x, z + w];
  it("brings an unnamed tower down to twelve floors", () => {
    const d = saneHeights(tile([{ p: at(1520, 4000, 18), h: 65.3 } as TileData["buildings"][number]]));
    expect(d.buildings[0].h).toBe(38.4);
  });
  it("keeps named towers and towers outside the core", () => {
    const d = saneHeights(tile([
      { p: at(590, 3290, 25), h: 54.4, n: "Bismillah Tower" } as TileData["buildings"][number],
      { p: at(2740, 3990, 25), h: 65.3 } as TileData["buildings"][number],
    ]));
    expect(d.buildings.map((b) => b.h)).toEqual([54.4, 65.3]);
  });
});
