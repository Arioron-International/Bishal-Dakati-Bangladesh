import * as THREE from "three";
import { checkPattern, printPattern } from "../world/textures";
import { LodProbe, RigBody, rigKindFor, rigTemplate, type RigKind } from "./rig";

export type Bottom = "pants" | "lungi" | "salwar" | "saree" | "burqa" | "panjabi";

export interface Look {
  skin: number;
  hair: number;
  top: number | THREE.Texture;
  bottom: Bottom;
  bottomColor: number | THREE.Texture;
  female?: boolean;
  height?: number;
  extras?: ("gamchha" | "cap" | "orna" | "braid" | "backpack" | "sunglasses" | "beard" | "policeCap" | "watch" | "bun" | "nosepin")[];
  extraColor?: number;
}

export type Pose = "walk" | "sit" | "pedal" | "ride" | "wave" | "knocked" | "hands-up";

const POSES: readonly Pose[] = ["walk", "sit", "pedal", "ride", "wave", "knocked", "hands-up"];

/** Distances (metres from the camera) where animation gets cheaper: full rate, every 2nd, 4th, 6th frame. */
const LOD_NEAR = 24, LOD_MID = 48, LOD_FAR = 90;
const LOD_PERIOD = [1, 2, 4, 6] as const;
/** Shadows switch off past SHADOW_OFF metres and back on inside SHADOW_ON (hysteresis stops flicker). */
const SHADOW_OFF = 44, SHADOW_ON = 36;
const PUNCH_TIME = 0.44;
/** Astride a bike: how far the torso leans to the bars and each thigh opens round the tank, radians. */
const PEDAL_LEAN = 0.28;
const RIDE_LEAN = 0.3, RIDE_SPLAY = 0.18;
/** Length of a leg from hip to floor, in body-height units. */
const LEG = 0.78;

/**
 * Walk-cycle swing and cadence for a speed. The cadence is chosen so a planted foot moves backward under the hip
 * at the speed the body moves forward (amp * omega * leg length = speed), which is what stops feet from skating.
 */
export function stride(speed: number, height = 1): { amp: number; omega: number } {
  const s = Math.min(speed, 7);
  const amp = Math.min(1, s / 1.2) * (0.42 + 0.5 * THREE.MathUtils.smoothstep(s, 1.5, 6));
  return { amp, omega: s < 0.15 ? 0 : Math.max(3, Math.min(16, s / (Math.max(amp, 0.05) * LEG * height))) };
}

/** Limb angles about x: negative swings forward, in front of the body (the rig and the fallback body both flip them). */
interface Joints { legL: number; legR: number; armLx: number; armRx: number; armLz: number; armRz: number; hipsY: number }
const joints = (): Joints => ({ legL: 0, legR: 0, armLx: 0, armRx: 0, armLz: 0, armRz: 0, hipsY: 0.95 });

const matCache = new Map<string, THREE.MeshStandardMaterial>();
function mat(c: number | THREE.Texture, rough = 0.85): THREE.MeshStandardMaterial {
  const key = typeof c === "number" ? `c${c}` : `t${c.uuid}`;
  let m = matCache.get(key);
  if (!m) {
    m = typeof c === "number" ? new THREE.MeshStandardMaterial({ color: c, roughness: rough }) : new THREE.MeshStandardMaterial({ map: c, roughness: rough });
    matCache.set(key, m);
  }
  return m;
}

const G = {
  limb: new THREE.CapsuleGeometry(1, 1, 4, 8),
  sphere: new THREE.SphereGeometry(1, 14, 10),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14, 1, true),
  cylClosed: new THREE.CylinderGeometry(1, 1, 1, 14),
  cone: new THREE.CylinderGeometry(0.55, 1, 1, 16, 1),
};

function part(geo: THREE.BufferGeometry, m: THREE.Material, sx: number, sy: number, sz: number, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m);
  mesh.scale.set(sx, sy, sz);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
}

function tintFor(look: Look, kind: RigKind): number | null {
  if (look.bottom === "burqa") return 0x5a5a5a;
  if (kind === "police_npc" || typeof look.top !== "number") return null;
  // let the clothing colour nudge the model's baked texture so a crowd isn't a row of clones
  return new THREE.Color(0xffffff).lerp(new THREE.Color(look.top), 0.28).getHex();
}

