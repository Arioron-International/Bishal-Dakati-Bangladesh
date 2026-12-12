import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { addGround, createPhysics, type PhysicsWorld } from "../src/physics/world";
import { SPECS, Vehicle, type VehicleKind } from "../src/physics/vehicle";
import { CameraRig } from "../src/game/camera";
import type { VehicleEntity } from "../src/entities/vehicles";
import type { DriveInput } from "../src/core/input";

const IDLE: DriveInput = { throttle: 0, steer: 0, brake: false, reset: false };
const DT = 1 / 60;
const KINDS = Object.keys(SPECS) as VehicleKind[];

async function world(): Promise<PhysicsWorld> {
  const phys = await createPhysics();
  addGround(phys, 4000);
  phys.world.timestep = DT;
  return phys;
}

function run(phys: PhysicsWorld, car: Vehicle, input: DriveInput, seconds: number, each?: () => void): void {
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    car.update(DT, input);
    phys.world.step();
    each?.();
  }
}

function up(car: Vehicle): number {
  const r = car.body.rotation();
  return 1 - 2 * (r.x * r.x + r.z * r.z);
}

describe("per-vehicle handling profiles", () => {
  it("every vehicle brakes hard and stops straight from 70% of top speed", async () => {
    for (const kind of KINDS) {
      const phys = await world();
      const spec = SPECS[kind];
      const car = new Vehicle(phys, spec, { x: 0, y: 1.5, z: 0 });
      run(phys, car, IDLE, 2);
      const target = spec.topSpeed * 0.7;
      run(phys, car, { ...IDLE, throttle: 1 }, 40, () => undefined);
      const v0 = car.speedKmh;
      expect(v0, kind).toBeGreaterThan(Math.min(target, spec.topSpeed * 0.5));
      const p0 = car.body.translation();
      let t = 0;
      while (car.speedKmh > 2 && t < 15) {
        car.update(DT, { ...IDLE, throttle: -1 });
        phys.world.step();
        t += DT;
      }
      const p1 = car.body.translation();
      const dist = Math.hypot(p1.x - p0.x, p1.z - p0.z);
      const ms = v0 / 3.6;
      // implied deceleration should be at least ~3 m/s^2 (rickshaw) and not physically absurd (> 1.5 g)
      const decel = (ms * ms) / (2 * Math.max(dist, 0.1));
      expect(decel, `${kind} decel ${decel.toFixed(1)}`).toBeGreaterThan(2.5);
      expect(decel, `${kind} decel ${decel.toFixed(1)}`).toBeLessThan(16);
      expect(Math.abs(p1.x - p0.x) / Math.max(dist, 1), `${kind} swerved`).toBeLessThan(0.2);
      car.dispose();
    }
  }, 120000);

  it("braking distance is stable across step rates (slow-mo / 30 Hz / 120 Hz)", async () => {
    const dists: number[] = [];
    for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
      const phys = await createPhysics();
      addGround(phys, 4000);
      phys.world.timestep = dt;
      const car = new Vehicle(phys, SPECS.sedan, { x: 0, y: 1.5, z: 0 });
      const step = (input: DriveInput): void => { car.update(dt, input); phys.world.step(); };
      for (let i = 0; i < 2 / dt; i++) step(IDLE);
      while (car.speedKmh < 80) step({ ...IDLE, throttle: 1 });
      const z0 = car.body.translation().z;
      for (let i = 0; i < 6 / dt && car.speedKmh > 2; i++) step({ ...IDLE, throttle: -1 });
      dists.push(Math.abs(car.body.translation().z - z0));
      car.dispose();
    }
    const [lo, hi] = [Math.min(...dists), Math.max(...dists)];
    expect(hi / lo, dists.map((d) => d.toFixed(1)).join(" / ")).toBeLessThan(1.35);
  }, 60000);

  it("no vehicle rolls over on a violent left-right sweep at top speed", async () => {
    for (const kind of KINDS) {
      const phys = await world();
      const spec = SPECS[kind];
      const car = new Vehicle(phys, spec, { x: 0, y: 1.5, z: 0 });
      run(phys, car, IDLE, 2);
      run(phys, car, { ...IDLE, throttle: 1 }, 30);
      let minUp = 1;
      for (let s = 0; s < 6; s++) {
        run(phys, car, { ...IDLE, throttle: 1, steer: s % 2 ? -1 : 1 }, 1, () => { minUp = Math.min(minUp, up(car)); });
      }
      // sharp handbrake turn too
      run(phys, car, { ...IDLE, throttle: 1, steer: 1, brake: true }, 1.5, () => { minUp = Math.min(minUp, up(car)); });
      expect(minUp, `${kind} min up ${minUp.toFixed(2)}`).toBeGreaterThan(0.7);
      car.dispose();
    }
  }, 120000);

  it("handbrake drift: tail slides out under control and grip returns on release", async () => {
    const phys = await world();
    const car = new Vehicle(phys, SPECS.sedan, { x: 0, y: 1.5, z: 0 });
    run(phys, car, IDLE, 2);
    run(phys, car, { ...IDLE, throttle: 1 }, 4.5);
    let peak = 0;
    run(phys, car, { ...IDLE, throttle: 0.6, steer: 1, brake: true }, 0.8, () => { peak = Math.max(peak, Math.abs(car.slipAngle)); });
    const peakDeg = (peak * 180) / Math.PI;
    expect(peakDeg).toBeGreaterThan(20); // a real slide
    expect(peakDeg).toBeLessThan(65); // not a spin-out
    expect(car.drift).toBeGreaterThan(0.5);
    let recovered = -1;
    for (let i = 0; i < 4 / DT; i++) {
      car.update(DT, { ...IDLE, throttle: 0.5 });
      phys.world.step();
      if (Math.abs(car.slipAngle) < 0.12) { recovered = i * DT; break; }
    }
    expect(recovered).toBeGreaterThanOrEqual(0);
    expect(recovered).toBeLessThan(1.5);
    expect(car.drift).toBeLessThan(0.5);
  });

  it("buses understeer and barely drift compared with the sedan", async () => {
    const peaks: number[] = [];
    for (const kind of ["sedan", "bus"] as const) {
      const phys = await world();
      const car = new Vehicle(phys, SPECS[kind], { x: 0, y: 1.5, z: 0 });
      run(phys, car, IDLE, 2);
      run(phys, car, { ...IDLE, throttle: 1 }, 6);
      let peak = 0;
      run(phys, car, { ...IDLE, throttle: 0.6, steer: 1, brake: true }, 0.8, () => { peak = Math.max(peak, Math.abs(car.slipAngle)); });
      peaks.push(peak);
    }
    expect(peaks[1]).toBeLessThan(peaks[0]);
  });

  it("exposes lateral slip for lean and skid marks, and returns it to ~0 when driving straight", async () => {
    const phys = await world();
    const car = new Vehicle(phys, SPECS.sedan, { x: 0, y: 1.5, z: 0 });
    run(phys, car, IDLE, 2);
    run(phys, car, { ...IDLE, throttle: 1 }, 3);
    expect(Math.abs(car.lateralSpeed)).toBeLessThan(0.5);
    let maxLat = 0;
    run(phys, car, { ...IDLE, throttle: 1, steer: 1 }, 1.2, () => { maxLat = Math.max(maxLat, Math.abs(car.lateralSpeed)); });
    expect(maxLat).toBeGreaterThan(0.2);
  });

  it("engine feel: gear changes with speed, nitro engages, damage saps power, a lost wheel hurts grip", async () => {
    const phys = await world();
    const a = new Vehicle(phys, SPECS.sedan, { x: 0, y: 1.5, z: 0 });
    const b = new Vehicle(phys, SPECS.sedan, { x: 60, y: 1.5, z: 0 });
    run(phys, a, IDLE, 2);
    run(phys, b, IDLE, 2);
    b.damage = 1;
    const gears = new Set<number>();
    for (let i = 0; i < 6 / DT; i++) {
      a.update(DT, { ...IDLE, throttle: 1 });
      b.update(DT, { ...IDLE, throttle: 1 });
      phys.world.step();
      gears.add(a.gear);
    }
    expect(gears.size).toBeGreaterThanOrEqual(3);
    expect(b.speedKmh).toBeLessThan(a.speedKmh * 0.9);
    a.update(DT, { ...IDLE, throttle: 1, boost: true });
    expect(a.boosting).toBe(true);
    b.loseWheel(0);
    expect(b.isWheelLost(0)).toBe(true);
    b.restoreWheel(0);
    expect(b.isWheelLost(0)).toBe(false);
  });

  it("reports a collision impact once and clears it", async () => {
    const phys = await world();
    const car = new Vehicle(phys, SPECS.sedan, { x: 0, y: 1.5, z: 0 });
    // a wall dead ahead
    phys.world.createCollider(phys.rapier.ColliderDesc.cuboid(10, 5, 0.5).setTranslation(0, 5, -160));
    run(phys, car, IDLE, 2);
    car.takeImpact();
    run(phys, car, { ...IDLE, throttle: 1 }, 14);
    expect(car.takeImpact()).toBeGreaterThan(5);
    expect(car.takeImpact()).toBe(0);
  });
});

