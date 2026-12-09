import { beforeAll, describe, expect, it } from "vitest";
import { addGround, createPhysics, type PhysicsWorld } from "../src/physics/world";
import { SEDAN, SPECS, Vehicle } from "../src/physics/vehicle";
import type { DriveInput } from "../src/core/input";

const IDLE: DriveInput = { throttle: 0, steer: 0, brake: false, reset: false };
const DT = 1 / 60;

function run(phys: PhysicsWorld, car: Vehicle, input: DriveInput, seconds: number): void {
  phys.world.timestep = DT;
  for (let i = 0; i < seconds / DT; i++) {
    car.update(DT, input);
    phys.world.step();
  }
}

describe("Vehicle", () => {
  let phys: PhysicsWorld;
  let car: Vehicle;

  beforeAll(async () => {
    phys = await createPhysics();
    addGround(phys);
    car = new Vehicle(phys, SEDAN, { x: 0, y: 2, z: 0 });
  });

  it("has four wheels and settles on the ground", () => {
    expect(car.wheelCount()).toBe(4);
    run(phys, car, IDLE, 3);
    const y = car.body.translation().y;
    expect(y).toBeGreaterThan(0.3);
    expect(y).toBeLessThan(1.5);
  });

  it("accelerates forward (-z) under throttle", () => {
    const z0 = car.body.translation().z;
    run(phys, car, { ...IDLE, throttle: 1 }, 3);
    expect(car.body.translation().z).toBeLessThan(z0 - 20);
    // regression: with Rapier's default forward axis (x) the car crawled at ~5 km/h
    expect(car.speedKmh).toBeGreaterThan(40);
  });

  it("brakes to a near stop", () => {
    run(phys, car, { ...IDLE, brake: true }, 6);
    expect(car.speedKmh).toBeLessThan(3);
  });

  it("respawn returns the car to its spawn", () => {
    car.respawn();
    const t = car.body.translation();
    expect(Math.abs(t.x)).toBeLessThan(0.5);
    expect(Math.abs(t.z)).toBeLessThan(0.5);
  });

  it("every Bangladeshi vehicle settles and drives", () => {
    for (const spec of Object.values(SPECS)) {
      const v = new Vehicle(phys, spec, { x: 50 + Math.random() * 400, y: 3, z: 50 });
      run(phys, v, IDLE, 2);
      const z0 = v.body.translation().z;
      run(phys, v, { ...IDLE, throttle: 1 }, 3);
      expect(v.body.translation().z, spec.kind).toBeLessThan(z0 - 8);
      expect(v.speedKmh, spec.kind).toBeLessThanOrEqual(spec.topSpeed + 15);
      v.dispose();
    }
  });
});

describe("Vehicle handling", () => {
  it("steers right with positive steer and stays upright", async () => {
    const phys = await createPhysics();
    addGround(phys, 1000);
    const car = new Vehicle(phys, SEDAN, { x: 0, y: 2, z: 0 });
    run(phys, car, IDLE, 1);
    run(phys, car, { ...IDLE, throttle: 1 }, 2);
    run(phys, car, { ...IDLE, throttle: 0.3, steer: 1 }, 1);
    const r = car.body.rotation();
    const yaw = Math.atan2(2 * (r.w * r.y + r.x * r.z), 1 - 2 * (r.y * r.y + r.x * r.x));
    expect(yaw).toBeLessThan(-0.2); // turning right from facing -z means yaw goes negative
    const up = 1 - 2 * (r.x * r.x + r.z * r.z);
    expect(up).toBeGreaterThan(0.9);
  });

  it("buses and trucks ride on their suspension, not their belly", async () => {
    const phys = await createPhysics();
    addGround(phys, 1000);
    for (const k of ["bus", "truck"] as const) {
      const spec = SPECS[k];
      const v = new Vehicle(phys, spec, { x: k === "bus" ? -30 : 30, y: 3, z: 0 });
      run(phys, v, IDLE, 2);
      expect(v.body.translation().y - spec.halfExtents[1], k).toBeGreaterThan(0.15);
    }
  });

  it("a loaded rickshaw van is the slowest thing on the road and stays upright in a hard turn", async () => {
    const phys = await createPhysics();
    addGround(phys, 1000);
    const spec = SPECS.rickshaw_van;
    expect(spec.wheels!.filter((w) => w.front)).toHaveLength(1);
    expect(spec.topSpeed).toBeLessThan(SPECS.rickshaw.topSpeed);
    expect(spec.mass).toBeGreaterThan(SPECS.rickshaw.mass);
    const v = new Vehicle(phys, spec, { x: 0, y: 2, z: 0 });
    run(phys, v, IDLE, 1.5);
    run(phys, v, { ...IDLE, throttle: 1 }, 5);
    expect(v.speedKmh).toBeGreaterThan(spec.topSpeed - 6);
    expect(v.speedKmh).toBeLessThanOrEqual(spec.topSpeed + 3);
    let worst = 1;
    for (let i = 0; i < 120; i++) {
      run(phys, v, { ...IDLE, throttle: 1, steer: 1 }, DT);
      const r = v.body.rotation();
      worst = Math.min(worst, 1 - 2 * (r.x * r.x + r.z * r.z));
    }
    expect(worst).toBeGreaterThan(0.8);
    run(phys, v, { ...IDLE, brake: true }, 3);
    const r = v.body.rotation();
    expect(1 - 2 * (r.x * r.x + r.z * r.z)).toBeGreaterThan(0.98);
  });
});
