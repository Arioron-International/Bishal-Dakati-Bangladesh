import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { centroid, pointInPoly, polyArea, rng } from "../src/world/geo";

// Property tests over the footprint geometry the city, the infill and the landmark culling all rest on.

const coord = fc.double({ min: -1e4, max: 1e4, noNaN: true });

/** A regular polygon [x,z,...] round (cx, cz). */
function ngon(cx: number, cz: number, r: number, n: number, turn: number): number[] {
  const p: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * 2 * Math.PI;
    p.push(cx + r * Math.cos(a), cz + r * Math.sin(a));
  }
  return p;
}

const polygon = fc.record({
  cx: coord,
  cz: coord,
  r: fc.double({ min: 1, max: 500, noNaN: true }),
  n: fc.integer({ min: 3, max: 24 }),
  turn: fc.double({ min: 0, max: 2 * Math.PI, noNaN: true }),
});

describe("footprint geometry", () => {
  it("a convex footprint contains its centroid and points well inside, not points well outside", () => {
    fc.assert(
      fc.property(polygon, fc.double({ min: 0, max: 2 * Math.PI, noNaN: true }), ({ cx, cz, r, n, turn }, a) => {
        const p = ngon(cx, cz, r, n, turn);
        const [mx, mz] = centroid(p);
        expect(pointInPoly(mx, mz, p)).toBe(true);
        // the inscribed circle has radius r cos(pi/n) >= r/2
        expect(pointInPoly(cx + 0.45 * r * Math.cos(a), cz + 0.45 * r * Math.sin(a), p)).toBe(true);
        expect(pointInPoly(cx + 1.05 * r * Math.cos(a), cz + 1.05 * r * Math.sin(a), p)).toBe(false);
      }),
    );
  });

  it("area matches the closed form and ignores winding and translation", () => {
    fc.assert(
      fc.property(polygon, coord, coord, ({ cx, cz, r, n, turn }, dx, dz) => {
        const p = ngon(cx, cz, r, n, turn);
        const exact = 0.5 * n * r * r * Math.sin((2 * Math.PI) / n);
        const tol = 1e-6 * (exact + (Math.abs(cx) + Math.abs(cz) + r) ** 2);
        expect(Math.abs(polyArea(p) - exact)).toBeLessThan(tol);
        const reversed: number[] = [];
        for (let i = p.length - 2; i >= 0; i -= 2) reversed.push(p[i], p[i + 1]);
        expect(Math.abs(polyArea(reversed) - polyArea(p))).toBeLessThan(tol);
        const moved = p.map((v, i) => v + (i % 2 ? dz : dx));
        expect(Math.abs(polyArea(moved) - polyArea(p))).toBeLessThan(tol + 1e-6 * (Math.abs(dx) + Math.abs(dz)) ** 2);
      }),
    );
  });

  it("the seeded generator is deterministic and stays in [0, 1)", () => {
    fc.assert(
      fc.property(fc.integer(), (seed) => {
        const a = rng(seed), b = rng(seed);
        for (let i = 0; i < 50; i++) {
          const v = a();
          expect(v).toBe(b());
          expect(v >= 0 && v < 1).toBe(true);
        }
      }),
    );
  });
});
