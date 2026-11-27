/** Wanted level 0..5. Drops one star after hiding from police long enough. */
export class Wanted {
  level = 0;
  private calm = 0;

  add(n: number): void {
    this.level = Math.min(5, this.level + n);
    this.calm = 0;
  }

  /** Ensure at least this level (used by scripted heists). */
  atLeast(n: number): void {
    if (this.level < n) this.level = Math.min(5, n);
    this.calm = 0;
  }

  clear(): void {
    this.level = 0;
    this.calm = 0;
  }

  /** Seconds out of sight needed to lose one star. */
  static loseTime(level: number): number {
    return 10 + level * 4;
  }

  /** Progress 0..1 toward losing the next star (for HUD flashing). */
  get coolProgress(): number {
    return this.level === 0 ? 0 : this.calm / Wanted.loseTime(this.level);
  }

  update(dt: number, policeCanSee: boolean): void {
    if (this.level === 0) return;
    if (policeCanSee) {
      this.calm = 0;
      return;
    }
    this.calm += dt;
    if (this.calm >= Wanted.loseTime(this.level)) {
      this.level--;
      this.calm = 0;
    }
  }
}