/** Human with simple joint animation: a skinned 3D model when its GLB is loaded, otherwise a procedural low-poly body. Faces -z. */
export class Character {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();
  /** Shins hang from the knees; straight (0) except where a pose bends them. */
  private readonly kneeL = new THREE.Group();
  private readonly kneeR = new THREE.Group();
  private readonly armL = new THREE.Group();
  private readonly armR = new THREE.Group();
  private readonly head = new THREE.Group();
  private phase = Math.random() * 10;
  private pedalPhase = 0;
  private wavePhase = 0;
  private time = 0;
  private readonly seed = Math.random() * 10;
  private readonly rig: RigBody | null = null;
  private readonly probe: LodProbe;
  // animation state: eased values, so every transition is a blend rather than a snap
  private readonly w: Record<Pose, number> = { walk: 1, sit: 0, pedal: 0, ride: 0, wave: 0, knocked: 0, "hands-up": 0 };
  private readonly joints = joints();
  private readonly tmp = joints();
  private spd = -1; // smoothed speed (-1: not seeded yet)
  private lastSpd = 0;
  private accel = 0;
  private lastYaw = 0;
  private yawRate = 0;
  private lean = 0;
  private roll = 0;
  private shift = 0;
  private headYaw = 0;
  private headPitch = 0;
  private fall = 0;
  private fallVel = 0;
  private wasKnocked = false;
  private flopT = 9;
  private punchT = 0;
  private punching = false;
  private flinchT = 9;
  private flinchAmp = 0;
  private hasLook = false;
  private readonly lookTarget = new THREE.Vector3();
  private dtAcc = 0;
  private skipN = Math.floor(Math.random() * 6);
  private fresh = true;
  /** Seated but not driving: hands in the lap rather than on a wheel. */
  passenger = false;
  pose: Pose = "walk";
  speed = 0;

