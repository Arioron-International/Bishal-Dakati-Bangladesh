import { describe, expect, it } from "vitest";
import { advance, FIXED_DT } from "../src/core/loop";

describe("fixed timestep", () => {
  it("runs one step per FIXED_DT of frame time", () => {
    const { steps, rest } = advance(0, FIXED_DT * 3 + 0.001);
    expect(steps).toBe(3);
    expect(rest).toBeCloseTo(0.001, 5);
  });

  it("clamps very long frames", () => {
    const { steps } = advance(0, 5);
    expect(steps).toBeLessThanOrEqual(7);
  });

  it("carries the remainder to the next frame", () => {
    const first = advance(0, FIXED_DT * 0.5);
    expect(first.steps).toBe(0);
    const second = advance(first.rest, FIXED_DT * 0.6);
    expect(second.steps).toBe(1);
  });
});
