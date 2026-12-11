import * as THREE from "three";
import type { PhysicsWorld } from "../physics/world";
import type { VehicleEntity } from "../entities/vehicles";

export function cameraViewDirection(yaw: number, pitch: number): THREE.Vector3 {
  return new THREE.Vector3(
    -Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    -Math.cos(yaw) * Math.cos(pitch),
  );
}

/** Third-person camera: orbit on foot, lazy chase in vehicles, with collision, shake and speed FOV. */
export class CameraRig {
  yaw = 0;
  pitch = -0.18;
  private dist = 4.2;
  private readonly pos = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private manualTimer = 0;
  private shake = 0;
  private fov = 62;
  private hoodView = false;
  private readonly ray: InstanceType<PhysicsWorld["rapier"]["Ray"]>;
  private first = true;
  private aheadFwd = 0;
  private aheadSide = 0;

  constructor(readonly camera: THREE.PerspectiveCamera, private readonly phys: PhysicsWorld) {
    this.ray = new phys.rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 });
  }

  addShake(a: number): void {
    this.shake = Math.min(1.2, this.shake + a);
  }

  snap(): void {
    this.first = true;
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

  private collide(target: THREE.Vector3, desired: THREE.Vector3, exclude?: unknown): THREE.Vector3 {
    const dir = desired.clone().sub(target);
    const len = dir.length();
    if (len < 0.01) return desired;
    dir.divideScalar(len);
    this.ray.origin = { x: target.x, y: target.y, z: target.z };
    this.ray.dir = { x: dir.x, y: dir.y, z: dir.z };
    const f = this.phys.rapier.QueryFilterFlags;
    const hit = this.phys.world.castRay(this.ray, len, true, f.EXCLUDE_DYNAMIC | f.EXCLUDE_KINEMATIC, undefined, undefined, exclude as never);
    if (hit) return target.clone().addScaledVector(dir, Math.max(0.4, hit.timeOfImpact - 0.3));
    return desired;
  }

  updateOnFoot(dt: number, p: THREE.Vector3, sprinting: boolean): void {
    this.manualTimer -= dt;
    const target = new THREE.Vector3(p.x, p.y + 1.55, p.z);
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    target.addScaledVector(right, 0.45); // over-the-shoulder
    this.dist += ((sprinting ? 4.8 : 4.0) - this.dist) * Math.min(1, dt * 3);
    const off = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)).multiplyScalar(this.dist);
    let desired = target.clone().add(off);
    desired.y = Math.max(0.35, desired.y);
    desired = this.collide(target, desired);
    this.apply(dt, desired, target, sprinting ? 66 : 62, 14);
  }

  updateVehicle(dt: number, v: VehicleEntity, lookBack: boolean): void {
    this.manualTimer -= dt;
    const spec = v.spec;
    const big = spec.halfExtents[2];
    if (this.hoodView && !lookBack) {
      const speed = v.physics ? Math.abs(v.physics.speedKmh) : 0;
      if (this.manualTimer <= 0) {
        let d = ((v.yaw - this.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
        if (d < -Math.PI) d += Math.PI * 2;
        this.yaw += d * Math.min(1, dt * (3.6 + speed / 32));
        this.pitch += (-0.02 - this.pitch) * Math.min(1, dt * 2.8);
      }
      const forward = v.forward();
      const position = v.position.clone()
        .addScaledVector(forward, big * 0.7);
      position.y += spec.halfExtents[1] * 0.55;
      const look = position.clone().addScaledVector(cameraViewDirection(this.yaw, this.pitch), 24);
      this.apply(dt, position, look, 70 + Math.min(speed, 120) * 0.08, 18);
      return;
    }
    const vYaw = v.yaw + (lookBack ? Math.PI : 0);
    const speed = v.physics ? Math.abs(v.physics.speedKmh) : 0;
    if (this.manualTimer <= 0 || lookBack) {
      // drift back behind the vehicle
      let d = ((vYaw - this.yaw + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (d < -Math.PI) d += Math.PI * 2;
      this.yaw += d * Math.min(1, dt * (lookBack ? 24 : 3.6 + speed / 32));
      this.pitch += (-0.24 - this.pitch) * Math.min(1, dt * 2.8);
    }
    const p = v.position;
    const target = new THREE.Vector3(p.x, p.y + spec.halfExtents[1] + 1.05, p.z);
    this.dist = 3.6 + big * 1.35 + Math.min(speed, 120) * 0.014;
    const off = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), -Math.sin(this.pitch) + 0.08, Math.cos(this.yaw) * Math.cos(this.pitch)).multiplyScalar(this.dist);
    let desired = target.clone().add(off);
    desired.y = Math.max(0.5, desired.y);
    desired = this.collide(target, desired, v.physics?.body.collider(0));
    // look where the car is going: further ahead with speed, and into the bend while turning
    const yawRate = v.physics ? v.physics.body.angvel().y : 0;
    const fwd = v.forward();
    const k = Math.min(1, dt * 2.5);
    this.aheadFwd += (Math.min(speed, 120) * 0.045 - this.aheadFwd) * k;
    this.aheadSide += (THREE.MathUtils.clamp(-yawRate * 2.2, -3, 3) - this.aheadSide) * k;
    const aim = target.clone().addScaledVector(fwd, this.aheadFwd);
    aim.x += -fwd.z * this.aheadSide;
    aim.z += fwd.x * this.aheadSide;
    this.apply(dt, desired, aim, 62 + Math.min(speed, 140) * 0.12, 10);
  }

  /** Free cinematic camera (menu flyover, cutscenes). */
  cinematic(dt: number, pos: THREE.Vector3, look: THREE.Vector3, fov = 50, rate = 2): void {
    this.apply(dt, pos, look, fov, rate);
  }

  private apply(dt: number, desired: THREE.Vector3, target: THREE.Vector3, fov: number, rate: number): void {
    if (this.first) {
      this.pos.copy(desired);
      this.look.copy(target);
      this.first = false;
    } else {
      this.pos.lerp(desired, Math.min(1, dt * rate));
      this.look.lerp(target, Math.min(1, dt * rate * 1.6));
    }
    this.camera.position.copy(this.pos);
    this.shake = Math.max(0, this.shake - dt * 1.8);
    if (this.shake > 0) {
      const s = this.shake * this.shake * 0.25;
      this.camera.position.add(new THREE.Vector3((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, (Math.random() - 0.5) * s));
    }
    this.camera.lookAt(this.look);
    this.fov += (fov - this.fov) * Math.min(1, dt * 3);
    if (Math.abs(this.camera.fov - this.fov) > 0.05) {
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }
  }
}