  constructor(readonly look: Look) {
    const h = look.height ?? 1.0;
    const skin = mat(look.skin, 0.7);
    const top = mat(look.top);
    const bottom = mat(look.bottomColor);
    const hair = mat(look.hair, 0.6);

    this.root.add(this.body);
    this.body.scale.setScalar(h);
    this.hips.position.y = 0.95;
    this.body.add(this.hips);

    const tpl = rigTemplate(rigKindFor(look));
    if (tpl) {
      this.rig = new RigBody(tpl, tintFor(look, tpl.kind));
      this.probe = this.rig.probe;
      this.body.add(this.rig.root);
      return;
    }
    this.probe = new LodProbe();

    for (const [leg, knee, side] of [[this.legL, this.kneeL, -1], [this.legR, this.kneeR, 1]] as const) {
      leg.position.set(side * 0.1, 0, 0);
      const legMat = look.bottom === "pants" || look.bottom === "salwar" ? bottom : skin;
      leg.add(part(G.limb, legMat, 0.075, 0.17, 0.075, 0, -0.24, 0)); // thigh
      knee.position.y = -0.47;
      knee.add(part(G.limb, legMat, 0.07, 0.17, 0.07, 0, -0.24, 0)); // shin
      knee.add(part(G.box, mat(0x2a2420), 0.1, 0.06, 0.24, 0, -0.45, -0.05));
      leg.add(knee);
      this.hips.add(leg);
    }

    const torso = part(G.limb, top, 0.17, 0.2, 0.11, 0, 0.32, 0);
    this.probe.attach(torso);
    this.hips.add(torso);
    if (look.female) this.hips.add(part(G.sphere, top, 0.15, 0.1, 0.1, 0, 0.38, -0.05));

    switch (look.bottom) {
      case "lungi":
        this.hips.add(part(G.cyl, bottom, 0.19, 0.78, 0.17, 0, -0.39, 0));
        this.hips.add(part(G.box, bottom, 0.36, 0.06, 0.24, 0, -0.02, 0));
        break;
      case "saree": {
        this.hips.add(part(G.cone, bottom, 0.25, 0.9, 0.22, 0, -0.45, 0));
        const drape = part(G.box, bottom, 0.12, 0.7, 0.24, -0.05, 0.3, 0);
        drape.rotation.z = 0.6;
        this.hips.add(drape);
        break;
      }
      case "salwar":
        this.hips.add(part(G.cone, top, 0.2, 0.55, 0.15, 0, -0.22, 0));
        break;
      case "panjabi":
        this.hips.add(part(G.cone, top, 0.2, 0.6, 0.15, 0, -0.25, 0));
        this.hips.add(part(G.cyl, bottom, 0.17, 0.4, 0.14, 0, -0.65, 0));
        break;
      case "burqa":
        this.hips.add(part(G.cone, bottom, 0.26, 1.0, 0.22, 0, -0.45, 0));
        this.hips.add(part(G.limb, bottom, 0.18, 0.22, 0.12, 0, 0.32, 0));
        break;
      default:
        break;
    }

    for (const [arm, side] of [[this.armL, -1], [this.armR, 1]] as const) {
      arm.position.set(side * 0.22, 0.55, 0);
      const sleeve = look.bottom === "burqa" ? bottom : top;
      arm.add(part(G.limb, sleeve, 0.058, 0.17, 0.058, 0, -0.17, 0));
      arm.add(part(G.limb, skin, 0.05, 0.13, 0.05, 0, -0.42, 0));
      arm.add(part(G.sphere, skin, 0.05, 0.05, 0.05, 0, -0.58, 0));
      this.hips.add(arm);
    }

    this.head.position.y = 0.7;
    this.hips.add(this.head);
    this.head.add(part(G.limb, skin, 0.05, 0.05, 0.05, 0, 0.02, 0));
    this.head.add(part(G.sphere, skin, 0.1, 0.12, 0.11, 0, 0.17, 0));
    this.head.add(part(G.sphere, skin, 0.025, 0.035, 0.03, 0, 0.16, -0.11));
    for (const s of [-1, 1]) this.head.add(part(G.sphere, mat(0x111111), 0.014, 0.014, 0.01, s * 0.04, 0.2, -0.1));
    if (look.bottom === "burqa") {
      this.head.add(part(G.sphere, bottom, 0.125, 0.14, 0.125, 0, 0.18, 0.01));
    } else {
      this.head.add(part(G.sphere, hair, 0.108, 0.07, 0.115, 0, 0.25, 0.01));
      if (look.female) this.head.add(part(G.sphere, hair, 0.11, 0.13, 0.08, 0, 0.18, 0.05));
    }

    const ex = new Set(look.extras ?? []);
    const extraMat = mat(look.extraColor ?? 0xb71c1c);
    if (ex.has("beard")) this.head.add(part(G.sphere, hair, 0.085, 0.06, 0.07, 0, 0.1, -0.04));
    if (ex.has("sunglasses")) this.head.add(part(G.box, mat(0x050505, 0.2), 0.17, 0.035, 0.02, 0, 0.2, -0.11));
    if (ex.has("cap")) this.head.add(part(G.sphere, extraMat, 0.115, 0.06, 0.12, 0, 0.27, 0));
    if (ex.has("policeCap")) {
      this.head.add(part(G.cylClosed, mat(0x1a237e), 0.12, 0.07, 0.12, 0, 0.3, 0));
      this.head.add(part(G.box, mat(0x111111), 0.16, 0.01, 0.1, 0, 0.27, -0.1));
    }
    if (ex.has("gamchha")) this.head.add(part(G.cylClosed, mat(gamchhaTex()), 0.12, 0.05, 0.12, 0, 0.27, 0));
    if (ex.has("braid")) {
      for (let i = 0; i < 5; i++) this.head.add(part(G.sphere, hair, 0.035, 0.045, 0.035, 0, 0.12 - i * 0.075, 0.12 + i * 0.01));
    }
    if (ex.has("bun")) this.head.add(part(G.sphere, hair, 0.06, 0.06, 0.06, 0, 0.22, 0.12));
    if (ex.has("nosepin")) this.head.add(part(G.sphere, mat(0xffd54f, 0.2), 0.008, 0.008, 0.008, 0.02, 0.15, -0.125));
    if (ex.has("orna")) {
      const orna = part(G.box, extraMat, 0.06, 0.62, 0.24, 0, 0.32, 0);
      orna.rotation.z = -0.75;
      this.hips.add(orna);
    }
    if (ex.has("backpack")) this.hips.add(part(G.box, extraMat, 0.28, 0.32, 0.12, 0, 0.35, 0.16));
    if (ex.has("watch")) this.armL.add(part(G.box, mat(0x111111, 0.3), 0.055, 0.03, 0.055, 0, -0.5, 0));
  }

  /** Throw a right-hand punch: cock back, snap out with the torso behind it, hold a beat, recover. */
  punch(): void {
    this.punchT = 0;
    this.punching = true;
  }

