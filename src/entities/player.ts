import * as THREE from "three";
import type RAPIER from "@dimforge/rapier3d-compat";
import type { PhysicsWorld } from "../physics/world";
import type { Input } from "../core/input";
import { Character, meherinLook, mushfiqLook } from "./character";
import type { VehicleEntity } from "./vehicles";

export type Who = "mushfiq" | "meherin";

const HALF = 0.55;
const RADIUS = 0.3;
const CENTER = HALF + RADIUS + 0.02;

export class Player {
  readonly chars: Record<Who, Character>;
  who: Who = "mushfiq";
  readonly pos = new THREE.Vector3(); // feet
  readonly vel = new THREE.Vector3();
  yaw = 0;
  health = 100;
  armor = 0;
  money = 0;
  vehicle: VehicleEntity | null = null;
  private velY = 0;
  private runSpeed = 0;
  private readonly heading = new THREE.Vector2(0, -1);
  grounded = true;
  private readonly body: RAPIER.RigidBody;
  readonly collider: RAPIER.Collider;
  private readonly ctrl: RAPIER.KinematicCharacterController;
  private punchCD = 0;
  punchedThisFrame = false;

  constructor(private readonly scene: THREE.Scene, private readonly phys: PhysicsWorld, spawn: { x: number; z: number }) {
    this.chars = { mushfiq: new Character(mushfiqLook()), meherin: new Character(meherinLook()) };
    const { rapier, world } = phys;
    this.body = world.createRigidBody(rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(spawn.x, CENTER, spawn.z));
    this.collider = world.createCollider(rapier.ColliderDesc.capsule(HALF, RADIUS), this.body);
    this.ctrl = world.createCharacterController(0.04);
    this.ctrl.enableAutostep(0.45, 0.2, false);
    this.ctrl.enableSnapToGround(0.4);
    this.ctrl.setApplyImpulsesToDynamicBodies(true);
    this.ctrl.setMaxSlopeClimbAngle(0.8);
    this.pos.set(spawn.x, 0, spawn.z);
    scene.add(this.char.root);
  }

  get char(): Character {
    return this.chars[this.who];
  }

  get name(): string {
    return this.who === "mushfiq" ? "Mushfiq" : "Meherin";
  }

  switchTo(who: Who): void {
    if (who === this.who || this.vehicle) return;
    this.scene.remove(this.char.root);
    this.who = who;
    this.scene.add(this.char.root);
    this.syncVisual();
  }

  teleport(x: number, z: number, yaw = this.yaw): void {
    if (this.vehicle) this.exitVehicle();
    this.pos.set(x, 0, z);
    this.yaw = yaw;
    this.velY = 0;
    this.body.setTranslation({ x, y: CENTER, z }, true);
    this.body.setNextKinematicTranslation({ x, y: CENTER, z });
    this.syncVisual();
  }

  /** On-foot locomotion relative to the camera. Returns true if a punch was thrown. */
  update(dt: number, input: Input, camYaw: number, allowControl: boolean): void {
    this.punchedThisFrame = false;
    if (this.vehicle) {
      const p = this.vehicle.position;
      this.pos.set(p.x, Math.max(0, p.y), p.z);
      this.char.update(dt);
      return;
    }
    const mv = allowControl ? input.move() : { x: 0, y: 0 };
    const sprint = allowControl && input.sprint();
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);
    const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    let dx = fx * mv.y + rx * mv.x;
    let dz = fz * mv.y + rz * mv.x;
    const len = Math.hypot(dx, dz);
    // ramp speed up and down instead of snapping, so starting, stopping and sprinting have weight
    const goal = len > 0.01 ? (sprint ? 6.6 : 3.1) : 0;
    this.runSpeed += Math.sign(goal - this.runSpeed) * Math.min(Math.abs(goal - this.runSpeed), (goal > this.runSpeed ? 17 : 26) * dt);
    const speed = this.runSpeed;
    if (len > 0.01) {
      dx /= len;
      dz /= len;
      // momentum carries the stride through turns: the travel direction swings round over a few frames
      this.heading.lerp(new THREE.Vector2(dx, dz), Math.min(1, dt * (speed > 4.5 ? 8 : 14)));
      if (this.heading.lengthSq() < 1e-4) this.heading.set(dx, dz);
      this.heading.normalize();
      dx = this.heading.x;
      dz = this.heading.y;
      const target = Math.atan2(-dx, -dz);
      this.yaw = lerpAngle(this.yaw, target, Math.min(1, dt * (speed > 4.5 ? 9 : 13)));
    } else {
      dx = this.heading.x;
      dz = this.heading.y;
    }
    if (allowControl && input.hit("Space") && this.grounded) this.velY = 5.5;
    this.velY -= 18 * dt;

