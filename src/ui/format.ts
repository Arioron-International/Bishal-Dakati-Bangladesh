/** Money in Bangladeshi taka with lakh/crore grouping (1,25,000). */
export function formatMoney(amount: number): string {
  const n = Math.max(0, Math.round(amount));
  return "৳" + n.toLocaleString("en-IN");
}

/** 24h clock, zero padded. */
export function formatClock(hour: number, minute: number): string {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  const m = ((Math.floor(minute) % 60) + 60) % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

export function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

/** Stars lit for a wanted level, always 0..5. */
export function starStates(wanted: number): boolean[] {
  const w = Math.min(5, Math.max(0, Math.floor(wanted)));
  return Array.from({ length: 5 }, (_, i) => i < w);
}
