import type * as THREE from "three";
import type { VehicleKind } from "../physics/vehicle";
import type { VehicleEntity } from "../entities/vehicles";
import type { Character, Look, NpcRole } from "../entities/character";
import type { PropKind } from "../entities/props";

export interface Spot {
  x: number;
  z: number;
}

/** A place beside (or in) the road, with the way to face there. */
export interface Berth extends Spot {
  yaw: number;
}

/** Someone a mission put in the world. They are on foot, animated, and can be knocked out. */
export interface MissionActor {
  readonly pos: THREE.Vector3;
  readonly yaw: number;
  readonly down: boolean;
  /** 0..1, how suspicious a guard is. Tints their vision cone. */
  alert: number;
  /** Walk there and stop. True once they have arrived. */
  walkTo(p: Spot, speed?: number): boolean;
  /** Go for the player. */
  fight(): void;
  /** Wander off along the pavement (stepping up onto it at `via` first) and despawn out of sight. */
  leave(via?: Spot): void;
  remove(): void;
}

export interface ActorOptions {
  /** A street role, a fixed look, or a private security guard. */
  as: NpcRole | "guard" | Look;
  at: Berth;
  /** Punches needed to knock them out (default 1). */
  hp?: number;
  /** Walk back and forth between these points. */
  patrol?: readonly Spot[];
  /** Stand still but look from side to side by this many radians. */
  sweep?: number;
  /** Draw the area they can see on the ground. */
  sight?: { range: number; half: number };
}

/** A parcel, bag or box that can stand on the ground, be carried, or ride on a vehicle. */
export interface MissionProp {
  place(p: Spot): void;
  /** On the player's back, or loaded on their vehicle when they are driving. Call every frame. */
  carry(): void;
  remove(): void;
}

/** What a mission may do to the world. Implemented by Game. */
export interface MissionHost {
  readonly playerPos: THREE.Vector3;
  readonly playerVehicle: VehicleEntity | null;
  readonly wantedLevel: number;
  readonly who: "mushfiq" | "meherin";
  setWanted(level: number): void;
  say(who: string, bn: string, en: string, secs?: number): void;
  help(html: string, secs?: number): void;
  objective(html: string | null): void;
  marker(p: Spot | null, radius?: number, color?: number): void;
  gps(p: Spot | null): void;
  timer(secs: number | null): void;
  /** A labelled 0..1 bar under the clock (cargo condition, comfort, suspicion). null hides it. */
  gauge(label: string | null, value?: number, tone?: "good" | "bad"): void;
  /** Fade to black, change the time of day, fade back in. `pace` slows the clock until the mission ends. */
  setClock(hour: number, caption: string, pace?: number): void;
  spawnVehicle(kind: VehicleKind, x: number, z: number, yaw: number, tint?: number): VehicleEntity;
  /** A vehicle waiting at the kerb. It is never culled during the mission, and is removed if the mission fails. */
  parkVehicle(kind: VehicleKind, at: Berth, tint?: number): VehicleEntity;
  /** Where people get on: the nearside front door. */
  doorway(v: VehicleEntity): Spot;
  /** The pavement on the side of the road nearest `p`, facing the road. `along` shifts it down the street. */
  kerb(p: Spot, along?: number): Berth;
  /** The kerbside lane next to `p`, facing with the traffic. */
  lane(p: Spot, halfWidth?: number): Berth;
  /** True when no building stands between the two points. */
  canSee(a: Spot, b: Spot): boolean;
  actor(o: ActorOptions): MissionActor;
  prop(kind: PropKind): MissionProp;
  /** A passenger on foot. Without a look it is the other protagonist. */
  spawnCompanion(look?: Look): Character;
  companionBoard(c: Character, v: VehicleEntity): void;
  /** Hang off the bus door, the way Dhaka's helpers do. */
  companionHangOn(c: Character, v: VehicleEntity): void;
  /** Step out on the kerb and walk away. */
  companionAlight(c: Character): void;
  removeCompanion(c: Character): void;
  addMoney(n: number): void;
  sound(kind: "phone" | "pickup" | "sting"): void;
  titleCard(t1: string, t2: string, t3: string): void;
}

export type MissionResult = "running" | "passed" | { fail: string };

export interface MissionDef {
  id: string;
  title: { en: string; bn: string };
  brief: string;
  start: Spot;
  reward: number;
  create(): MissionScript;
}

export interface MissionScript {
  /** returns "running" | "passed" | a failure reason */
  update(dt: number, h: MissionHost): MissionResult;
  dispose(h: MissionHost): void;
}

export interface Step {
  enter?: (h: MissionHost) => void;
  tick: (dt: number, h: MissionHost, s: Steps) => boolean | { fail: string };
}

/** Small helper for scripting steps in order. */
export class Steps implements MissionScript {
  private i = 0;
  private entered = false;
  t = 0;
  constructor(private readonly steps: Step[], private readonly cleanup: (h: MissionHost) => void = () => {}) {}

