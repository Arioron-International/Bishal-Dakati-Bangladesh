import type RAPIER from "@dimforge/rapier3d-compat";
import type { PhysicsWorld } from "./world";
import type { DriveInput } from "../core/input";

export type VehicleKind = "sedan" | "cng" | "rickshaw" | "rickshaw_van" | "bus" | "microbus" | "truck" | "police" | "motorbike" | "easy_bike";

/** Pedal-powered: no engine, lighter grip, ridden by a rickshawalla. */
export function isPedal(kind: VehicleKind): boolean {
  return kind === "rickshaw" || kind === "rickshaw_van";
}

export interface WheelDef {
  x: number;
  z: number;
  front: boolean;
  drive: boolean;
}

export interface HandlingProfile {
  /** Rear grip relative to front: <1 loose / oversteer, >1 planted / understeer. */
  rearGrip: number;
  /** Rear grip multiplier while the handbrake drift is fully engaged. */
  driftGrip: number;
  /** Peak braking deceleration, m/s^2. */
  brakeDecel: number;
  /** Speed (km/h) at which steering authority is roughly halved. */
  steerRef: number;
  /** 0..1 automatic counter-steer toward the velocity direction when sliding. */
  counterSteer: number;
  /** Anti-spin: slip angle ceiling in degrees. */
  maxSlipDeg: number;
  /** Arcade lateral grip: how fast sideways velocity is bled off (1/s). */
  lateralGrip: number;
  /** 0..1 load transfer: braking loads the fronts, throttle loads the rears. */
  weightTransfer: number;
  /** Peak cornering acceleration in g used to cap the yaw rate (anti spin-out). */
  yawGrip: number;
  /** Yaw flick (rad/s) added when the handbrake is pulled while steering. */
  driftKick: number;
}