  /** Flinch from a hit (0..1 strength). A knocked-down pose triggers one of its own. */
  hit(strength = 1): void {
    this.flinchT = 0;
    this.flinchAmp = Math.max(0, Math.min(1.5, strength));
  }

  /** Make the head (and a little of the torso) follow a world-space point, within what a neck can do. */
  setLookTarget(x: number, y: number, z: number): void {
    this.lookTarget.set(x, y, z);
    this.hasLook = true;
  }

  clearLookTarget(): void {
    this.hasLook = false;
  }

  update(dt: number): void {
    dt = Math.min(Math.max(dt, 0), 0.1);
    const probe = this.probe;
    if (!probe.seen(performance.now())) {
      this.fastForward(dt);
      return;
    }
    let tier = 0;
    if (probe.rendered) {
      const d = probe.distSq;
      tier = d < LOD_NEAR * LOD_NEAR ? 0 : d < LOD_MID * LOD_MID ? 1 : d < LOD_FAR * LOD_FAR ? 2 : 3;
      if (this.rig) {
        // shadow draws are the other half of a far pedestrian's cost, and nobody can read them at that range
        const cast = d < (this.rig.mesh.castShadow ? SHADOW_OFF : SHADOW_ON) ** 2;
        if (cast !== this.rig.mesh.castShadow) this.rig.mesh.castShadow = cast;
      }
    }
    const period = LOD_PERIOD[tier];
    this.dtAcc += dt;
    if (period > 1 && ++this.skipN < period) return; // the pose holds; the next real step catches up
    this.skipN = 0;
    dt = this.dtAcc;
    this.dtAcc = 0;
    this.step(dt, tier === 0 ? 2 : 1);
  }

  /** Nobody can see this character: keep its clocks and state honest, skip every joint and bone. */
  private fastForward(dt: number): void {
    this.time += dt;
    this.spd = this.speed;
    this.lastSpd = this.spd;
    this.lastYaw = this.root.rotation.y;
    this.accel = 0;
    this.yawRate = 0;
    if (this.punching && (this.punchT += dt) > PUNCH_TIME) this.punching = false;
    this.flinchT += dt;
    this.flopT += dt;
    const { amp, omega } = stride(this.spd, this.look.height ?? 1);
    if (this.pose === "walk" && amp > 0) this.phase += dt * omega;
    for (const p of POSES) this.w[p] = p === this.pose ? 1 : 0;
    this.fall = this.pose === "knocked" ? 1 : 0;
    this.fallVel = 0;
    this.wasKnocked = this.pose === "knocked";
  }

