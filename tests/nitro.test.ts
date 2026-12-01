import { describe, expect, it } from "vitest";
import { updateNitro } from "../src/game/nitro";

describe("vehicle nitro", () => {
  it("drains only while boosting forward", () => {
    expect(updateNitro(100, 0.5, true, 1)).toEqual({ fuel: 82, boosting: true });
    expect(updateNitro(100, 0.5, true, -1)).toEqual({ fuel: 100, boosting: false });
  });

  it("recharges when boost is not active and never exceeds capacity", () => {
    expect(updateNitro(40, 0.5, false, 1)).toEqual({ fuel: 46, boosting: false });
    expect(updateNitro(100, 1, false, 0)).toEqual({ fuel: 100, boosting: false });
  });

  it("stops boosting when the tank is empty without going negative", () => {
    expect(updateNitro(5, 1, true, 1)).toEqual({ fuel: 0, boosting: true });
    expect(updateNitro(0, 1, true, 1)).toEqual({ fuel: 0, boosting: false });
    expect(updateNitro(0, 1, false, 1)).toEqual({ fuel: 12, boosting: false });
  });

  it("clamps malformed fuel and elapsed-time values", () => {
    expect(updateNitro(120, -1, true, 1)).toEqual({ fuel: 100, boosting: true });
    expect(updateNitro(Number.NaN, Number.NaN, false, 0)).toEqual({ fuel: 0, boosting: false });
  });
});
