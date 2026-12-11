import { describe, expect, it } from "vitest";
import { addGround, createPhysics, type PhysicsWorld } from "../src/physics/world";
import { SPECS, Vehicle, type VehicleKind } from "../src/physics/vehicle";
import type { DriveInput } from "../src/core/input";

const IDLE: DriveInput = { throttle: 0, steer: 0, brake: false, reset: false };
const DT = 1 / 60;

async function world(): Promise<PhysicsWorld> {
  const phys = await createPhysics();
  addGround(phys, 4000);
  phys.world.timestep = DT;
  return phys;
}

function step(phys: PhysicsWorld, car: Vehicle, input: DriveInput): void {
  car.update(DT, input);
  phys.world.step();
}

function run(phys: PhysicsWorld, car: Vehicle, input: DriveInput, seconds: number): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) step(phys, car, input);
}

let spawnX = 0;
function spawn(phys: PhysicsWorld, kind: VehicleKind): Vehicle {
  spawnX += 40;
  const v = new Vehicle(phys, SPECS[kind], { x: spawnX, y: 1.5, z: 0 });
  run(phys, v, IDLE, 2);
  return v;
}

/** Hold a target speed (km/h) with a simple P controller on throttle. */
function cruiseTo(phys: PhysicsWorld, car: Vehicle, kmh: number, maxSeconds = 40): void {
  for (let i = 0; i < maxSeconds / DT; i++) {
    const err = kmh - car.speedKmh;
    step(phys, car, { ...IDLE, throttle: Math.max(-0.2, Math.min(1, err * 0.15)) });
    if (Math.abs(err) < 1.5 && i > 30) return;
  }
}

function upDot(car: Vehicle): number {
  const r = car.body.rotation();
  return 1 - 2 * (r.x * r.x + r.z * r.z);
}

/** Angle in degrees between heading (-z local) and velocity. */
function slipDeg(car: Vehicle): number {
  const r = car.body.rotation();
  const fx = -(2 * (r.x * r.z + r.w * r.y));
  const fz = -(1 - 2 * (r.x * r.x + r.y * r.y));
  const v = car.body.linvel();
  if (Math.hypot(v.x, v.z) < 2) return 0;
  const cross = fx * v.z - fz * v.x;
  const dot = fx * v.x + fz * v.z;
  return Math.abs((Math.atan2(cross, dot) * 180) / Math.PI);
}

export interface Metrics {
  zeroTo100: number;
  brake80m: number;
  radius30: number;
  radius80: number;
  driftSlipMax: number;
  driftRecoverS: number;
  topSpeedKmh: number;
  flipMinUp: number;
}

export async function measureSedan(): Promise<Metrics> {
  const phys = await world();
  let car = spawn(phys, "sedan");
  let t = 0;
  while (car.speedKmh < 100 && t < 25) { step(phys, car, { ...IDLE, throttle: 1 }); t += DT; }
  const zeroTo100 = t;
  car.dispose();
  car = spawn(phys, "sedan");
  cruiseTo(phys, car, 80);
  run(phys, car, { ...IDLE, throttle: 1 }, 0.5);
  const p0 = car.body.translation();
  let guard = 0;
  while (car.speedKmh > 2 && guard++ < 600) step(phys, car, { ...IDLE, throttle: -1 });
  const p1 = car.body.translation();
  const brake80m = Math.hypot(p1.x - p0.x, p1.z - p0.z);
  const radius = (kmh: number): number => {
    const c = spawn(phys, "sedan");
    cruiseTo(phys, c, kmh);
    let sumR = 0, n = 0;
    for (let i = 0; i < 4 / DT; i++) {
      const err = kmh - c.speedKmh;
      step(phys, c, { ...IDLE, throttle: Math.max(-0.2, Math.min(1, err * 0.15)), steer: 1 });
      if (i > 2 / DT) {
        const w = Math.abs(c.body.angvel().y);
        const lv = c.body.linvel();
        if (w > 0.01) { sumR += Math.hypot(lv.x, lv.z) / w; n++; }
      }
    }
    c.dispose();
    return n ? sumR / n : Infinity;
  };
  const radius30 = radius(30);
  const radius80 = radius(80);
  const d = spawn(phys, "sedan");
  cruiseTo(phys, d, 70);
  let driftSlipMax = 0;
  for (let i = 0; i < 0.8 / DT; i++) { step(phys, d, { ...IDLE, throttle: 0.6, steer: 1, brake: true }); driftSlipMax = Math.max(driftSlipMax, slipDeg(d)); }
  let driftRecoverS = 6;
  for (let i = 0; i < 6 / DT; i++) {
    step(phys, d, { ...IDLE, throttle: 0.5, steer: 0 });
    if (slipDeg(d) < 8) { driftRecoverS = i * DT; break; }
  }
  d.dispose();
  const f = spawn(phys, "sedan");
  run(phys, f, { ...IDLE, throttle: 1 }, 25);
  const topSpeedKmh = f.speedKmh;
  let flipMinUp = 1;
  for (let i = 0; i < 4 / DT; i++) { step(phys, f, { ...IDLE, throttle: 1, steer: i < 2 / DT ? 1 : -1 }); flipMinUp = Math.min(flipMinUp, upDot(f)); }
  return { zeroTo100, brake80m, radius30, radius80, driftSlipMax, driftRecoverS, topSpeedKmh, flipMinUp };
}

/**
 * Sedan numbers before the handling overhaul (same harness, 60 Hz):
 *   0-100 km/h 3.97 s | 80->0 km/h 127.8 m | radius 7.9 m @30, 20.0 m @80 |
 *   handbrake drift: 91 deg slip (full spin-out) | top speed 165 km/h | min up-vector 1.0
 * After: see the thresholds below (typical run: 4.5 s, 22 m, 6.4 m, 22 m, 47 deg, 0.2 s, 165, 1.0).
 */
describe("sedan handling metrics", () => {
  it("meets arcade-simcade targets", async () => {
    const m = await measureSedan();
    console.log("METRICS", JSON.stringify(m, (_k, v) => (typeof v === "number" ? Math.round(v * 100) / 100 : v)));
    expect(m.zeroTo100).toBeGreaterThan(3.5); // quick but not a rocket
    expect(m.zeroTo100).toBeLessThan(6);
    expect(m.brake80m).toBeGreaterThan(15);
    expect(m.brake80m).toBeLessThan(32); // ~0.9-1.0 g: real tyres, no belly-flop
    expect(m.radius30).toBeLessThan(9);
    expect(m.radius80).toBeGreaterThan(m.radius30 * 2);
    expect(m.radius80).toBeLessThan(40);
    expect(m.driftSlipMax).toBeGreaterThan(20);
    expect(m.driftSlipMax).toBeLessThan(65); // slide, not spin
    expect(m.driftRecoverS).toBeLessThan(1.5);
    expect(m.topSpeedKmh).toBeGreaterThan(155);
    expect(m.flipMinUp).toBeGreaterThan(0.9);
  }, 120000);
});
