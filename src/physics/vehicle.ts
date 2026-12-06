import type RAPIER from "@dimforge/rapier3d-compat";
import type { PhysicsWorld } from "./world";
import type { DriveInput } from "../core/input";

export type VehicleKind = "sedan" | "cng" | "rickshaw" | "bus" | "microbus" | "truck" | "police" | "motorbike" | "easy_bike";

export interface WheelDef {
  x: number;
  z: number;
  front: boolean;
  drive: boolean;
}

export interface VehicleSpec {
  kind: VehicleKind;
  name: { en: string; bn: string };
  halfExtents: [number, number, number];
  wheelRadius: number;
  suspensionRest: number;
  maxEngineForce: number; // N per driven wheel
  maxBrake: number;
  maxSteer: number; // radians
  mass: number;
  topSpeed: number; // km/h
  wheels?: WheelDef[];
  /** Two wheels: the physics rides on a narrow pair of rays at each axle, drawn as one wheel, and leans into turns. */
  bike?: boolean;
}

/** A motorbike's physics wheels sit this far either side of the centre line: narrow, but never tips over. */
export const BIKE_TRACK = 0.16;
/** Height of a ridden bike's centre of mass above the road, metres. */
export const BIKE_COM_HEIGHT = 0.6;
/** How hard (N·m per rad, per kg) a bike is turned back upright, and how much (N·m·s per kg) its tumbling is damped. */
export const BIKE_UPRIGHT = 15;
export const BIKE_UPRIGHT_DAMPING = 2.5;

function quad(hx: number, hz: number, inset = 0.1, zInset = 0.5): WheelDef[] {
  const x = hx - inset, z = hz - zInset;
  return [
    { x: -x, z: -z, front: true, drive: false },
    { x, z: -z, front: true, drive: false },
    { x: -x, z, front: false, drive: true },
    { x, z, front: false, drive: true },
  ];
}

export const SEDAN: VehicleSpec = {
  kind: "sedan", name: { en: "Shonar Sedan", bn: "প্রাইভেট কার" },
  halfExtents: [0.9, 0.4, 2.1], wheelRadius: 0.35, suspensionRest: 0.35,
  maxEngineForce: 3600, maxBrake: 190, maxSteer: 0.52, mass: 1100, topSpeed: 165,
};

