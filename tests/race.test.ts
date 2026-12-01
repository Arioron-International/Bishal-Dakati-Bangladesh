import { describe, expect, it } from "vitest";
import { formatRaceTime, StreetRace } from "../src/game/race";

const course = [
  { name: "Shahbag", x: 10, z: 0, radius: 2 },
  { name: "New Market", x: 20, z: 0, radius: 2 },
];

describe("StreetRace", () => {
  it("advances checkpoints in order and passes at the finish", () => {
    const race = new StreetRace(course, 60);
    expect(race.target?.name).toBe("Shahbag");
    expect(race.update(1, { x: 8, z: 0 })).toBe("running");
    expect(race.target?.name).toBe("New Market");
    expect(race.update(1, { x: 20, z: 0 })).toBe("passed");
    expect(race.target).toBeNull();
  });

  it("fails when time expires before the next checkpoint", () => {
    const race = new StreetRace(course, 1);
    expect(race.update(1, { x: 0, z: 0 })).toBe("failed");
    expect(race.timeLeft).toBe(0);
    expect(race.checkpoint).toBe(0);
  });

  it("does not consume time on the frame the finish is reached", () => {
    const race = new StreetRace(course, 0.1);
    race.checkpoint = 1;
    expect(race.update(0.2, { x: 20, z: 0 })).toBe("passed");
    expect(race.elapsed).toBeCloseTo(0.1);
  });

  it("formats race times consistently", () => {
    expect(formatRaceTime(84.236)).toBe("01:24.24");
    expect(formatRaceTime(-1)).toBe("00:00.00");
  });
});
