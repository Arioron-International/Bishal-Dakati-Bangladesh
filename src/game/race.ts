import { SPOTS } from "../world/places";

export interface RaceCheckpoint {
  name: string;
  x: number;
  z: number;
  radius: number;
}

export type RaceResult = "running" | "passed" | "failed";

export const STREET_RACE_CHECKPOINTS: readonly RaceCheckpoint[] = [
  { name: "Shahbag", ...SPOTS.shahbag, radius: 16 },
  { name: "New Market", ...SPOTS.newMarket, radius: 16 },
  { name: "Hatirpool", ...SPOTS.hatirpool, radius: 16 },
  { name: "Dhanmondi garage", ...SPOTS.garage, radius: 16 },
];
export const STREET_RACE_TIME_LIMIT = 300;
export const STREET_RACE_REWARD = 10000;

/** Timed checkpoint progression for the Free Roam street race. */
export class StreetRace {
  checkpoint = 0;
  timeLeft: number;

  constructor(readonly checkpoints: readonly RaceCheckpoint[], seconds: number) {
    this.timeLeft = seconds;
  }

  get target(): RaceCheckpoint | null {
    return this.checkpoints[this.checkpoint] ?? null;
  }

  update(dt: number, position: { x: number; z: number }): RaceResult {
    const target = this.target;
    if (!target) return "passed";
    if (Math.hypot(position.x - target.x, position.z - target.z) <= target.radius) {
      this.checkpoint++;
      if (!this.target) return "passed";
    }
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    return this.timeLeft === 0 ? "failed" : "running";
  }
}
