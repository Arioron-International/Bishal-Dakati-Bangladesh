import { beforeAll, describe, expect, it } from "vitest";
import { addGround, createPhysics, type PhysicsWorld } from "../src/physics/world";
import { BIKE_TRACK, bikeLean, SEDAN, SPECS, Vehicle } from "../src/physics/vehicle";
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

describe("motorbike", () => {
  const ws = SPECS.motorbike.wheels!;

  it("rides on a narrow pair of rays per axle, inside its own width", () => {
    expect(SPECS.motorbike.bike).toBe(true);
    expect(ws).toHaveLength(4);
    for (const w of ws) expect(Math.abs(w.x)).toBe(BIKE_TRACK);
    expect(BIKE_TRACK).toBeLessThan(SPECS.motorbike.halfExtents[0]);
    expect(ws.filter((w) => w.front && !w.drive)).toHaveLength(2);
    expect(ws.filter((w) => !w.front && w.drive)).toHaveLength(2);
  });

  it("leans into a turn as a real bike would, never past its limit", () => {
    expect(bikeLean(0, 1)).toBe(0);
    expect(bikeLean(10, 0)).toBe(0);
    // turning left (yaw rate up) leans it over to its left: positive about its back-pointing axis
    expect(bikeLean(8, 0.5)).toBeGreaterThan(0);
    expect(bikeLean(8, -0.5)).toBeLessThan(0);
    // 10 m/s round a 20 m radius: atan(v²/(r·g)) = 27°
    expect(bikeLean(10, 0.5)).toBeCloseTo(Math.atan(100 / (20 * 9.81)), 5);
    expect(Math.abs(bikeLean(30, 2))).toBe(0.6);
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

  it("a motorbike stays upright through a hard turn at speed and on its own at rest", async () => {
    const phys = await createPhysics();
    addGround(phys, 1000);
    const bike = new Vehicle(phys, SPECS.motorbike, { x: 0, y: 2, z: 0 });
    const upright = () => { const r = bike.body.rotation(); return 1 - 2 * (r.x * r.x + r.z * r.z); };
    run(phys, bike, IDLE, 2);
    expect(upright(), "parked").toBeGreaterThan(0.99);
    run(phys, bike, { ...IDLE, throttle: 1 }, 4);
    expect(bike.speedKmh).toBeGreaterThan(50);
    for (const steer of [1, -1, 1]) {
      run(phys, bike, { ...IDLE, throttle: 1, steer }, 1.5);
      expect(upright(), "mid-turn").toBeGreaterThan(0.9);
    }
    expect(bike.body.translation().y, "still on its wheels").toBeGreaterThan(0.2);
  });

  it("an easy-bike is a slow three-wheeler that tips onto two wheels in a hard turn but never over", async () => {
    const spec = SPECS.easy_bike;
    expect(spec.wheels!.filter((w) => w.front)).toHaveLength(1);
    expect(spec.wheels!.filter((w) => w.drive && !w.front)).toHaveLength(2);
    expect(spec.topSpeed).toBeLessThan(SPECS.cng.topSpeed);
    const phys = await createPhysics();
    addGround(phys, 1000);
    const v = new Vehicle(phys, spec, { x: 0, y: 2, z: 0 });
    const upright = () => { const r = v.body.rotation(); return 1 - 2 * (r.x * r.x + r.z * r.z); };
    run(phys, v, IDLE, 1.5);
    run(phys, v, { ...IDLE, throttle: 1 }, 4);
    expect(v.speedKmh).toBeGreaterThan(spec.topSpeed - 5);
    let worst = 1;
    for (let i = 0; i < 180; i++) { run(phys, v, { ...IDLE, throttle: 1, steer: 1 }, DT); worst = Math.min(worst, upright()); }
    expect(worst, "rolls no more than the CNG does (about 32 degrees)").toBeGreaterThan(Math.cos(0.65));
    run(phys, v, { ...IDLE, brake: true }, 3);
    expect(upright(), "back on all three wheels").toBeGreaterThan(0.98);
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
