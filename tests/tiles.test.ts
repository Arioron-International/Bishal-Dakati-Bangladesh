import { describe, expect, it } from "vitest";
import { bbox, cellsOf, ringDist, splitRuns, tileSeed, tilesAround } from "../src/world/tiles";

describe("streamed tile grid", () => {
  it("splits a polyline into per-tile runs that share their joints", () => {
    // runs from x=100 to x=900 along z=50 through tiles 0_0, 1_0, 2_0
    const runs = splitRuns([100, 50, 300, 50, 500, 50, 700, 50, 900, 50], 400);
    expect(runs.map((r) => r.key)).toEqual(["0_0", "1_0", "2_0"]);
    for (let i = 1; i < runs.length; i++) {
      const prev = runs[i - 1].p;
      expect(runs[i].p.slice(0, 2)).toEqual(prev.slice(-2)); // no gaps between tiles
    }
    expect(runs.map((r) => r.p.length / 2 - 1).reduce((a, b) => a + b)).toBe(4); // every segment kept once
  });

  it("puts negative coordinates in negative tiles", () => {
    expect(splitRuns([-10, -10, -20, -30], 400)[0].key).toBe("-1_-1");
  });

  it("lists rings nearest first", () => {
    const t = tilesAround(3, -2, 2);
    expect(t).toHaveLength(25);
    expect(t[0]).toEqual([3, -2]);
    expect(Math.max(...t.map(([i, j]) => ringDist(i, j, 3, -2)))).toBe(2);
  });

  it("indexes boxes into every overlapped cell", () => {
    const b = bbox([90, 10, 510, 10, 510, 490, 90, 490]);
    expect(cellsOf(b, 500).sort()).toEqual(["0_0", "1_0"]);
  });

  it("seeds tiles deterministically and distinctly", () => {
    expect(tileSeed(4, -7)).toBe(tileSeed(4, -7));
    expect(tileSeed(4, -7)).not.toBe(tileSeed(-7, 4));
  });
});

describe("tile runs", () => {
  it("records where each run starts in the source polyline", () => {
    // segment midpoints at x = 200, 400, 600, 800 fall in tiles 0, 1, 1, 2
    const runs = splitRuns([100, 50, 300, 50, 500, 50, 700, 50, 900, 50], 400);
    expect(runs.map((r) => r.i0)).toEqual([0, 1, 3]);
  });
});
