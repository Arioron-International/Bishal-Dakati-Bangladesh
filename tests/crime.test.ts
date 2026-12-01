import { describe, expect, it } from "vitest";
import { combinedWitnessChance } from "../src/game/crime";

describe("crime witnesses", () => {
  it("does not detect a crime when nobody can see it", () => {
    expect(combinedWitnessChance(0, 0.5)).toBe(0);
  });

  it("uses the configured chance for one witness", () => {
    expect(combinedWitnessChance(1, 0.5)).toBe(0.5);
  });

  it("raises detection chance with each additional witness", () => {
    expect(combinedWitnessChance(2, 0.5)).toBe(0.75);
  });

  it("clamps invalid chances and witness counts safely", () => {
    expect(combinedWitnessChance(3, 2)).toBe(1);
    expect(combinedWitnessChance(-1, 0.5)).toBe(0);
    expect(combinedWitnessChance(2, Number.NaN)).toBe(0);
  });
});
