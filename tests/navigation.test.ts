import { describe, expect, it } from "vitest";
import { formatDistance, formatEta, remainingLength, sampleRoute } from "../src/game/navigation";

// an L-shaped route: 100 m east, then 50 m north (z decreasing)
const L = [0, 0, 100, 0, 100, -50];
const LY = [0, 0, 0];

describe("remainingLength", () => {
  it("is the whole route from the start", () => {
    expect(remainingLength(L, 0, 0, 100, -50)).toBeCloseTo(150, 5);
  });
  it("shrinks as the player moves along it", () => {
    expect(remainingLength(L, 40, 3, 100, -50)).toBeCloseTo(110, 0);
    expect(remainingLength(L, 100, -20, 100, -50)).toBeCloseTo(30, 5);
  });
  it("falls back to the straight line without a route", () => {
    expect(remainingLength(null, 0, 0, 30, 40)).toBeCloseTo(50, 5);
    expect(remainingLength([], 0, 0, 30, 40)).toBeCloseTo(50, 5);
  });
});

describe("sampleRoute", () => {
  it("places points at the requested spacing and direction", () => {
    const pts = sampleRoute(L, LY, 0, 0, 10, 40);
    expect(pts.map((p) => Math.round(p.x))).toEqual([10, 20, 30, 40]);
    expect(pts.every((p) => p.dx === 1 && p.dz === 0)).toBe(true);
  });
  it("turns the corner and follows the next segment", () => {
    const pts = sampleRoute(L, LY, 90, 0, 10, 40);
    const last = pts[pts.length - 1];
    expect(pts[0].x).toBeCloseTo(100, 5); // 10 m ahead is the corner
    expect(last.z).toBeLessThan(-20);
    expect(last.dz).toBe(-1);
  });
  it("starts from the point on the route nearest the player, not the route start", () => {
    const pts = sampleRoute(L, LY, 60, 8, 10, 20);
    expect(pts[0].x).toBeCloseTo(70, 5);
  });
  it("stops at maxDist and at the end of the route", () => {
    expect(sampleRoute(L, LY, 0, 0, 10, 25)).toHaveLength(2);
    expect(sampleRoute(L, LY, 100, -40, 10, 500)).toHaveLength(1);
  });
  it("interpolates the road height along a flyover ramp", () => {
    const pts = sampleRoute([0, 0, 100, 0], [0, 10], 0, 0, 50, 100);
    expect(pts[0].y).toBeCloseTo(5, 5);
    expect(pts[1].y).toBeCloseTo(10, 5);
  });
  it("returns nothing for a degenerate route", () => {
    expect(sampleRoute([5, 5], [0], 0, 0, 10, 100)).toEqual([]);
    expect(sampleRoute(L, LY, 0, 0, 0, 100)).toEqual([]);
  });
});

describe("formatDistance / formatEta", () => {
  it("rounds sensibly at each scale", () => {
    expect(formatDistance(42)).toBe("40 m");
    expect(formatDistance(347)).toBe("350 m");
    expect(formatDistance(1420)).toBe("1.4 km");
    expect(formatDistance(12400)).toBe("12 km");
  });
  it("gives minutes past a minute", () => {
    expect(formatEta(300, 10)).toBe("<1 min");
    expect(formatEta(1800, 10)).toBe("~3 min");
  });
});
