import { describe, expect, it } from "vitest";
import { MISSIONS, nextMission } from "../src/game/missions";
import { lerpAngle } from "../src/entities/player";

describe("story missions", () => {
  it("run in order and finish", () => {
    expect(nextMission([])?.id).toBe("late");
    expect(nextMission(["late"])?.id).toBe("chanda");
    expect(nextMission(["late", "chanda"])?.id).toBe("heist");
    expect(nextMission(MISSIONS.map((m) => m.id))).toBeNull();
  });

  it("have bilingual titles, briefs and rewards", () => {
    for (const m of MISSIONS) {
      expect(m.title.en.length).toBeGreaterThan(3);
      expect(m.title.bn).toMatch(/[ঀ-৿]/);
      expect(m.brief.length).toBeGreaterThan(40);
      expect(m.reward).toBeGreaterThan(0);
      expect(Number.isFinite(m.start.x) && Number.isFinite(m.start.z)).toBe(true);
    }
  });
});

describe("lerpAngle", () => {
  it("takes the short way round", () => {
    expect(lerpAngle(3, -3, 1)).toBeCloseTo(-3 + Math.PI * 2, 5);
    expect(lerpAngle(0.2, 0.4, 0.5)).toBeCloseTo(0.3, 5);
    expect(lerpAngle(-3, 3, 0.5)).toBeCloseTo(-3 - (Math.PI * 2 - 6) / 2, 5);
  });
});
