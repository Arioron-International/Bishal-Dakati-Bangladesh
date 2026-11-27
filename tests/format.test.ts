import { describe, expect, it } from "vitest";
import { clamp01, formatClock, formatMoney, starStates } from "../src/ui/format";

describe("ui format", () => {
  it("formats taka with lakh grouping", () => {
    expect(formatMoney(125000)).toBe("৳1,25,000");
    expect(formatMoney(-5)).toBe("৳0");
  });

  it("formats and wraps the clock", () => {
    expect(formatClock(7, 5)).toBe("07:05");
    expect(formatClock(25, 61)).toBe("01:01");
  });

  it("lights wanted stars within 0..5", () => {
    expect(starStates(0).filter(Boolean)).toHaveLength(0);
    expect(starStates(3).filter(Boolean)).toHaveLength(3);
    expect(starStates(9).filter(Boolean)).toHaveLength(5);
  });

  it("clamps to 0..1", () => {
    expect(clamp01(-1)).toBe(0);
    expect(clamp01(2)).toBe(1);
  });
});