export const SPECS: Record<VehicleKind, VehicleSpec> = {
  sedan: SEDAN,
  cng: {
    kind: "cng", name: { en: "CNG Auto-Rickshaw", bn: "সিএনজি" },
    halfExtents: [0.68, 0.45, 1.35], wheelRadius: 0.27, suspensionRest: 0.3,
    maxEngineForce: 1300, maxBrake: 75, maxSteer: 0.65, mass: 450, topSpeed: 70,
    wheels: [
      { x: 0, z: -1.05, front: true, drive: false },
      { x: -0.6, z: 0.85, front: false, drive: true },
      { x: 0.6, z: 0.85, front: false, drive: true },
    ],
  },
  rickshaw: {
    kind: "rickshaw", name: { en: "Cycle Rickshaw", bn: "রিকশা" },
    halfExtents: [0.6, 0.35, 1.25], wheelRadius: 0.34, suspensionRest: 0.3,
    maxEngineForce: 750, maxBrake: 35, maxSteer: 0.7, mass: 160, topSpeed: 26,
    wheels: [
      { x: 0, z: -1.1, front: true, drive: true },
      { x: -0.58, z: 0.75, front: false, drive: false },
      { x: 0.58, z: 0.75, front: false, drive: false },
    ],
  },
  bus: {
    kind: "bus", name: { en: "Local Bus", bn: "লোকাল বাস" },
    halfExtents: [1.25, 1.1, 5.1], wheelRadius: 0.5, suspensionRest: 0.4,
    maxEngineForce: 15500, maxBrake: 1000, maxSteer: 0.44, mass: 8000, topSpeed: 80,
    wheels: quad(1.25, 5.1, 0.12, 1.4),
  },
  microbus: {
    kind: "microbus", name: { en: "Microbus", bn: "মাইক্রোবাস" },
    halfExtents: [0.92, 0.7, 2.3], wheelRadius: 0.36, suspensionRest: 0.35,
    maxEngineForce: 4400, maxBrake: 210, maxSteer: 0.52, mass: 1500, topSpeed: 130,
    wheels: quad(0.92, 2.3, 0.1, 0.55),
  },
  truck: {
    kind: "truck", name: { en: "Painted Truck", bn: "ট্রাক" },
    halfExtents: [1.1, 0.9, 3.6], wheelRadius: 0.5, suspensionRest: 0.4,
    maxEngineForce: 12500, maxBrake: 800, maxSteer: 0.46, mass: 6000, topSpeed: 85,
    wheels: quad(1.1, 3.6, 0.1, 0.9),
  },
  police: {
    kind: "police", name: { en: "Police Pickup", bn: "পুলিশের পিকআপ" },
    halfExtents: [0.95, 0.5, 2.6], wheelRadius: 0.4, suspensionRest: 0.35,
    maxEngineForce: 5200, maxBrake: 230, maxSteer: 0.52, mass: 1700, topSpeed: 165,
    wheels: quad(0.95, 2.6, 0.1, 0.65),
  },
  motorbike: {
    kind: "motorbike", name: { en: "Commuter Motorbike", bn: "মোটরসাইকেল" },
    halfExtents: [0.36, 0.42, 1.0], wheelRadius: 0.3, suspensionRest: 0.28,
    maxEngineForce: 620, maxBrake: 48, maxSteer: 0.55, mass: 210, topSpeed: 100, bike: true,
    wheels: [
      { x: -BIKE_TRACK, z: -0.68, front: true, drive: false },
      { x: BIKE_TRACK, z: -0.68, front: true, drive: false },
      { x: -BIKE_TRACK, z: 0.66, front: false, drive: true },
      { x: BIKE_TRACK, z: 0.66, front: false, drive: true },
    ],
  },
  easy_bike: {
    // battery three-wheeler: one wheel in front, a hub motor on the back axle, slow and quiet
    kind: "easy_bike", name: { en: "Battery Easy-Bike", bn: "ইজিবাইক" },
    halfExtents: [0.56, 0.45, 1.4], wheelRadius: 0.25, suspensionRest: 0.25,
    maxEngineForce: 760, maxBrake: 60, maxSteer: 0.65, mass: 380, topSpeed: 32,
    wheels: [
      { x: 0, z: -1.12, front: true, drive: false },
      { x: -0.5, z: 0.95, front: false, drive: true },
      { x: 0.5, z: 0.95, front: false, drive: true },
    ],
  },
};

/**
 * How far a bike leans into a turn, radians about its own back-pointing axis (negative = over to its right).
 * A real bike leans by atan(v²/(r·g)) = atan(v·ω/g) for speed v and turning rate ω (radians per second,
 * positive turning left), capped so the rider's knee never scrapes the road.
 */
export function bikeLean(speedMs: number, yawRate: number): number {
  const lean = Math.atan((speedMs * yawRate) / 9.81);
  return Math.max(-0.6, Math.min(0.6, lean));
}

export class Vehicle {
  readonly body: RAPIER.RigidBody;
  readonly controller: RAPIER.DynamicRayCastVehicleController;
  readonly wheels: WheelDef[];
  private steer = 0;
  private readonly spawn: { x: number; y: number; z: number; yaw: number };

