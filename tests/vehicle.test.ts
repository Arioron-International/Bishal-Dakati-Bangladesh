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
    expect(car.body.translation().z).toBeLessThan(z0 - 2);
    expect(car.speedKmh).toBeGreaterThan(5);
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
      expect(v.body.translation().z, spec.kind).toBeLessThan(z0 - 1);
      expect(v.speedKmh, spec.kind).toBeLessThanOrEqual(spec.topSpeed + 15);
      v.dispose();
    }
  });
});