  update(dt: number, h: MissionHost): MissionResult {
    if (this.i >= this.steps.length) return "passed";
    const s = this.steps[this.i];
    if (!this.entered) {
      this.entered = true;
      this.t = 0;
      s.enter?.(h);
    }
    this.t += dt;
    const r = s.tick(dt, h, this);
    if (typeof r === "object") return r;
    if (r) {
      this.i++;
      this.entered = false;
    }
    return this.i >= this.steps.length ? "passed" : "running";
  }

  dispose(h: MissionHost): void {
    h.marker(null);
    h.gps(null);
    h.timer(null);
    h.gauge(null);
    h.objective(null);
    this.cleanup(h);
  }
}

/**
 * Somebody has phoned the thana: the police turn up `after` seconds later, long enough to get back to a ride
 * from wherever the player is standing. A gauge counts it down.
 */
export class Tipoff {
  private called = false;
  constructor(readonly after: number, readonly stars: number) {}

  /** Call every tick with the seconds since the tip-off. True once the police are on their way. */
  update(h: MissionHost, t: number): boolean {
    if (this.called) return true;
    if (t < this.after) {
      h.gauge("Police on the way", 1 - t / this.after);
      return false;
    }
    this.called = true;
    h.gauge(null);
    h.setWanted(this.stars);
    return true;
  }
}

/** Seconds of warning a tip-off gives: time to run back to a parked car and pull away. */
export const TIPOFF_WARNING = 10;

export const distance = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);
export const near = (p: Spot, q: Spot, r: number): boolean => distance(p, q) < r;
export const kmhOf = (v: VehicleEntity | null): number => v?.physics?.speedKmh ?? 0;
export const taka = (n: number): string => `৳${Math.round(n).toLocaleString("en-IN")}`;

/** The last beat of a mission: clear the HUD, settle up (bonuses, the closing line), hold for a moment. */
export function ending(settle: (h: MissionHost) => void, hold = 4): Step {
  return {
    enter: (h) => {
      h.marker(null);
      h.gps(null);
      h.timer(null);
      h.gauge(null);
      h.objective(null);
      settle(h);
    },
    tick: (_dt, _h, s) => s.t > hold,
  };
}

/**
 * How well something rides: 1 is perfect, 0 is ruined. Only damage to the vehicle it is in counts
 * (crashes, potholes, bullets), so what the player sees happen to the car is what happens to the load.
 */
export class Ride {
  condition = 1;
  private vehicle: object | null = null;
  private health = 0;

  /** @param toughness vehicle health that has to be lost before the load is ruined */
  constructor(private readonly toughness: number) {}

  /** Call every frame. Returns how much condition was lost this frame. */
  update(v: { health: number } | null): number {
    if (!v || v !== this.vehicle) {
      // just loaded, or between vehicles: old dents on this one are not our fault
      this.vehicle = v;
      this.health = v?.health ?? 0;
      return 0;
    }
    const lost = Math.max(0, this.health - v.health) / this.toughness; // repairs don't mend the load
    this.health = v.health;
    this.condition = Math.max(0, this.condition - lost);
    return lost;
  }
}

/** True when the straight line from `a` to `b` passes through a box turned by `yaw` (a parked van, say). */
export function blockedBy(a: Spot, b: Spot, box: Spot & { yaw: number; halfW: number; halfL: number }): boolean {
  // into the box's own frame: x across it, z along it
  const c = Math.cos(box.yaw), s = Math.sin(box.yaw);
  const local = (p: Spot): [number, number] => {
    const dx = p.x - box.x, dz = p.z - box.z;
    return [c * dx - s * dz, s * dx + c * dz];
  };
  const [ax, az] = local(a), [bx, bz] = local(b);
  let t0 = 0, t1 = 1;
  for (const [p, d, half] of [[ax, bx - ax, box.halfW], [az, bz - az, box.halfL]]) {
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(p) > half) return false;
      continue;
    }
    const u = (-half - p) / d, v = (half - p) / d;
    t0 = Math.max(t0, Math.min(u, v));
    t1 = Math.min(t1, Math.max(u, v));
  }
  return t0 < t1;
}

/**
 * How fast a guard notices something, per second: 0 outside their field of view, rising as it gets
 * closer. 1 / rate is the time the player has to get out of sight.
 */
export function noticeRate(guard: Spot & { yaw: number }, target: Spot, range: number, half: number): number {
  const dx = target.x - guard.x, dz = target.z - guard.z;
  const d = Math.hypot(dx, dz);
  if (d > range) return 0;
  if (d < 0.01) return 2;
  // yaw 0 faces -z
  const facing = (-Math.sin(guard.yaw) * dx - Math.cos(guard.yaw) * dz) / d;
  if (facing < Math.cos(half)) return 0;
  return 0.25 + (1 - d / range); // a glimpse at the edge of the beam takes 4 s to raise the alarm, 6 m away about 1.3 s
}
