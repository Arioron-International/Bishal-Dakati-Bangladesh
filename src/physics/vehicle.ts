import type RAPIER from "@dimforge/rapier3d-compat";
import type { PhysicsWorld } from "./world";
import type { DriveInput } from "../core/input";

export type VehicleKind = "sedan" | "cng" | "rickshaw" | "bus" | "microbus" | "truck" | "police";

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
}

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
  maxEngineForce: 3000, maxBrake: 140, maxSteer: 0.5, mass: 1100, topSpeed: 150,
};

export const SPECS: Record<VehicleKind, VehicleSpec> = {
  sedan: SEDAN,
  cng: {
    kind: "cng", name: { en: "CNG Auto-Rickshaw", bn: "সিএনজি" },
    halfExtents: [0.68, 0.45, 1.35], wheelRadius: 0.27, suspensionRest: 0.3,
    maxEngineForce: 1150, maxBrake: 60, maxSteer: 0.65, mass: 450, topSpeed: 65,
    wheels: [
      { x: 0, z: -1.05, front: true, drive: false },
      { x: -0.6, z: 0.85, front: false, drive: true },
      { x: 0.6, z: 0.85, front: false, drive: true },
    ],
  },
  rickshaw: {
    kind: "rickshaw", name: { en: "Cycle Rickshaw", bn: "রিকশা" },
    halfExtents: [0.6, 0.35, 1.25], wheelRadius: 0.34, suspensionRest: 0.3,
    maxEngineForce: 700, maxBrake: 30, maxSteer: 0.7, mass: 160, topSpeed: 24,
    wheels: [
      { x: 0, z: -1.1, front: true, drive: true },
      { x: -0.58, z: 0.75, front: false, drive: false },
      { x: 0.58, z: 0.75, front: false, drive: false },
    ],
  },
  bus: {
    kind: "bus", name: { en: "Local Bus", bn: "লোকাল বাস" },
    halfExtents: [1.25, 1.1, 5.1], wheelRadius: 0.5, suspensionRest: 0.4,
    maxEngineForce: 14000, maxBrake: 900, maxSteer: 0.42, mass: 8000, topSpeed: 75,
    wheels: quad(1.25, 5.1, 0.12, 1.4),
  },
  microbus: {
    kind: "microbus", name: { en: "Microbus", bn: "মাইক্রোবাস" },
    halfExtents: [0.92, 0.7, 2.3], wheelRadius: 0.36, suspensionRest: 0.35,
    maxEngineForce: 3800, maxBrake: 160, maxSteer: 0.5, mass: 1500, topSpeed: 120,
    wheels: quad(0.92, 2.3, 0.1, 0.55),
  },
  truck: {
    kind: "truck", name: { en: "Painted Truck", bn: "ট্রাক" },
    halfExtents: [1.1, 0.9, 3.6], wheelRadius: 0.5, suspensionRest: 0.4,
    maxEngineForce: 11000, maxBrake: 700, maxSteer: 0.45, mass: 6000, topSpeed: 80,
    wheels: quad(1.1, 3.6, 0.1, 0.9),
  },
  police: {
    kind: "police", name: { en: "Police Pickup", bn: "পুলিশের পিকআপ" },
    halfExtents: [0.95, 0.5, 2.6], wheelRadius: 0.4, suspensionRest: 0.35,
    maxEngineForce: 4600, maxBrake: 180, maxSteer: 0.5, mass: 1700, topSpeed: 150,
    wheels: quad(0.95, 2.6, 0.1, 0.65),
  },
};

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
        .setAngularDamping(0.3),
    );
    world.createCollider(rapier.ColliderDesc.cuboid(hx, hy, hz).setMass(spec.mass).setFriction(0.6), this.body);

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

    // less steering at speed so highways don't feel twitchy
    const speedFactor = 1 / (1 + this.speedKmh / 60);
    const target = -input.steer * spec.maxSteer * (0.45 + 0.55 * speedFactor);
    this.steer += (target - this.steer) * Math.min(1, dt * 6);

    const fwdSpeed = this.forwardSpeed;
    let force = input.throttle * spec.maxEngineForce;
    if (this.speedKmh > spec.topSpeed && Math.sign(input.throttle) === Math.sign(-fwdSpeed)) force = 0;
    // reversing is slow
    if (input.throttle < 0 && fwdSpeed > -1) force *= 0.5;
    let brake = input.brake ? spec.maxBrake : 0;
    // pressing against the direction of travel brakes first
    if (input.throttle !== 0 && Math.abs(fwdSpeed) > 1 && Math.sign(input.throttle) === Math.sign(fwdSpeed)) {
      brake = spec.maxBrake * 0.8;
      force = 0;
    }
    // gentle rolling resistance when coasting
    if (input.throttle === 0 && !input.brake) brake = spec.maxBrake * 0.04;

    this.wheels.forEach((w, i) => {
      controller.setWheelSteering(i, w.front ? this.steer : 0);
      controller.setWheelEngineForce(i, w.drive ? -force : 0);
      controller.setWheelBrake(i, brake);
    });
    controller.updateVehicle(dt);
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
