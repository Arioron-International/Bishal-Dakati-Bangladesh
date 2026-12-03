/** How much room traffic leaves around things. Pure geometry, no rendering. */

/** A vehicle seen from above: yaw 0 faces -z, half-width `hx`, half-length `hz`. */
export interface Footprint {
  x: number;
  z: number;
  yaw: number;
  hx: number;
  hz: number;
}

/** Anything traffic has to avoid: a vehicle, or something round such as a person. */
export type Blocker = Footprint | { x: number; z: number; r: number };

const STOP_SHORT = 1.5; // metres left in front when stopping
const SIDE_ROOM = 0.6; // room needed to pass beside something
const ONCOMING_ROOM = 0.2; // oncoming traffic keeps to its own side, so it can pass closer

/** Seconds face to face with an oncoming vehicle before pulling aside for it, and how fast a vehicle moves over. */
export const GIVE_WAY_AFTER = 1.5;
export const PULL_ASIDE_SPEED = 0.8;

/**
 * How far `me` has to move sideways (along its own left, negative for right) for `other`, coming the
 * other way, to get past: away from it, by just enough. 0 when there is already room.
 */
export function squeezeFor(me: Footprint, other: Footprint): number {
  const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw);
  const s = (other.x - me.x) * fz - (other.z - me.z) * fx;
  const c = Math.abs(Math.cos(other.yaw - me.yaw)), sn = Math.abs(Math.sin(other.yaw - me.yaw));
  const need = me.hx + c * other.hx + sn * other.hz + ONCOMING_ROOM + 0.15 - Math.abs(s);
  if (need <= 0) return 0;
  return s > 0 ? -need : need;
}

/** Seconds without moving before a vehicle tries to clear a standoff, and how long it then has to get past. */
export const STANDOFF = 12;
export const NUDGE_TIME = 5;
export const NUDGE_SPEED = 2;
/** Metres within which a vehicle edging through a standoff makes others wait their turn. */
export const NUDGE_CLEARANCE = 14;

/**
 * Free road in front of `me` before `other`, or null when `other` is behind, beside or too far ahead.
 * A vehicle's own length and width are used, turned the way it faces: a bus is long but not wide, so
 * one in the opposite lane is not in the way.
 */
export function gapAhead(me: Footprint, other: Blocker, look: number): number | null {
  const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw);
  const dx = other.x - me.x, dz = other.z - me.z;
  const along = dx * fx + dz * fz;
  if (along <= 0) return null;
  let ahead: number, side: number, room = SIDE_ROOM;
  if ("r" in other) ahead = side = other.r;
  else {
    const c = Math.cos(other.yaw - me.yaw), s = Math.abs(Math.sin(other.yaw - me.yaw));
    ahead = Math.abs(c) * other.hz + s * other.hx;
    side = Math.abs(c) * other.hx + s * other.hz;
    if (c < -0.7) room = ONCOMING_ROOM;
  }
  if (along > look + ahead || Math.abs(dx * fz - dz * fx) > me.hx + side + room) return null;
  return Math.max(0, along - me.hz - ahead - STOP_SHORT);
}

const CATCH_UP = 3; // m/s on top of its own speed that a vehicle may use to get back to its line
const BUMPER_SWING = 6; // m/s, the fastest a bumper may sweep sideways in a turn

/**
 * Where a vehicle gets to this frame on its way to its place in the lane. Physics turns a jump into speed,
 * so snapping into the next street's lane would hit the player like a bullet: ease across instead. One
 * that is standing still barely drifts.
 */
export function easeTo(from: { x: number; z: number }, to: { x: number; z: number }, speed: number, dt: number): { x: number; z: number } {
  const dx = to.x - from.x, dz = to.z - from.z;
  const d = Math.hypot(dx, dz);
  const step = (speed + Math.min(CATCH_UP, 0.5 + speed * 0.6)) * dt;
  return d <= step ? { x: to.x, z: to.z } : { x: from.x + (dx / d) * step, z: from.z + (dz / d) * step };
}

/** Turn towards `to`, no faster than a vehicle of this half-length can without its bumpers hitting things hard. */
export function easeYaw(from: number, to: number, halfLength: number, dt: number): number {
  const d = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  const limit = (BUMPER_SWING / halfLength) * dt;
  return from + Math.max(-limit, Math.min(limit, d * Math.min(1, dt * 5)));
}

/**
 * Whether `other` edging through a standoff makes `me` wait my turn. Only one close by does: a jammed junction
 * has several knots, and each can be untied at the same time.
 */
export function waitsForNudge(me: { x: number; z: number }, other: { x: number; z: number; nudge: number }): boolean {
  return other.nudge > 0 && Math.hypot(other.x - me.x, other.z - me.z) < NUDGE_CLEARANCE;
}

/**
 * Whether a vehicle clearing a standoff may edge past `other`: only past stopped traffic that is crossing
 * or facing it. The queue in front, going the same way, is waiting for something real.
 */
export function mayNudgePast(me: { yaw: number }, other: { yaw: number; speed: number }): boolean {
  return other.speed < 0.5 && Math.cos(other.yaw - me.yaw) < 0.5;
}