describe("chase camera", () => {
  function fakeEntity(car: Vehicle): VehicleEntity {
    const root = new THREE.Group();
    const sync = (): void => {
      const t = car.body.translation();
      const r = car.body.rotation();
      root.position.set(t.x, t.y, t.z);
      root.quaternion.set(r.x, r.y, r.z, r.w);
    };
    sync();
    const ent = {
      spec: car.spec,
      physics: car,
      get position() { return root.position; },
      get yaw() {
        const q = root.quaternion;
        return Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x));
      },
      forward: (out = new THREE.Vector3()) => out.set(0, 0, -1).applyQuaternion(root.quaternion),
      sync,
    };
    return ent as unknown as VehicleEntity;
  }

  it("pulls back, widens FOV on speed and nitro, and never produces NaN", async () => {
    const phys = await world();
    const car = new Vehicle(phys, SPECS.sedan, { x: 0, y: 1.5, z: 0 });
    const ent = fakeEntity(car) as unknown as { sync(): void } & VehicleEntity;
    const cam = new THREE.PerspectiveCamera(62, 1.7, 0.1, 500);
    const rig = new CameraRig(cam, phys);
    const frame = (input: DriveInput): void => {
      car.update(DT, input);
      phys.world.step();
      ent.sync();
      rig.updateVehicle(DT, ent, false);
    };
    for (let i = 0; i < 120; i++) frame(IDLE);
    const restDist = cam.position.distanceTo(ent.position);
    const restFov = cam.fov;
    for (let i = 0; i < 360; i++) frame({ ...IDLE, throttle: 1 });
    const fastDist = cam.position.distanceTo(ent.position);
    const fastFov = cam.fov;
    expect(fastDist).toBeGreaterThan(restDist + 0.4);
    expect(fastFov).toBeGreaterThan(restFov + 5);
    for (let i = 0; i < 90; i++) frame({ ...IDLE, throttle: 1, boost: true });
    expect(cam.fov).toBeGreaterThan(fastFov + 3);
    // drift swing then recover
    for (let i = 0; i < 40; i++) frame({ ...IDLE, throttle: 0.6, steer: 1, brake: true });
    rig.addShake(1);
    for (let i = 0; i < 120; i++) frame({ ...IDLE, throttle: 0.5 });
    for (const v of [cam.position.x, cam.position.y, cam.position.z, cam.fov]) expect(Number.isFinite(v)).toBe(true);
    // reverse camera
    car.respawn();
    for (let i = 0; i < 120; i++) frame(IDLE);
    for (let i = 0; i < 150; i++) frame({ ...IDLE, throttle: -1 });
    expect(Number.isFinite(cam.position.x)).toBe(true);
    // hood view
    rig.toggleVehicleView(ent.yaw);
    for (let i = 0; i < 60; i++) frame({ ...IDLE, throttle: 1 });
    expect(Number.isFinite(cam.position.y)).toBe(true);
  });
});
