/** Pure helpers for the GPS waypoint: route sampling and distance text. No rendering here. */

export interface RoutePoint {
  x: number;
  z: number;
  y: number;
  /** Unit direction of travel along the route at this point. */
  dx: number;
  dz: number;
}

interface Hit {
  /** Index of the segment's first vertex. */
  seg: number;
  t: number;
  x: number;
  z: number;
}

/** Closest point on the polyline `route` ([x0, z0, x1, z1, ...]) to (px, pz). */
function closest(route: readonly number[], px: number, pz: number): Hit | null {
  const n = route.length / 2;
  if (n < 2) return null;
  let best: Hit | null = null;
  let bestD = Infinity;
  for (let i = 0; i < n - 1; i++) {
    const ax = route[i * 2], az = route[i * 2 + 1];
    const bx = route[i * 2 + 2], bz = route[i * 2 + 3];
    const sx = bx - ax, sz = bz - az;
    const l2 = sx * sx + sz * sz;
    const t = l2 < 1e-9 ? 0 : Math.max(0, Math.min(1, ((px - ax) * sx + (pz - az) * sz) / l2));
    const x = ax + sx * t, z = az + sz * t;
    const d = (px - x) ** 2 + (pz - z) ** 2;
    if (d < bestD) {
      bestD = d;
      best = { seg: i, t, x, z };
    }
  }
  return best;
}

/** Metres of route still ahead of (px, pz). Falls back to the straight line when there is no route. */
export function remainingLength(route: readonly number[] | null, px: number, pz: number, tx: number, tz: number): number {
  if (!route || route.length < 4) return Math.hypot(tx - px, tz - pz);
  const hit = closest(route, px, pz);
  if (!hit) return Math.hypot(tx - px, tz - pz);
  let len = Math.hypot(route[hit.seg * 2 + 2] - hit.x, route[hit.seg * 2 + 3] - hit.z);
  for (let i = hit.seg + 1; i < route.length / 2 - 1; i++) {
    len += Math.hypot(route[i * 2 + 2] - route[i * 2], route[i * 2 + 3] - route[i * 2 + 1]);
  }
  return len;
}

/**
 * Points along the route ahead of the player: every `spacing` metres, starting `offset` metres past
 * the player's position on the route, for at most `maxDist` metres. `ys` holds the road height at each
 * route vertex (flyovers) and is interpolated.
 */
export function sampleRoute(
  route: readonly number[], ys: readonly number[], px: number, pz: number,
  spacing: number, maxDist: number, offset = spacing, max = 64,
): RoutePoint[] {
  const out: RoutePoint[] = [];
  const hit = closest(route, px, pz);
  if (!hit || spacing <= 0) return out;
  const n = route.length / 2;
  let seg = hit.seg;
  let x = hit.x, z = hit.z;
  let travelled = 0;
  let next = offset;
  while (seg < n - 1 && out.length < max && travelled <= maxDist) {
    const bx = route[seg * 2 + 2], bz = route[seg * 2 + 3];
    const segLen = Math.hypot(bx - x, bz - z);
    if (segLen < 1e-6) {
      seg++;
      x = bx;
      z = bz;
      continue;
    }
    const dx = (bx - x) / segLen, dz = (bz - z) / segLen;
    // fraction of the whole segment where (x, z) sits, for height interpolation
    const full = Math.hypot(bx - route[seg * 2], bz - route[seg * 2 + 1]) || 1;
    const startFrac = 1 - segLen / full;
    while (next <= travelled + segLen && out.length < max && next <= maxDist) {
      const d = next - travelled;
      const frac = startFrac + d / full;
      const y0 = ys[seg] ?? 0, y1 = ys[seg + 1] ?? y0;
      out.push({ x: x + dx * d, z: z + dz * d, y: y0 + (y1 - y0) * frac, dx, dz });
      next += spacing;
    }
    travelled += segLen;
    seg++;
    x = bx;
    z = bz;
  }
  return out;
}

/** "45 m", "320 m", "1.4 km": the number shown next to the waypoint. */
export function formatDistance(m: number): string {
  if (m < 100) return `${Math.max(0, Math.round(m / 5) * 5)} m`;
  if (m < 1000) return `${Math.round(m / 10) * 10} m`;
  return `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`;
}

/** Rough minutes to arrive at an average speed in m/s, shown as "~3 min" past a minute. */
export function formatEta(m: number, speed: number): string {
  const s = m / Math.max(0.1, speed);
  if (s < 60) return "<1 min";
  return `~${Math.round(s / 60)} min`;
}
