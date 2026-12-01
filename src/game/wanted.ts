/** Wanted level 0..5. Drops one star after hiding from police long enough. */
export class Wanted {
  level = 0;
  private unseen = 0;
  private calm = 0;

  /** Seconds police search the last known area before the wanted level starts cooling. */
  static readonly SEARCH_TIME = 4;

  add(n: number): void {
    this.level = Math.min(5, this.level + n);
    this.unseen = 0;
    this.calm = 0;
  }

  /** Ensure at least this level (used by scripted heists). */
  atLeast(n: number): void {
    if (this.level < n) this.level = Math.min(5, n);
    this.unseen = 0;
    this.calm = 0;
  }

  clear(): void {
    this.level = 0;
    this.unseen = 0;
    this.calm = 0;
  }

  /** Seconds out of sight needed to lose one star. */
  static loseTime(level: number): number {
    return 10 + level * 4;
  }

  /** True while police are still searching after losing sight. */
  get searching(): boolean {
    return this.level > 0 && this.unseen < Wanted.SEARCH_TIME;
  }

  /** Progress 0..1 toward losing the next star (for HUD flashing). */
  get coolProgress(): number {
    return this.level === 0 ? 0 : this.calm / Wanted.loseTime(this.level);
  }

  update(dt: number, policeCanSee: boolean): void {
    if (this.level === 0) return;
    if (policeCanSee) {
      this.unseen = 0;
      this.calm = 0;
      return;
    }
    const searchRemaining = Wanted.SEARCH_TIME - this.unseen;
    if (dt < searchRemaining) {
      this.unseen += dt;
      return;
    }
    this.unseen = Wanted.SEARCH_TIME;
    this.calm += dt - searchRemaining;
    if (this.calm >= Wanted.loseTime(this.level)) {
      this.level--;
      this.unseen = 0;
      this.calm = 0;
    }
  }
}
