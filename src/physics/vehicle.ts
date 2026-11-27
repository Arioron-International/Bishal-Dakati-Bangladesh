import type RAPIER from "@dimforge/rapier3d-compat";
import type { PhysicsWorld } from "./world";
import type { DriveInput } from "../core/input";

export interface VehicleSpec {
  halfExtents: [number, number, number]; // chassis half size (x,y,z)
  wheelRadius: number;
  suspensionRest: number;
  maxEngineForce: number;
  maxBrake: number;
  maxSteer: number; // radians
  mass: number;
}

/** Placeholder sedan-sized car; real vehicles (rickshaw, CNG, bus) reuse this controller with their own spec. */
export const SEDAN: VehicleSpec = {
  halfExtents: [0.9, 0.4, 2.1],
  wheelRadius: 0.35,
  suspensionRest: 0.35,
  maxEngineForce: 4500, // N per driven wheel
  maxBrake: 60,
  maxSteer: 0.5,
  mass: 1100,
};

const FRONT_LEFT = 0;
const FRONT_RIGHT = 1;

export class Vehicle {
  readonly body: RAPIER.RigidBody;
  private readonly controller: RAPIER.DynamicRayCastVehicleController;
  private steer = 0;

  constructor(
    phys: PhysicsWorld,
    readonly spec: VehicleSpec,
    private readonly spawn: { x: number; y: number; z: number },
  ) {
    const { rapier, world } = phys;
    const [hx, hy, hz] = spec.halfExtents;
    this.body = world.createRigidBody(
      rapier.RigidBodyDesc.dynamic().setTranslation(spawn.x, spawn.y, spawn.z).setCanSleep(false),
    );
    world.createCollider(rapier.ColliderDesc.cuboid(hx, hy, hz).setMass(spec.mass), this.body);

    this.controller = world.createVehicleController(this.body);
    const dir = { x: 0, y: -1, z: 0 };
    const axle = { x: -1, y: 0, z: 0 };
    const wx = hx - 0.1;
    const wz = hz - 0.5;
    const wy = -hy + 0.1;
    const pos = [
      { x: wx, y: wy, z: -wz }, // front left
      { x: -wx, y: wy, z: -wz }, // front right
      { x: wx, y: wy, z: wz }, // rear left
      { x: -wx, y: wy, z: wz }, // rear right
    ];
    for (let i = 0; i < 4; i++) {
      this.controller.addWheel(pos[i], dir, axle, spec.suspensionRest, spec.wheelRadius);
      this.controller.setWheelSuspensionStiffness(i, 30);
      this.controller.setWheelFrictionSlip(i, 3.5);
      this.controller.setWheelMaxSuspensionTravel(i, 0.3);
    }
  }

  update(dt: number, input: DriveInput): void {
    const { spec, controller } = this;
    if (input.reset) this.reset();

    const target = -input.steer * spec.maxSteer;
    this.steer += (target - this.steer) * Math.min(1, dt * 8);
    controller.setWheelSteering(FRONT_LEFT, this.steer);
    controller.setWheelSteering(FRONT_RIGHT, this.steer);

    const force = input.throttle * spec.maxEngineForce;
    for (let i = 2; i < 4; i++) controller.setWheelEngineForce(i, -force);
    const brake = input.brake ? spec.maxBrake : 0;
    for (let i = 0; i < 4; i++) controller.setWheelBrake(i, brake);

    controller.updateVehicle(dt);
  }

  /** Speed in km/h. */
  get speedKmh(): number {
    return Math.abs(this.controller.currentVehicleSpeed()) * 3.6;
  }

  wheelCount(): number {
    return this.controller.numWheels();
  }

  wheelState(i: number): { suspensionLength: number; steering: number; rotation: number; position: { x: number; y: number; z: number } } {
    const c = this.controller;
    const len = c.wheelSuspensionLength(i) ?? this.spec.suspensionRest;
    const cp = c.wheelChassisConnectionPointCs(i) ?? { x: 0, y: 0, z: 0 };
    return {
      suspensionLength: len,
      steering: c.wheelSteering(i) ?? 0,
      rotation: c.wheelRotation(i) ?? 0,
      position: cp,
    };
  }

  reset(): void {
    const { x, y, z } = this.spawn;
    this.body.setTranslation({ x, y, z }, true);
    this.body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }
}