export const DEFAULT_HANDLING: HandlingProfile = {
  rearGrip: 0.97, driftGrip: 0.42, brakeDecel: 10, steerRef: 90, counterSteer: 0.85,
  maxSlipDeg: 52, lateralGrip: 2.4, weightTransfer: 0.22, yawGrip: 1.7, driftKick: 0.8,
};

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
  /** Per-vehicle handling character; omitted fields use DEFAULT_HANDLING. */
  handling?: Partial<HandlingProfile>;
  /** Forward gears (default 5) and the power cut while shifting, seconds. */
  gears?: number;
  shiftTime?: number;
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
    handling: { rearGrip: 0.86, driftGrip: 0.5, brakeDecel: 6, steerRef: 60, maxSlipDeg: 48, yawGrip: 1.2, driftKick: 0.9 },
    gears: 4,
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
    handling: { rearGrip: 0.9, driftGrip: 0.6, brakeDecel: 3.5, steerRef: 30, yawGrip: 0.9, driftKick: 0.5 },
    gears: 3,
    wheels: [
      { x: 0, z: -1.1, front: true, drive: true },
      { x: -0.58, z: 0.75, front: false, drive: false },
      { x: 0.58, z: 0.75, front: false, drive: false },
    ],
  },
  rickshaw_van: {
    kind: "rickshaw_van", name: { en: "Rickshaw Van", bn: "রিকশা ভ্যান" },
    halfExtents: [0.64, 0.35, 1.35], wheelRadius: 0.34, suspensionRest: 0.3,
    maxEngineForce: 700, maxBrake: 40, maxSteer: 0.66, mass: 230, topSpeed: 22,
    handling: { rearGrip: 0.95, driftGrip: 0.7, brakeDecel: 3.2, steerRef: 28, yawGrip: 0.8, driftKick: 0.3 },
    gears: 3,
    wheels: [
      { x: 0, z: -1.15, front: true, drive: true },
      { x: -0.62, z: 0.85, front: false, drive: false },
      { x: 0.62, z: 0.85, front: false, drive: false },
    ],
  },
  bus: {
    kind: "bus", name: { en: "Local Bus", bn: "লোকাল বাস" },
    halfExtents: [1.25, 1.1, 5.1], wheelRadius: 0.5, suspensionRest: 0.4,
    maxEngineForce: 15500, maxBrake: 1000, maxSteer: 0.44, mass: 8000, topSpeed: 80,
    handling: { rearGrip: 1.12, driftGrip: 0.8, brakeDecel: 6.2, steerRef: 70, counterSteer: 0.95, maxSlipDeg: 30, lateralGrip: 3, weightTransfer: 0.08, yawGrip: 0.85, driftKick: 0.3 },
    gears: 6, shiftTime: 0.3,
    wheels: quad(1.25, 5.1, 0.12, 1.4),
  },
  microbus: {
    kind: "microbus", name: { en: "Microbus", bn: "মাইক্রোবাস" },
    halfExtents: [0.92, 0.7, 2.3], wheelRadius: 0.36, suspensionRest: 0.35,
    maxEngineForce: 4400, maxBrake: 210, maxSteer: 0.52, mass: 1500, topSpeed: 130,
    handling: { rearGrip: 1.02, driftGrip: 0.55, brakeDecel: 8, steerRef: 80, maxSlipDeg: 42, weightTransfer: 0.16, yawGrip: 1.45, driftKick: 0.8 },
    wheels: quad(0.92, 2.3, 0.1, 0.55),
  },
  truck: {
    kind: "truck", name: { en: "Painted Truck", bn: "ট্রাক" },
    halfExtents: [1.1, 0.9, 3.6], wheelRadius: 0.5, suspensionRest: 0.4,
    maxEngineForce: 12500, maxBrake: 800, maxSteer: 0.46, mass: 6000, topSpeed: 85,
    handling: { rearGrip: 1.1, driftGrip: 0.75, brakeDecel: 6.5, steerRef: 70, counterSteer: 0.95, maxSlipDeg: 32, lateralGrip: 3, weightTransfer: 0.1, yawGrip: 0.9, driftKick: 0.35 },
    gears: 6, shiftTime: 0.28,
    wheels: quad(1.1, 3.6, 0.1, 0.9),
  },
  police: {
    kind: "police", name: { en: "Police Pickup", bn: "পুলিশের পিকআপ" },
    halfExtents: [0.95, 0.5, 2.6], wheelRadius: 0.4, suspensionRest: 0.35,
    maxEngineForce: 5200, maxBrake: 230, maxSteer: 0.52, mass: 1700, topSpeed: 165,
    handling: { rearGrip: 0.98, driftGrip: 0.45, brakeDecel: 9.5, steerRef: 90, yawGrip: 1.8, driftKick: 1.0 },
    wheels: quad(0.95, 2.6, 0.1, 0.65),
  },
  motorbike: {
    kind: "motorbike", name: { en: "Commuter Motorbike", bn: "মোটরসাইকেল" },
    halfExtents: [0.36, 0.42, 1.0], wheelRadius: 0.3, suspensionRest: 0.28,
    maxEngineForce: 620, maxBrake: 48, maxSteer: 0.55, mass: 210, topSpeed: 100, bike: true,
    handling: { rearGrip: 1, driftGrip: 0.7, brakeDecel: 7.5, steerRef: 55, counterSteer: 0.95, maxSlipDeg: 28, lateralGrip: 3.2, weightTransfer: 0.1, yawGrip: 1.25, driftKick: 0.35 },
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
    handling: { rearGrip: 0.95, driftGrip: 0.6, brakeDecel: 5, steerRef: 40, maxSlipDeg: 40, weightTransfer: 0.12, yawGrip: 0.95, driftKick: 0.4 },
    gears: 1,
    wheels: [
      { x: 0, z: -1.12, front: true, drive: false },
      { x: -0.5, z: 0.95, front: false, drive: true },
      { x: 0.5, z: 0.95, front: false, drive: true },
    ],
  },
};

