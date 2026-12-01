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
  elapsed = 0;

  constructor(readonly checkpoints: readonly RaceCheckpoint[], seconds: number) {
    this.timeLeft = seconds;
  }

  get target(): RaceCheckpoint | null {
    return this.checkpoints[this.checkpoint] ?? null;
  }

  update(dt: number, position: { x: number; z: number }): RaceResult {
    const delta = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    this.elapsed += Math.min(delta, this.timeLeft);
    const target = this.target;
    if (!target) return "passed";
    if (Math.hypot(position.x - target.x, position.z - target.z) <= target.radius) {
      this.checkpoint++;
      if (!this.target) return "passed";
    }
    this.timeLeft = Math.max(0, this.timeLeft - delta);
    return this.timeLeft === 0 ? "failed" : "running";
  }
}

export function formatRaceTime(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const minutes = Math.floor(safe / 60);
  return `${String(minutes).padStart(2, "0")}:${(safe % 60).toFixed(2).padStart(5, "0")}`;
}