  private step(dt: number, detail: number): void {
    this.time += dt;
    const root = this.root;
    const live = dt > 1e-5;

    // smoothed speed, so a pedestrian whose speed jumps still ramps its stride; acceleration drives the lean
    if (this.spd < 0) this.spd = this.lastSpd = this.speed;
    this.spd += (this.speed - this.spd) * (1 - Math.exp(-dt * 14));
    if (live) this.accel += ((this.spd - this.lastSpd) / dt - this.accel) * (1 - Math.exp(-dt * 10));
    this.lastSpd = this.spd;
    const s = Math.min(this.spd, 7);

    // yaw rate (from whoever turns the root) drives leaning into turns and stepping on the spot
    const yaw = root.rotation.y;
    if (live) {
      let d = yaw - this.lastYaw;
      d = ((d + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
      this.yawRate += (Math.max(-8, Math.min(8, d / dt)) - this.yawRate) * (1 - Math.exp(-dt * 12));
    }
    this.lastYaw = yaw;

    // pose crossfade: each pose has a weight that eases toward 1 (active) or 0, joints are the weighted mix
    const knockedNow = this.pose === "knocked";
    if (knockedNow && !this.wasKnocked && !this.fresh) {
      this.fallVel = 3.2;
      this.flopT = 0;
      this.hit(1.2);
    }
    this.wasKnocked = knockedNow;
    let wsum = 0;
    for (const p of POSES) {
      const goal = p === this.pose ? 1 : 0;
      const rate = goal === 1 && p === "knocked" ? 24 : goal === 1 ? 9 : 7;
      let w = this.w[p] + (goal - this.w[p]) * (1 - Math.exp(-dt * rate));
      if (Math.abs(goal - w) < 0.003) w = goal;
      this.w[p] = w;
      wsum += w;
    }
    if (this.fresh) {
      // first frame: start in the pose we were given rather than easing in from standing
      this.fresh = false;
      for (const p of POSES) this.w[p] = p === this.pose ? 1 : 0;
      wsum = 1;
      if (knockedNow) this.fall = 1;
    }
    if (wsum < 1e-3) { this.w[this.pose] = 1; wsum = 1; }

    // locomotion: cadence is tied to speed so a planted foot travels back as fast as the body moves forward
    const { amp, omega } = stride(s, this.look.height ?? 1);
    const ease = Math.min(1, s / 1.2);
    const turnStep = (1 - ease) * Math.min(1, Math.max(0, (Math.abs(this.yawRate) - 0.5) / 1.5));
    if (this.w.walk > 0.01) {
      if (omega > 0) this.phase += dt * omega;
      else if (turnStep > 0) this.phase += dt * (4 + Math.abs(this.yawRate) * 1.5) * turnStep;
    }
    if (this.w.pedal > 0.01) this.pedalPhase += dt * (2 + this.spd * 1.2);
    if (this.w.wave > 0.01) this.wavePhase += dt * 5;

    const J = this.joints, T = this.tmp;
    J.legL = J.legR = J.armLx = J.armRx = J.armLz = J.armRz = J.hipsY = 0;
    for (const p of POSES) {
      const w = this.w[p];
      if (w < 0.003) continue;
      this.evalPose(p, T, s, amp, turnStep);
      const k = w / wsum;
      J.legL += T.legL * k; J.legR += T.legR * k;
      J.armLx += T.armLx * k; J.armRx += T.armRx * k;
      J.armLz += T.armLz * k; J.armRz += T.armRz * k;
      J.hipsY += T.hipsY * k;
    }

    // ragdoll-lite fall: a bouncy spring toward lying down; a slower critically damped one to get back up
    const down = this.pose === "knocked";
    const kS = down ? 170 : 38, cS = down ? 15 : 12.3;
    const sub = Math.max(1, Math.ceil(dt / (1 / 90)));
    const h = dt / sub;
    for (let i = 0; i < sub; i++) {
      this.fallVel += ((down ? 1 : 0) - this.fall) * kS * h - this.fallVel * cS * h;
      this.fall += this.fallVel * h;
      if (down && this.fall > 1) {
        this.fall = 1;
        this.fallVel = this.fallVel > 0.5 ? -this.fallVel * 0.32 : 0; // hits the ground and bounces a little
      } else if (this.fall < 0) {
        this.fall = 0;
        this.fallVel = 0;
      }
    }
    this.flopT += dt;
    const flop = down ? Math.sin(this.flopT * 17) * Math.exp(-this.flopT * 3.4) * 0.45 : 0;
    J.armLz += flop; J.armRz -= flop * 0.8; J.legL += flop * 0.5; J.legR -= flop * 0.35;

    // standing-body extras fade out as the body goes down or sits
    const upright = (1 - this.fall) * this.w.walk;
    const riding = this.w.ride / wsum;
    const idle = (1 - ease) * (1 - Math.min(1, turnStep * 3));
    const run = Math.min(1, Math.max(0, (this.spd - 2.5) / 3.5));
    const k1 = (rate: number): number => 1 - Math.exp(-dt * rate);

    const leanGoal = upright * (0.02 + run * 0.2 + Math.max(-0.14, Math.min(0.16, this.accel * 0.016))) + riding * RIDE_LEAN + this.w.pedal / wsum * PEDAL_LEAN;
    this.lean += (leanGoal - this.lean) * k1(9);
    const rollGoal = upright * Math.max(-0.22, Math.min(0.22, this.yawRate * this.spd * 0.011));
    this.roll += (rollGoal - this.roll) * k1(10);
    const shiftGoal = upright * idle * Math.tanh(2 * Math.sin(this.time * 0.5 + this.seed));
    this.shift += (shiftGoal - this.shift) * k1(3);
    const breath = 0.5 + 0.5 * Math.sin(this.time * 1.9 + this.seed * 1.7);

    // head: follow the look target if there is one, otherwise glance around while standing about
    let yawGoal = 0, pitchGoal = 0;
    if (this.hasLook) {
      const dx = this.lookTarget.x - root.position.x, dz = this.lookTarget.z - root.position.z;
      const flat = Math.hypot(dx, dz);
      if (flat > 0.4) {
        let rel = Math.atan2(-dx, -dz) - yaw;
        rel = ((rel + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        const reach = 1 - THREE.MathUtils.smoothstep(Math.abs(rel), 1.5, 2.5); // behind the shoulder: give up and face front
        yawGoal = Math.max(-1.1, Math.min(1.1, rel)) * reach;
        const headY = 1.55 * (this.look.height ?? 1);
        pitchGoal = Math.max(-0.35, Math.min(0.45, Math.atan2(this.lookTarget.y - (root.position.y + headY), flat))) * reach;
      }
    } else {
      const glance = 0.1 + 0.5 * idle;
      yawGoal = (Math.sin(this.time * 0.37 + this.seed) * 0.5 + Math.sin(this.time * 0.93 + this.seed * 2.3) * 0.25) * glance;
      pitchGoal = Math.sin(this.time * 0.51 + this.seed * 1.3) * 0.06 * glance;
    }
    const fresh = 1 - this.fall;
    this.headYaw += (yawGoal * fresh - this.headYaw) * k1(7);
    this.headPitch += (pitchGoal * fresh - this.headPitch) * k1(7);

    // punch envelope
    let punch = 0, ext = 0;
    if (this.punching) {
      this.punchT += dt;
      if (this.punchT >= PUNCH_TIME) this.punching = false;
      else {
        const t = this.punchT;
        ext = t < 0.06 ? -0.35 * smooth(t / 0.06)
          : t < 0.12 ? THREE.MathUtils.lerp(-0.35, 1, 1 - (1 - (t - 0.06) / 0.06) ** 2)
            : t < 0.18 ? 1 : 1 - smooth((t - 0.18) / 0.26);
        punch = t < 0.05 ? t / 0.05 : t < 0.3 ? 1 : 1 - smooth((t - 0.3) / (PUNCH_TIME - 0.3));
        J.armRx = THREE.MathUtils.lerp(J.armRx, -1.6 * ext, punch);
      }
    }

    // hit flinch: snaps in, decays
    this.flinchT += dt;
    const ft = this.flinchT;
    const flinch = (ft < 0.06 ? ft / 0.06 : Math.exp(-(ft - 0.06) * 6)) * this.flinchAmp * (ft < 1 ? 1 : 0);

    const walkTwist = -J.legL * 0.22 * (this.rig?.skirt ? 0.35 : 1) * this.w.walk;
    const twist = walkTwist + punch * ext * 0.5;

    if (this.rig) {
      this.rig.apply(
        {
          legL: J.legL, legR: J.legR, armLx: J.armLx, armRx: J.armRx, armLz: J.armLz, armRz: J.armRz,
          hipsDy: J.hipsY - 0.95 + breath * 0.004 * idle, speed: this.spd, pose: this.pose,
          seat: this.w.sit + this.w.pedal + this.w.ride, splay: riding * RIDE_SPLAY, lean: this.lean, roll: this.roll, twist, shift: this.shift,
          breath: breath * (1 - this.fall), headYaw: this.headYaw, headPitch: this.headPitch,
          punch, punchExt: ext, flinch,
        },
        dt,
        detail,
      );
    } else {
      const splay = riding * RIDE_SPLAY;
      this.legL.rotation.set(-J.legL, 0, -splay); this.legR.rotation.set(-J.legR, 0, splay);
      // knees fold when seated: shins hang back down toward the floor or the pegs
      const seat = this.w.sit + this.w.pedal + this.w.ride;
      this.kneeL.rotation.x = Math.min(0, J.legL) * seat; this.kneeR.rotation.x = Math.min(0, J.legR) * seat;
      this.armL.rotation.set(-J.armLx, 0, J.armLz);
      this.armR.rotation.set(-J.armRx, 0, J.armRz);
      this.hips.position.y = J.hipsY + breath * 0.004 * idle;
      this.hips.rotation.set(0, punch * ext * 0.45, 0);
      this.head.rotation.set(this.headPitch + flinch * 0.3, this.headYaw, 0);
    }
    // the whole body topples about the feet, leans into speed and turns, and gets shoved back by a hit
    this.body.rotation.set(-Math.PI / 2 * this.fall - this.lean * 0.5 * (1 - this.fall) + flinch * 0.12, 0, this.roll * 0.5);
    this.body.position.set(0, 0.15 * this.fall, flinch * 0.05);
  }

  /** One pose's joint targets at the current phase. The crossfade in step() mixes these. */
  private evalPose(p: Pose, j: Joints, s: number, amp: number, turnStep: number): void {
    j.legL = j.legR = j.armLx = j.armRx = j.armLz = j.armRz = 0;
    j.hipsY = 0.95;
    switch (p) {
      case "sit":
        j.legL = j.legR = -1.45;
        j.hipsY = 0.55;
        j.armLx = j.armRx = this.passenger ? -0.12 : -1.0;
        break;
      case "pedal":
        j.hipsY = 0.75;
        j.legL = -1.0 + Math.sin(this.pedalPhase) * 0.45;
        j.legR = -1.0 - Math.sin(this.pedalPhase) * 0.45;
        j.armLx = j.armRx = -0.55; // down to the handlebar, leaning over it
        break;
      case "ride":
        // astride a motorbike: thighs forward along the tank, hands out to the handlebar
        j.hipsY = 0.62;
        j.legL = j.legR = -1.4;
        j.armLx = j.armRx = -1.05;
        j.armLz = -0.12;
        j.armRz = 0.12;
        break;
      case "wave":
        j.armRz = 2.6 + Math.sin(this.wavePhase) * 0.4;
        j.armLx = Math.sin(this.wavePhase * 0.5) * 0.2;
        break;
      case "hands-up":
        j.armLz = -2.8;
        j.armRz = 2.8;
        break;
      case "knocked":
        j.armLz = -1.2;
        j.armRz = 0.8;
        j.legL = 0.3;
        break;
      default: {
        const a = Math.max(amp, turnStep * 0.3);
        const sn = Math.sin(this.phase);
        j.legL = sn * a;
        j.legR = -sn * a;
        j.armLx = -sn * amp * 0.8;
        j.armRx = sn * amp * 0.8;
        if (s >= 0.1) j.hipsY = 0.95 + Math.abs(Math.cos(this.phase)) * 0.03 * Math.min(1, s);
      }
    }
  }
}

const smooth = (x: number): number => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};


let gamchha: THREE.Texture | null = null;
function gamchhaTex(): THREE.Texture {
  return (gamchha ??= checkPattern("#c62828", "#ffffff", "#1565c0", 12));
}

const SKINS = [0x8d5a3b, 0x7a4b30, 0x9a6343, 0x6b4128, 0xa87553, 0x5c3a24];
const pick = <T,>(a: T[], r: () => number): T => a[Math.floor(r() * a.length)];

let mushfiqTop: THREE.Texture | null = null;
let meherinTop: THREE.Texture | null = null;

/** Mushfiq: early 30s, Old Dhaka. Faded check shirt, dark trousers, stubble, cheap watch. */
export function mushfiqLook(): Look {
  return {
    skin: 0x8a5838, hair: 0x141210,
    top: (mushfiqTop ??= checkPattern("#5b6f8f", "#a23b3b", "#e6e0d0", 18)),
    bottom: "pants", bottomColor: 0x2b2d33, height: 1.04, extras: ["beard", "watch"],
  };
}

/** Meherin: late 20s, Mirpur. Printed salwar kameez, orna worn crossbody, braid, nose pin. */
export function meherinLook(): Look {
  return {
    skin: 0x9a6343, hair: 0x0f0c0a,
    top: (meherinTop ??= printPattern("#ad1457", "#ffd54f", 5)),
    bottom: "salwar", bottomColor: 0xf3e5c8, female: true, height: 0.98,
    extras: ["orna", "braid", "nosepin"], extraColor: 0xffb300,
  };
}

/** Rafiq: Bishal bhai's nervous courier. Sweaty panjabi, backpack, glasses. */
export function rafiqLook(): Look {
  return {
    skin: 0x9c6a48, hair: 0x15110e,
    top: 0x8fa3b0, bottom: "pants", bottomColor: 0x3a3f4a, height: 0.97,
    extras: ["sunglasses", "backpack"], extraColor: 0x2e4057,
  };
}

let lungiTex: THREE.Texture[] | null = null;
function lungis(): THREE.Texture[] {
  return (lungiTex ??= [
    checkPattern("#1e3a6b", "#2e7d32", "#ffffff", 14),
    checkPattern("#4a148c", "#1565c0", "#ffeb3b", 16),
    checkPattern("#1b5e20", "#212121", "#e0e0e0", 12),
    checkPattern("#6d4c41", "#283593", "#fafafa", 18),
  ]);
}
let prints: THREE.Texture[] | null = null;
function printsTex(): THREE.Texture[] {
  return (prints ??= [
    printPattern("#7b1fa2", "#ffffff", 11), printPattern("#0277bd", "#ffeb3b", 12),
    printPattern("#e65100", "#ffffff", 13), printPattern("#2e7d32", "#ffeb3b", 14),
    printPattern("#c2185b", "#ffeb3b", 15), printPattern("#3949ab", "#ffffff", 16),
  ]);
}
let shirts: THREE.Texture[] | null = null;
function shirtsTex(): THREE.Texture[] {
  return (shirts ??= [
    checkPattern("#37474f", "#ffffff", "#212121", 14), checkPattern("#5d4037", "#ffffff", "#212121", 14),
    checkPattern("#1565c0", "#ffffff", "#212121", 14), checkPattern("#ad1457", "#ffffff", "#212121", 14),
  ]);
}

export type NpcRole = "civilian" | "rickshawalla" | "police" | "trafficPolice" | "mastan" | "driver" | "busHelper";

export function randomLook(role: NpcRole, r: () => number = Math.random): Look {
  const skin = pick(SKINS, r);
  const hair = r() < 0.15 ? 0x6b6b6b : 0x15110e;
  switch (role) {
    case "rickshawalla":
      return { skin, hair, top: pick([0xe0e0e0, 0x8d6e63, 0x90a4ae, 0xffffff], r), bottom: "lungi", bottomColor: pick(lungis(), r), extras: r() < 0.6 ? ["gamchha"] : ["beard"] };
    case "police":
      return { skin, hair, top: 0x26324a, bottom: "pants", bottomColor: 0x1d2536, extras: ["policeCap"], height: 1.03 };
    case "trafficPolice":
      return { skin, hair, top: 0xf5f5f5, bottom: "pants", bottomColor: 0x1a237e, extras: ["policeCap"] };
    case "mastan":
      return { skin, hair, top: pick([0x111111, 0x8b0000, 0x1a1a40], r), bottom: "pants", bottomColor: 0x1a1a1a, extras: ["sunglasses", "beard"], height: 1.05 };
    case "busHelper":
      return { skin, hair, top: pick([0x4e342e, 0x37474f, 0x5d4037], r), bottom: r() < 0.5 ? "lungi" : "pants", bottomColor: r() < 0.5 ? pick(lungis(), r) : 0x333333, height: 0.95 };
    default: {
      if (r() < 0.4) {
        const kind = r();
        if (kind < 0.35) return { skin, hair, top: pick([0xc2185b, 0x00897b, 0xf57c00, 0x5e35b1], r), bottom: "saree", bottomColor: pick(printsTex(), r), female: true, extras: ["bun"] };
        if (kind < 0.55) return { skin, hair, top: 0x111111, bottom: "burqa", bottomColor: 0x121212, female: true };
        return { skin, hair, top: pick(printsTex(), r), bottom: "salwar", bottomColor: pick([0xffffff, 0xf3e5c8, 0x212121], r), female: true, extras: ["orna", r() < 0.5 ? "braid" : "bun"], extraColor: pick([0xffb300, 0xe91e63, 0x00bcd4, 0xffffff], r) };
      }
      const kind = r();
      if (kind < 0.25) return { skin, hair, top: pick([0xffffff, 0xe0e0e0, 0x90caf9], r), bottom: "panjabi", bottomColor: 0xf5f5f5, extras: r() < 0.5 ? ["beard", "cap"] : ["beard"], extraColor: 0xffffff };
      if (kind < 0.45) return { skin, hair, top: pick([0xe0e0e0, 0x8d6e63, 0x546e7a], r), bottom: "lungi", bottomColor: pick(lungis(), r), extras: r() < 0.3 ? ["gamchha"] : [] };
      return {
        skin, hair,
        top: r() < 0.4 ? pick(shirtsTex(), r) : pick([0xffffff, 0x64b5f6, 0xe57373, 0x81c784, 0xfff176, 0x9575cd], r),
        bottom: "pants",
        bottomColor: pick([0x263238, 0x3e2723, 0x37474f, 0x1a237e, 0x5d4037], r),
        extras: r() < 0.25 ? ["backpack"] : r() < 0.3 ? ["sunglasses"] : [],
        extraColor: pick([0x1565c0, 0xc62828, 0x2e7d32], r),
      };
    }
  }
}
