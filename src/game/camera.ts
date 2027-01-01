import * as THREE from "three";
import type { PhysicsWorld } from "../physics/world";
import type { VehicleEntity } from "../entities/vehicles";

export function cameraViewDirection(yaw: number, pitch: number, out = new THREE.Vector3()): THREE.Vector3 {
  return out.set(
    -Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    -Math.cos(yaw) * Math.cos(pitch),
  );
}

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const wrapPi = (a: number): number => {
  const d = (a + Math.PI) % (Math.PI * 2);
  return (d < 0 ? d + Math.PI * 2 : d) - Math.PI;
};

/**
 * Third-person camera: orbit on foot, chase in vehicles with speed pull-back, drift swing, nitro FOV
 * kick, reverse view and collision shake. All hot paths reuse scratch vectors (no per-frame allocation).
 */
export class CameraRig {
  yaw = 0;
  pitch = -0.18;
  private dist = 4.2;
  private readonly pos = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly desired = new THREE.Vector3();
  private readonly target = new THREE.Vector3();
  private readonly aim = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private readonly fwd = new THREE.Vector3();
  private manualTimer = 0;
  private shake = 0;
  private fov = 62;
  private roll = 0;
  private swing = 0;
  private aheadFwd = 0;
  private aheadSide = 0;
  private boostK = 0;
  private reverseK = 0;
  private rumble = 0;
  private clock = 0;
  private hoodView = false;
  private readonly ray: InstanceType<PhysicsWorld["rapier"]["Ray"]>;
  private readonly rayO = { x: 0, y: 0, z: 0 };
  private readonly rayD = { x: 0, y: 0, z: 0 };
  private first = true;

  constructor(readonly camera: THREE.PerspectiveCamera, private readonly phys: PhysicsWorld) {
    this.ray = new phys.rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
  }

  addShake(a: number): void {
    this.shake = Math.min(1.2, this.shake + a);
  }

  snap(): void {
    this.first = true;
    this.swing = 0;
    this.roll = 0;
    this.aheadFwd = this.aheadSide = 0;
  }

  toggleVehicleView(vehicleYaw: number): boolean {
    this.hoodView = !this.hoodView;
    this.manualTimer = 0;
    if (this.hoodView) {
      this.yaw = vehicleYaw;
      this.pitch = -0.02;
    }
    this.first = true;
    return this.hoodView;
  }

  /** Mouse look; returns nothing. sens in "settings" units. */
  input(dx: number, dy: number, sens: number, invertY: boolean): void {
    if (Math.abs(dx) + Math.abs(dy) > 0.5) this.manualTimer = 1.6;
    this.yaw -= dx * 0.0024 * sens;
    this.pitch -= dy * 0.0022 * sens * (invertY ? -1 : 1);
    this.pitch = THREE.MathUtils.clamp(this.pitch, -1.2, 0.6);
  }

  /** Pull `desired` in front of any static geometry between `target` and it. Mutates `desired`. */
  private collide(target: THREE.Vector3, desired: THREE.Vector3, exclude?: unknown): THREE.Vector3 {
    const dir = this.dir.subVectors(desired, target);
    const len = dir.length();
    if (len < 0.01) return desired;
    dir.divideScalar(len);
    this.rayO.x = target.x; this.rayO.y = target.y; this.rayO.z = target.z;
    this.rayD.x = dir.x; this.rayD.y = dir.y; this.rayD.z = dir.z;
    this.ray.origin = this.rayO;
    this.ray.dir = this.rayD;
    const f = this.phys.rapier.QueryFilterFlags;
    const hit = this.phys.world.castRay(this.ray, len, true, f.EXCLUDE_DYNAMIC | f.EXCLUDE_KINEMATIC, undefined, undefined, exclude as never);
    if (hit) return desired.copy(target).addScaledVector(dir, Math.max(0.4, hit.timeOfImpact - 0.3));
    return desired;
  }

  updateOnFoot(dt: number, p: THREE.Vector3, sprinting: boolean): void {
    this.manualTimer -= dt;
    this.roll += (0 - this.roll) * Math.min(1, dt * 5);
    this.boostK = this.reverseK = this.swing = 0;
    this.rumble = 0;
    const target = this.target.set(p.x, p.y + 1.55, p.z);
    target.x += Math.cos(this.yaw) * 0.45; // over-the-shoulder
    target.z += -Math.sin(this.yaw) * 0.45;
    this.dist += ((sprinting ? 4.8 : 4.0) - this.dist) * Math.min(1, dt * 3);
    const cp = Math.cos(this.pitch);
    const desired = this.desired.set(
      target.x + Math.sin(this.yaw) * cp * this.dist,
      target.y - Math.sin(this.pitch) * this.dist,
      target.z + Math.cos(this.yaw) * cp * this.dist,
    );
    desired.y = Math.max(0.35, desired.y);
    this.collide(target, desired);
    this.apply(dt, desired, target, sprinting ? 66 : 62, 14);
  }