  constructor(
    private readonly phys: PhysicsWorld,
    readonly spec: VehicleSpec,
    spawn: { x: number; y: number; z: number; yaw?: number },
  ) {
    const { rapier, world } = phys;
    const [hx, hy, hz] = spec.halfExtents;
    this.spawn = { yaw: 0, ...spawn };
    const q = yawQuat(this.spawn.yaw);
    this.body = world.createRigidBody(
      rapier.RigidBodyDesc.dynamic()
        .setTranslation(spawn.x, spawn.y, spawn.z)
        .setRotation(q)
        .setCanSleep(false)
        .setAngularDamping(0.65),
    );
    const shape = rapier.ColliderDesc.cuboid(hx, hy, hz).setFriction(0.6);
    if (spec.bike) {
      // bike and rider: the weight sits low between the wheels (engine, rider's hips), not mid-box, or the
      // first twist of the throttle lifts the front and a narrow track rolls it over
      const cy = -hy + BIKE_COM_HEIGHT - (spec.suspensionRest + spec.wheelRadius - 0.1);
      const m = spec.mass, box = (a: number, b: number) => (m / 3) * (a * a + b * b);
      shape.setMassProperties(m, { x: 0, y: cy, z: 0 }, { x: box(hy, hz), y: box(hx, hz), z: box(hx, hy) }, { x: 0, y: 0, z: 0, w: 1 });
    } else shape.setMass(spec.mass);
    world.createCollider(shape, this.body);

    this.controller = world.createVehicleController(this.body);
    // Our chassis faces -z; Rapier's default forward axis is x, which made engine
    // force push sideways into the tyre grip. Forward = local z (index 2).
    (this.controller as unknown as { setIndexForwardAxis: number }).setIndexForwardAxis = 2;
    this.wheels = spec.wheels ?? quad(hx, hz);
    const dir = { x: 0, y: -1, z: 0 };
    const axle = { x: -1, y: 0, z: 0 };
    const wy = -hy + 0.1;
    this.wheels.forEach((w, i) => {
      this.controller.addWheel({ x: w.x, y: wy, z: w.z }, dir, axle, spec.suspensionRest, spec.wheelRadius);
      this.controller.setWheelSuspensionStiffness(i, 30);
      this.controller.setWheelFrictionSlip(i, spec.kind === "rickshaw" ? 2.2 : 3.5);
      this.controller.setWheelMaxSuspensionTravel(i, 0.3);
      this.controller.setWheelSuspensionCompression(i, 2.5);
      this.controller.setWheelSuspensionRelaxation(i, 3.5);
      // Rapier caps suspension force at 6 kN by default: far too low for a loaded bus or truck
      this.controller.setWheelMaxSuspensionForce(i, (spec.mass * 9.81 * 4) / this.wheels.length);
    });
  }