const G = 9.81;
/** Rapier wheel-brake units per (m/s^2 * kg) at 60 Hz: empirically ~1/44. The brake is a per-step impulse cap, so it is also scaled by dt*60. */
const BRAKE_K = 1 / 44;
const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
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
  readonly handling: HandlingProfile;
  /** Slip angle in radians, + = sliding to the right of the heading (0 when slow or reversing). */
  slipAngle = 0;
  /** Sideways velocity in m/s, + = right. Cheap proxy for body lean and skid marks. */
  lateralSpeed = 0;
  /** 0..1 handbrake-drift engagement: ramps in fast, bleeds out slowly for a smooth recovery. */
  drift = 0;
  /** Engine speed 0..1 within the current gear (audio / HUD) and the gear itself (0 = reverse). */
  rpm = 0;
  gear = 1;
  /** True while nitro is actually applied. */
  boosting = false;
  /** 0..1 damage fed by the owner: saps power, grip and top speed. */
  damage = 0;
  private impactPeak = 0;
  private steer = 0;
  private readonly spawn: { x: number; y: number; z: number; yaw: number };
  private readonly nWheels: number;
  private readonly nFront: number;
  private readonly nRear: number;
  private readonly inertiaY: number;
  private readonly gearCount: number;
  private readonly shiftTime: number;
  private readonly lastSlip: Float32Array;
  private readonly lastBrake: Float32Array;
  private readonly lost: Uint8Array;
  private readonly imp = { x: 0, y: 0, z: 0 };
  private readonly tq = { x: 0, y: 0, z: 0 };
  private shiftTimer = 0;
  private longAccel = 0;
  private prevVF = 0;
  private prevSpeed = 0;
  private prevHandbrake = false;

  constructor(
    private readonly phys: PhysicsWorld,
    readonly spec: VehicleSpec,
    spawn: { x: number; y: number; z: number; yaw?: number },
  ) {
    const { rapier, world } = phys;
    const [hx, hy, hz] = spec.halfExtents;
    this.spawn = { yaw: 0, ...spawn };
    this.handling = { ...DEFAULT_HANDLING, ...spec.handling };
    this.gearCount = spec.gears ?? 5;
    this.shiftTime = spec.shiftTime ?? 0.16;
    const q = yawQuat(this.spawn.yaw);
    this.body = world.createRigidBody(
      rapier.RigidBodyDesc.dynamic()
        .setTranslation(spawn.x, spawn.y, spawn.z)
        .setRotation(q)
        .setCanSleep(false)
        .setAngularDamping(0.65),
    );
    // Low centre of mass (engine and axles sit under the roof line) so cars resist rolling, with
    // the old box inertia. Low-friction shell: cars slide along walls instead of grabbing them.
    // A bike carries engine and rider between the wheels, or the first twist of the throttle lifts the front.
    const m = spec.mass;
    const comY = spec.bike ? -hy + BIKE_COM_HEIGHT - (spec.suspensionRest + spec.wheelRadius - 0.1) : -hy * 0.45;
    world.createCollider(
      rapier.ColliderDesc.cuboid(hx, hy, hz)
        .setMassProperties(
          m,
          { x: 0, y: comY, z: 0 },
          { x: (m / 3) * (hy * hy + hz * hz), y: (m / 3) * (hx * hx + hz * hz), z: (m / 3) * (hx * hx + hy * hy) },
          { x: 0, y: 0, z: 0, w: 1 },
        )
        .setFriction(0.22)
        .setRestitution(0.12),
      this.body,
    );
    this.inertiaY = (m / 3) * (hx * hx + hz * hz);

    this.controller = world.createVehicleController(this.body);
    // Our chassis faces -z; Rapier's default forward axis is x, which made engine
    // force push sideways into the tyre grip. Forward = local z (index 2).
    (this.controller as unknown as { setIndexForwardAxis: number }).setIndexForwardAxis = 2;
    this.wheels = spec.wheels ?? quad(hx, hz);
    this.nWheels = this.wheels.length;
    this.nFront = this.wheels.filter((w) => w.front).length || 1;
    this.nRear = Math.max(1, this.nWheels - this.wheels.filter((w) => w.front).length);
    this.lastSlip = new Float32Array(this.nWheels).fill(-1);
    this.lastBrake = new Float32Array(this.nWheels).fill(-1);
    this.lost = new Uint8Array(this.nWheels);
    const dir = { x: 0, y: -1, z: 0 };
    const axle = { x: -1, y: 0, z: 0 };
    const wy = -hy + 0.1;
    this.wheels.forEach((w, i) => {
      this.controller.addWheel({ x: w.x, y: wy, z: w.z }, dir, axle, spec.suspensionRest, spec.wheelRadius);
      this.controller.setWheelSuspensionStiffness(i, 30);
      this.controller.setWheelFrictionSlip(i, isPedal(spec.kind) ? 2.2 : 3.5);
      this.controller.setWheelMaxSuspensionTravel(i, 0.3);
      this.controller.setWheelSuspensionCompression(i, 2.5);
      this.controller.setWheelSuspensionRelaxation(i, 3.5);
      // Rapier caps suspension force at 6 kN by default: far too low for a loaded bus or truck
      this.controller.setWheelMaxSuspensionForce(i, (spec.mass * 9.81 * 4) / this.wheels.length);
    });
  }

  /** Knock a wheel off (damage): it stops driving and its tyre loses most grip. */
  loseWheel(i: number): void {
    if (i >= 0 && i < this.nWheels) this.lost[i] = 1;
  }

  restoreWheel(i: number): void {
    if (i >= 0 && i < this.nWheels) this.lost[i] = 0;
  }

  isWheelLost(i: number): boolean {
    return this.lost[i] === 1;
  }

  /** Read-and-clear the biggest sudden speed loss (m/s) since the last call. Useful for crash FX. */
  takeImpact(): number {
    const v = this.impactPeak;
    this.impactPeak = 0;
    return v;
  }

  update(dt: number, input: DriveInput): void {
    const { spec, controller, handling: h } = this;
    if (input.reset) this.reset();
    const moving = input.throttle !== 0 || input.steer !== 0;
    if (moving) this.body.wakeUp();

    const handbrake = input.brake;
    const kmh = this.speedKmh;
    const fwdSpeed = this.forwardSpeed; // Rapier: negative = forward

    // Parked traffic: hold the brakes and skip every driver aid.
    if (!moving && handbrake && kmh < 1.5) {
      this.steer = 0;
      this.slipAngle = this.lateralSpeed = this.drift = 0;
      this.boosting = false;
      this.prevHandbrake = true;
      this.holdParked(dt);
      controller.updateVehicle(dt);
      return;
    }

    // ---- body frame
    const r = this.body.rotation();
    const rx = 1 - 2 * (r.y * r.y + r.z * r.z);
    const ry = 2 * (r.x * r.y + r.w * r.z);
    const rz = 2 * (r.x * r.z - r.w * r.y);
    const uy = 1 - 2 * (r.x * r.x + r.z * r.z);
    const fx = -(2 * (r.x * r.z + r.w * r.y));
    const fy = -(2 * (r.y * r.z - r.w * r.x));
    const fz = -(1 - 2 * (r.x * r.x + r.y * r.y));
    const lv = this.body.linvel();
    const vF = lv.x * fx + lv.z * fz; // + = forward
    const vL = lv.x * rx + lv.z * rz; // + = right
    this.lateralSpeed = vL;
    this.slipAngle = vF > 1.5 ? Math.atan2(vL, vF) : 0;

    // sudden speed loss = collision
    const spd = Math.hypot(lv.x, lv.z);
    const lostSpeed = this.prevSpeed - spd;
    if (lostSpeed > this.impactPeak && lostSpeed > 2) this.impactPeak = lostSpeed;
    this.prevSpeed = spd;
    // smoothed longitudinal acceleration for load transfer
    const a = dt > 1e-5 ? (vF - this.prevVF) / dt : 0;
    this.prevVF = vF;
    this.longAccel += (clamp(a, -14, 14) - this.longAccel) * Math.min(1, dt * 6);

    // ---- drift state: fast in, slow out
    const wantDrift = handbrake && kmh > 12;
    this.drift = wantDrift
      ? Math.min(1, this.drift + dt * 9)
      : Math.max(0, this.drift - dt * (Math.abs(this.slipAngle) > 0.35 ? 1.6 : 2.6));
    if (wantDrift && !this.prevHandbrake && kmh > 25 && input.steer !== 0 && uy > 0.6) {
      // handbrake flick: swing the tail out
      this.tq.x = 0; this.tq.z = 0;
      this.tq.y = -Math.sign(input.steer) * h.driftKick * Math.min(1, kmh / 80) * this.inertiaY;
      this.body.applyTorqueImpulse(this.tq, true);
    }
    this.prevHandbrake = handbrake;

    // ---- steering: speed-sensitive authority + counter-steer assist
    const k = kmh / h.steerRef;
    const auth = 0.22 + 0.78 / (1 + k * Math.sqrt(k));
    let target = -input.steer * spec.maxSteer * auth;
    if (vF > 3 && kmh > 15 && uy > 0.5) {
      const over = Math.abs(this.slipAngle) - 0.05;
      if (over > 0) target -= Math.sign(this.slipAngle) * Math.min(over, 0.7) * h.counterSteer * spec.maxSteer * 1.4;
    }
    target = clamp(target, -spec.maxSteer, spec.maxSteer);
    const steerRate = input.steer === 0 || Math.sign(target) !== Math.sign(this.steer) ? 14 : 9;
    this.steer += (target - this.steer) * Math.min(1, dt * steerRate);

    // ---- engine: gearbox torque curve, shift cut, taper to top speed
    const reverse = input.throttle < 0 && fwdSpeed > -1;
    this.boosting = !!input.boost && input.throttle > 0 && !reverse;
    const limit = (reverse ? spec.topSpeed * 0.28 : spec.topSpeed * (this.boosting ? 1.25 : 1)) * (1 - 0.15 * this.damage);
    let force = 0;
    if (input.throttle !== 0) {
      let t: number;
      if (reverse) {
        t = 0.55;
        this.gear = 0;
        this.rpm = clamp(kmh / limit, 0, 1);
      } else {
        const band = (spec.topSpeed * 1.04) / this.gearCount;
        const gi = Math.min(this.gearCount - 1, Math.floor(kmh / band));
        if (gi + 1 > this.gear && this.gear >= 1) this.shiftTimer = this.shiftTime;
        this.gear = gi + 1;
        const frac = clamp((kmh - gi * band) / band, 0, 1);
        const rpm = gi === 0 ? 0.25 + 0.75 * frac : 0.45 + 0.55 * frac;
        this.rpm = rpm;
        const curve = 1 - 1.3 * (rpm - 0.7) * (rpm - 0.7);
        const ratio = 1.2 - 0.5 * (gi / Math.max(1, this.gearCount - 1));
        t = curve * ratio;
      }
      const taper = clamp(1 - Math.pow(kmh / (limit * 1.02), 4), 0, 1);
      force = input.throttle * spec.maxEngineForce * t * taper * (1 - 0.45 * this.damage) * (this.boosting ? 1.55 : 1);
      if (this.shiftTimer > 0) force *= 0.3;
      if (kmh > limit && Math.sign(input.throttle) === Math.sign(-fwdSpeed)) force = 0;
    } else {
      this.rpm = Math.max(0, this.rpm - dt * 1.5);
    }
    if (this.shiftTimer > 0) this.shiftTimer -= dt;

    const footBrake = input.throttle !== 0 && Math.abs(fwdSpeed) > 1 && Math.sign(input.throttle) === Math.sign(fwdSpeed);
    if (footBrake) force = 0;

    // ---- tyres: front/rear balance, weight transfer, drift, damage
    const base = isPedal(spec.kind) ? 2.2 : 2.9;
    const lt = clamp(this.longAccel / G, -1, 1) * h.weightTransfer; // + accelerating: load moves rearward
    const frontSlip = base * (1 - lt);
    const rearSlip = base * h.rearGrip * (1 + lt) * (1 - (1 - h.driftGrip) * this.drift);

    // ---- brakes in Newtons, sized from the target deceleration
    const brakeTotal = h.brakeDecel * spec.mass * BRAKE_K * (dt * 60);
    const frontShare = 0.62 / this.nFront;
    const rearShare = 0.38 / this.nRear;
    const rolling = input.throttle === 0 ? 0.05 * brakeTotal : 0;

    for (let i = 0; i < this.nWheels; i++) {
      const w = this.wheels[i];
      const gone = this.lost[i] === 1;
      controller.setWheelSteering(i, w.front ? this.steer : 0);
      controller.setWheelEngineForce(i, w.drive && !gone ? -force : 0);
      let slip = w.front ? frontSlip : rearSlip;
      if (gone) slip *= 0.35;
      slip = Math.round(slip * 50) / 50;
      if (slip !== this.lastSlip[i]) {
        this.lastSlip[i] = slip;
        controller.setWheelFrictionSlip(i, slip);
      }
      let wheelBrake: number;
      if (handbrake) wheelBrake = w.front ? brakeTotal * frontShare * 0.2 : (brakeTotal * (this.drift > 0.5 ? 0.25 : 0.8)) / this.nRear;
      else if (footBrake) wheelBrake = brakeTotal * (w.front ? frontShare : rearShare) * clamp(Math.abs(input.throttle) + 0.15, 0, 1);
      else wheelBrake = rolling * (w.front ? frontShare : rearShare);
      wheelBrake = Math.round(wheelBrake * 4) / 4;
      if (wheelBrake !== this.lastBrake[i]) {
        this.lastBrake[i] = wheelBrake;
        controller.setWheelBrake(i, wheelBrake);
      }
    }
    controller.updateVehicle(dt);

    // ---- arcade stabilisation (only while the chassis is roughly upright)
    if (uy > 0.35) {
      if (kmh > 5) {
        // downforce + lateral grip as one impulse
        const latBleed = h.lateralGrip * (1 - 0.88 * this.drift) * (this.damage > 0.6 ? 0.8 : 1);
        const damp = -vL * spec.mass * Math.min(1, dt * latBleed);
        this.imp.x = rx * damp;
        this.imp.z = rz * damp;
        this.imp.y = -spec.mass * 0.03 * kmh * dt;
        this.body.applyImpulse(this.imp, true);

        if (vF > 3) {
          const av = this.body.angvel();
          let dy = 0;
          // can't rotate faster than the tyres can follow (stops spin-outs at speed)
          const yawCap = Math.min(((1 + 0.9 * this.drift) * h.yawGrip * G) / Math.max(vF, 6), 2.4);
          const excess = Math.abs(av.y) - yawCap;
          if (excess > 0) dy -= Math.sign(av.y) * excess * Math.min(1, dt * 18);
          // anti-spin: past the slip ceiling, rotate the body back toward its velocity
          const ceil = (h.maxSlipDeg * Math.PI) / 180;
          const over = Math.abs(this.slipAngle) - ceil;
          if (over > 0) dy -= Math.sign(this.slipAngle) * Math.min(over * 8, 4) * Math.min(1, dt * 15);
          // drift servo: while the handbrake is held, steer the body toward the slip angle the
          // driver is asking for (steer right = tail left of velocity = negative slip)
          if (this.drift > 0.3) {
            const want = -input.steer * ceil * 0.62;
            dy += (want - this.slipAngle) * 4 * this.drift * Math.min(1, dt * 12);
          }
          if (dy !== 0) {
            this.tq.x = 0; this.tq.z = 0; this.tq.y = dy * this.inertiaY;
            this.body.applyTorqueImpulse(this.tq, true);
          }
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
      this.tq.x = fx * rollCorr + rx * pitchCorr;
      this.tq.y = 0;
      this.tq.z = fz * rollCorr + rz * pitchCorr;
      this.body.applyTorqueImpulse(this.tq, true);
    }
  }

  private holdParked(dt: number): void {
    const b = Math.round((this.handling.brakeDecel * this.spec.mass * BRAKE_K * dt * 60) / this.nWheels);
    for (let i = 0; i < this.nWheels; i++) {
      this.controller.setWheelEngineForce(i, 0);
      this.controller.setWheelSteering(i, 0);
      if (b !== this.lastBrake[i]) {
        this.lastBrake[i] = b;
        this.controller.setWheelBrake(i, b);
      }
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
    this.drift = 0;
    this.impactPeak = 0;
  }

  dispose(): void {
    this.phys.world.removeVehicleController(this.controller);
    this.phys.world.removeRigidBody(this.body);
  }
}

export function yawQuat(yaw: number): { x: number; y: number; z: number; w: number } {
  return { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
}