    const want = { x: dx * speed * dt, y: this.velY * dt, z: dz * speed * dt };
    this.ctrl.computeColliderMovement(this.collider, want);
    const m = this.ctrl.computedMovement();
    this.grounded = this.ctrl.computedGrounded();
    if (this.grounded && this.velY < 0) this.velY = 0;
    const t = this.body.translation();
    const nx = t.x + m.x, ny = Math.max(CENTER, t.y + m.y), nz = t.z + m.z;
    this.body.setNextKinematicTranslation({ x: nx, y: ny, z: nz });
    if (dt > 1e-6) this.vel.set(m.x / dt, m.y / dt, m.z / dt);
    else this.vel.set(0, 0, 0);
    this.pos.set(nx, ny - CENTER, nz);

    this.punchCD -= dt;
    if (allowControl && input.clicked() && this.punchCD <= 0) {
      this.punchCD = 0.45;
      this.char.punch();
      this.punchedThisFrame = true;
    }
    this.char.pose = "walk";
    this.char.speed = speed;
    // the head follows where the camera looks (up to what a neck allows), which is what makes strafing and idling read as alive
    this.char.setLookTarget(this.pos.x + fx * 12, this.pos.y + 1.5, this.pos.z + fz * 12);
    // place the body first: Character reads the root's yaw to lean into turns and step on the spot
    this.syncVisual();
    this.char.update(dt);
  }

  private syncVisual(): void {
    this.char.root.position.copy(this.pos);
    this.char.root.rotation.set(0, this.yaw, 0);
  }

  /** Position in front of the player (for punches / interactions). */
  front(dist = 1): THREE.Vector3 {
    return new THREE.Vector3(this.pos.x - Math.sin(this.yaw) * dist, this.pos.y, this.pos.z - Math.cos(this.yaw) * dist);
  }

  enterVehicle(v: VehicleEntity): void {
    this.vehicle = v;
    this.char.clearLookTarget();
    this.collider.setEnabled(false);
    this.scene.remove(this.char.root);
    v.setDriver(null, this.char);
  }

  /**
   * Where to step out: the usual side, or the other side, the back or the front if a wall is in the way
   * (parked tight against a building, the usual spot can be inside it). Boxed in all round, climb on top.
   */
  private wayOut(v: VehicleEntity): THREE.Vector3 {
    const { root, exitSide: e } = v.model;
    const [, hy, hz] = v.spec.halfExtents;
    root.updateMatrixWorld(true);
    const { rapier, world } = this.phys;
    const f = rapier.QueryFilterFlags;
    const from = root.localToWorld(new THREE.Vector3(0, hy, 0));
    const end = hz + RADIUS + 0.5;
    for (const [x, y, z] of [[e.x, e.y, e.z], [-e.x, e.y, e.z], [0, e.y, end], [0, e.y, -end]]) {
      const out = root.localToWorld(new THREE.Vector3(x, y, z));
      const dx = out.x - from.x, dz = out.z - from.z;
      const d = Math.hypot(dx, dz);
      const ray = new rapier.Ray(from, { x: dx / d, y: 0, z: dz / d });
      // walls only: other vehicles and people move, and can be pushed past
      if (!world.castRay(ray, d + RADIUS + 0.05, true, f.EXCLUDE_DYNAMIC | f.EXCLUDE_KINEMATIC)) return out;
    }
    return root.localToWorld(new THREE.Vector3(0, hy + 1, 0));
  }

  exitVehicle(): THREE.Vector3 {
    const v = this.vehicle!;
    const out = this.wayOut(v);
    v.setDriver(null);
    this.vehicle = null;
    this.char.pose = "walk";
    this.char.root.position.set(0, 0, 0);
    this.scene.add(this.char.root);
    this.collider.setEnabled(true);
    this.yaw = v.yaw;
    const py = Math.max(0, out.y);
    const by = Math.max(CENTER, out.y + CENTER);
    this.velY = 0;
    this.pos.set(out.x, py, out.z);
    this.body.setTranslation({ x: out.x, y: by, z: out.z }, true);
    this.body.setNextKinematicTranslation({ x: out.x, y: by, z: out.z });
    this.syncVisual();
    return out;
  }

  damage(n: number): void {
    const a = Math.min(this.armor, n * 0.7);
    this.armor -= a;
    this.health = Math.max(0, this.health - (n - a));
    if (!this.vehicle && n > 0) this.char.hit(Math.min(1, 0.4 + n / 30));
  }
}

export function lerpAngle(a: number, b: number, t: number): number {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