  update(dt: number, input: DriveInput): void {
    const { spec, controller } = this;
    if (input.reset) this.reset();
    if (input.throttle !== 0 || input.steer !== 0) this.body.wakeUp();

    const kmh = this.speedKmh;
    // snappy steering & faster counter-steer return like GTA
    const speedFactor = 1 / (1 + kmh / 55);
    const target = -input.steer * spec.maxSteer * (0.38 + 0.62 * speedFactor);
    const steerRate = input.steer === 0 || Math.sign(target) !== Math.sign(this.steer) ? 14 : 9;
    this.steer += (target - this.steer) * Math.min(1, dt * steerRate);

    const fwdSpeed = this.forwardSpeed;
    // low-end launch torque boost for crisp off-the-line acceleration
    const launch = kmh < 40 ? 1 + 0.45 * (1 - kmh / 40) : 1;
    let force = input.throttle * spec.maxEngineForce * launch * (input.boost ? 1.65 : 1);
    const speedLimit = spec.topSpeed * (input.boost ? 1.25 : 1);
    if (kmh > speedLimit && Math.sign(input.throttle) === Math.sign(-fwdSpeed)) force = 0;
    if (input.throttle < 0 && fwdSpeed > -1) force *= 0.55;

    const handbrake = input.brake;
    const footBrake = input.throttle !== 0 && Math.abs(fwdSpeed) > 1 && Math.sign(input.throttle) === Math.sign(fwdSpeed);
    if (footBrake) force = 0;

    const baseSlip = spec.kind === "rickshaw" ? 2.2 : 2.9;
    const rearSlip = handbrake && kmh > 12 ? (spec.kind === "rickshaw" ? 1.0 : 1.25) : baseSlip;

    this.wheels.forEach((w, i) => {
      controller.setWheelSteering(i, w.front ? this.steer : 0);
      controller.setWheelEngineForce(i, w.drive ? -force : 0);
      controller.setWheelFrictionSlip(i, w.front ? baseSlip : rearSlip);
      let wheelBrake = 0;
      if (handbrake) wheelBrake = w.front ? spec.maxBrake * 0.25 : spec.maxBrake;
      else if (footBrake) wheelBrake = spec.maxBrake * 0.9;
      else if (input.throttle === 0) wheelBrake = spec.maxBrake * 0.04;
      controller.setWheelBrake(i, wheelBrake);
    });
    controller.updateVehicle(dt);

    // GTA-style arcade stabilization: gentle downforce, lateral grip, and anti-roll/anti-pitch
    const r = this.body.rotation();
    const rx = 1 - 2 * (r.y * r.y + r.z * r.z);
    const ry = 2 * (r.x * r.y + r.w * r.z);
    const rz = 2 * (r.x * r.z - r.w * r.y);
    const uy = 1 - 2 * (r.x * r.x + r.z * r.z);
    const fx = -(2 * (r.x * r.z + r.w * r.y));
    const fy = -(2 * (r.y * r.z - r.w * r.x));
    const fz = -(1 - 2 * (r.x * r.x + r.y * r.y));

    if (uy > 0.35) {
      if (kmh > 5) {
        this.body.applyImpulse({ x: 0, y: -spec.mass * 0.03 * kmh * dt, z: 0 }, true);
        if (!handbrake) {
          const lv = this.body.linvel();
          const vLat = lv.x * rx + lv.z * rz;
          const damp = -vLat * spec.mass * Math.min(1, dt * 2.4);
          this.body.applyImpulse({ x: rx * damp, y: 0, z: rz * damp }, true);
        }
      }
      // restore upright roll & pitch (with angular velocity damping so it never oscillates)
      const av = this.body.angvel();
      if (spec.bike) {
        // a bike is too light and narrow for the car's rule: a spring turning its up axis back to vertical,
        // damped on every spin but yaw, so it shrugs off kerbs and landings and still turns freely
        const ux = 2 * (r.x * r.y - r.w * r.z), uz = 2 * (r.y * r.z + r.w * r.x);
        const k = BIKE_UPRIGHT * spec.mass * dt, c = BIKE_UPRIGHT_DAMPING * spec.mass * dt;
        this.body.applyTorqueImpulse({ x: -uz * k - av.x * c, y: 0, z: ux * k - av.z * c }, true);
        return;
      }
      const rollVel = av.x * -fx + av.z * -fz;
      const pitchVel = av.x * rx + av.z * rz;
      const rollCorr = (ry * 4.5 - rollVel * 0.8) * spec.mass * dt;
      const pitchCorr = (-fy * 3.0 - pitchVel * 0.6) * spec.mass * dt;
      this.body.applyTorqueImpulse({
        x: fx * rollCorr + rx * pitchCorr,
        y: 0,
        z: fz * rollCorr + rz * pitchCorr,
      }, true);
    }
  }

  /** Signed Rapier vehicle speed in m/s: negative = moving forward (-z), positive = reversing. */
  get forwardSpeed(): number {
    return this.controller.currentVehicleSpeed();
  }

  get speedKmh(): number {
    return Math.abs(this.controller.currentVehicleSpeed()) * 3.6;
  }

  wheelCount(): number {
    return this.controller.numWheels();
  }

  wheelState(i: number): { suspensionLength: number; steering: number; rotation: number } {
    const c = this.controller;
    return {
      suspensionLength: c.wheelSuspensionLength(i) ?? this.spec.suspensionRest,
      steering: c.wheelSteering(i) ?? 0,
      rotation: c.wheelRotation(i) ?? 0,
    };
  }

  get steering(): number {
    return this.steer;
  }

  reset(): void {
    const t = this.body.translation();
    const r = this.body.rotation();
    // flip upright where it is, keeping heading
    const yaw = Math.atan2(2 * (r.w * r.y + r.x * r.z), 1 - 2 * (r.y * r.y + r.x * r.x));
    this.body.setTranslation({ x: t.x, y: t.y + 1.5, z: t.z }, true);
    this.body.setRotation(yawQuat(yaw), true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }

  respawn(): void {
    const { x, y, z, yaw } = this.spawn;
    this.body.setTranslation({ x, y, z }, true);
    this.body.setRotation(yawQuat(yaw), true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }

  dispose(): void {
    this.phys.world.removeVehicleController(this.controller);
    this.phys.world.removeRigidBody(this.body);
  }
}

export function yawQuat(yaw: number): { x: number; y: number; z: number; w: number } {
  return { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
}