  updateVehicle(dt: number, v: VehicleEntity, lookBack: boolean): void {
    this.manualTimer -= dt;
    this.clock += dt;
    const spec = v.spec;
    const big = spec.halfExtents[2];
    const phys = v.physics;
    const speed = phys ? phys.speedKmh : 0;
    const slipAngle = phys ? phys.slipAngle : 0;
    const reversing = phys ? phys.forwardSpeed > 2 : false; // Rapier: + = backwards
    const k = Math.min(1, dt * 4);
    this.boostK += ((phys?.boosting ? 1 : 0) - this.boostK) * k;
    this.reverseK += ((reversing && !lookBack ? 1 : 0) - this.reverseK) * Math.min(1, dt * 3);
    const topK = Math.min(1, speed / Math.max(60, spec.topSpeed));
    this.rumble = topK > 0.55 ? (topK - 0.55) * 0.05 + this.boostK * 0.03 : this.boostK * 0.03;

    // drift swing: the camera leads toward where the car is actually travelling
    const swingTarget = clamp(-slipAngle * 0.55, -0.55, 0.55);
    this.swing += (swingTarget - this.swing) * Math.min(1, dt * 3.2);
    // body-roll flavoured camera roll from steering at speed and from the drift
    const steer = phys ? phys.steering : 0;
    const rollTarget = clamp(steer * topK * 0.09 + this.swing * 0.12, -0.12, 0.12);
    this.roll += (rollTarget - this.roll) * Math.min(1, dt * 4);

    if (this.hoodView && !lookBack) {
      if (this.manualTimer <= 0) {
        const d = wrapPi(v.yaw + this.swing * 0.6 - this.yaw);
        this.yaw += d * Math.min(1, dt * (3.6 + speed / 32));
        this.pitch += (-0.02 - this.pitch) * Math.min(1, dt * 2.8);
      }
      const forward = v.forward(this.fwd);
      const position = this.desired.copy(v.position).addScaledVector(forward, big * 0.5);
      position.y += spec.halfExtents[1] * 0.75;
      // engine/road vibration scales with speed
      position.y += Math.sin(this.clock * 47) * topK * 0.006 + Math.sin(this.clock * 31) * topK * 0.004;
      // look into the corner
      const lookYaw = this.yaw + steer * 0.55;
      const look = this.aim.copy(position).addScaledVector(cameraViewDirection(lookYaw, this.pitch, this.dir), 24);
      this.apply(dt, position, look, 72 + topK * 12 + this.boostK * 14, 18);
      return;
    }

    const vYaw = v.yaw + (lookBack ? Math.PI : 0);
    if (this.manualTimer <= 0 || lookBack) {
      // drift back behind the vehicle (slower in a slide so the rear swings visibly)
      const d = wrapPi(vYaw + (lookBack ? 0 : this.swing) - this.yaw);
      this.yaw += d * Math.min(1, dt * (lookBack ? 24 : 3.6 + speed / 32));
      this.pitch += (-0.24 + topK * 0.05 + this.reverseK * 0.05 - this.pitch) * Math.min(1, dt * 2.8);
    }
    const p = v.position;
    const target = this.target.set(p.x, p.y + spec.halfExtents[1] + 1.05, p.z);
    // speed pull-back, extra stretch on nitro, a little more room when reversing
    const wantDist = 3.6 + big * 1.35 + topK * 2.1 + this.boostK * 1.1 + this.reverseK * 0.9 + Math.abs(this.swing) * 1.2;
    this.dist += (wantDist - this.dist) * Math.min(1, dt * 2.6);
    const cp = Math.cos(this.pitch);
    const desired = this.desired.set(
      target.x + Math.sin(this.yaw) * cp * this.dist,
      target.y + (-Math.sin(this.pitch) + 0.08) * this.dist,
      target.z + Math.cos(this.yaw) * cp * this.dist,
    );
    desired.y = Math.max(0.5, desired.y);
    this.collide(target, desired, phys?.body.collider(0));
    // look where the car is going: further ahead with speed, and into the bend while turning
    const yawRate = phys ? phys.body.angvel().y : 0;
    const fwd = v.forward(this.fwd);
    const ak = Math.min(1, dt * 2.5);
    const ahead = lookBack ? 0 : Math.min(speed, 120) * 0.045 * (1 - this.reverseK * 2);
    this.aheadFwd += (ahead - this.aheadFwd) * ak;
    this.aheadSide += ((lookBack ? 0 : clamp(-yawRate * 2.2, -3, 3)) - this.aheadSide) * ak;
    const aim = this.aim.copy(target).addScaledVector(fwd, this.aheadFwd);
    aim.x += -fwd.z * this.aheadSide;
    aim.z += fwd.x * this.aheadSide;
    const fov = 62 + Math.min(speed, 140) * 0.12 + this.boostK * 15 + this.reverseK * 4;
    // looser follow on nitro (the car pulls away from the lens), tight when slow
    this.apply(dt, desired, aim, fov, 10 + topK * 3 - this.boostK * 2.5);
  }

  /** Free cinematic camera (menu flyover, cutscenes). */
  cinematic(dt: number, pos: THREE.Vector3, look: THREE.Vector3, fov = 50, rate = 2): void {
    this.roll += (0 - this.roll) * Math.min(1, dt * 5);
    this.rumble = 0;
    this.apply(dt, pos, look, fov, rate);
  }

  private apply(dt: number, desired: THREE.Vector3, target: THREE.Vector3, fov: number, rate: number): void {
    if (this.first) {
      this.pos.copy(desired);
      this.look.copy(target);
      this.first = false;
      this.fov = fov;
    } else {
      this.pos.lerp(desired, Math.min(1, dt * rate));
      this.look.lerp(target, Math.min(1, dt * rate * 1.6));
    }
    this.camera.position.copy(this.pos);
    this.shake = Math.max(0, this.shake - dt * 1.8);
    const s = this.shake * this.shake * 0.25 + this.rumble;
    if (s > 0) {
      this.camera.position.x += (Math.random() - 0.5) * s;
      this.camera.position.y += (Math.random() - 0.5) * s;
      this.camera.position.z += (Math.random() - 0.5) * s;
    }
    this.camera.lookAt(this.look);
    const roll = this.roll + (this.shake > 0 ? (Math.random() - 0.5) * this.shake * this.shake * 0.07 : 0);
    if (roll !== 0) this.camera.rotateZ(roll);
    this.fov += (fov - this.fov) * Math.min(1, dt * 3);
    if (Math.abs(this.camera.fov - this.fov) > 0.05) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }
  }
}
