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
