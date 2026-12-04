import * as THREE from "three";
import { Character, randomLook, type Look } from "../entities/character";
import { lerpAngle } from "../entities/player";
import type { VehicleEntity } from "../entities/vehicles";
import { CIVILIAN_MODEL_KINDS, instantiateNpc } from "../world/models";
import type { ActorOptions, MissionActor, Spot } from "../game/mission-kit";

type Mode = "idle" | "walk" | "patrol" | "fight" | "leave" | "down";

const REACH = 1.45; // how close a fighter has to be to land a punch
const WINDUP = 0.22; // time between a fighter's swing starting and landing, so it can be dodged
const PUNCH_DAMAGE = 6;
const MAX_ATTACKERS = 2; // the rest circle and wait, so a gang fight stays winnable
const DESPAWN = 70;
const BODY = 0.35; // how close to a wall someone can get
const PATIENCE = 2; // seconds of getting nowhere before a mission walk ignores what's in the way
const SETTLE_RANGE = 80; // streets this close to the player have their colliders

/** True when nothing solid lies between two points on the ground. */
export type Clear = (from: Spot, to: Spot) => boolean;

/** A steel torch with a lit lens, where the guard's raised right hand is. */
function buildTorch(): THREE.Group {
  const g = new THREE.Group();
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.02, 0.2, 12), new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.3, metalness: 0.4 }));
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.034, 16), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1c4, emissiveIntensity: 6, side: THREE.DoubleSide }));
  barrel.rotation.x = Math.PI / 2;
  lens.position.z = -0.105;
  g.add(barrel, lens);
  g.position.set(0.22, 1.18, -0.58);
  g.rotation.x = -0.35; // tipped down at the ground
  return g;
}

/** Private security: light khaki shirt, dark trousers, cap. No badge, no force. */
export function guardLook(): Look {
  return { skin: 0x7a4b30, hair: 0x15110e, top: 0xc9b98a, bottom: "pants", bottomColor: 0x3a3f48, extras: ["policeCap", "watch"], height: 1.04 };
}

/** What a guard can see, as their torch beam on the ground: bright near them and fading out to nothing. */
class SightCone {
  readonly mesh: THREE.Mesh;
  private readonly mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  private static readonly CALM = new THREE.Color(0xffd23f);
  private static readonly ALARM = new THREE.Color(0xff2a1a);

  constructor(range: number, half: number) {
    const geo = new THREE.CircleGeometry(range, 32, Math.PI / 2 - half, half * 2);
    const pos = geo.getAttribute("position");
    const col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const f = Math.hypot(pos.getX(i), pos.getY(i)) / range; // additive blending: black is invisible
      col.fill(0.3 * (1 - f) + 0.07, i * 3, i * 3 + 3); // the far edge stays visible, since that is the line to stay behind
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.rotateX(-Math.PI / 2); // flat on the ground, pointing along -z like the character
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.position.y = 0.12;
    this.mesh.renderOrder = 2;
  }

  tint(alert: number, t: number): void {
    const pulse = alert > 0.05 ? 1 + Math.sin(t * (6 + alert * 14)) * 0.25 * alert : 1;
    this.mat.color.copy(SightCone.CALM).lerp(SightCone.ALARM, Math.min(1, alert * 1.3)).multiplyScalar(pulse);
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mat.dispose();
  }
}

export class Actor implements MissionActor {
  readonly pos = new THREE.Vector3();
  yaw: number;
  alert = 0;
  mode: Mode = "idle";
  hp: number;
  /** Set while a swing is in the air. */
  windup = 0;
  cooldown = 0.6 + Math.random();
  stagger = 0;
  gone = false;
  private readonly vel = new THREE.Vector3();
  private readonly homeYaw: number;
  private away = 0;
  private settleIn = 0.5;
  /** Progress on a mission walk: the closest they have got, and how long since that improved. */
  private closest = Infinity;
  private noGain = 0;
  private target: Spot | null = null;
  private speed = 1.4;
  private t = Math.random() * 6;
  private leg = 0;
  private pause = 0;
  private walked = 0;
  private via: Spot | null = null;
  private readonly cone: SightCone | null;
  private readonly model: THREE.Object3D | null = null;

  constructor(readonly char: Character, at: Spot & { yaw: number }, private readonly open: Clear, private readonly o: Partial<ActorOptions> = {}, civilian = false) {
    this.pos.set(at.x, 0, at.z);
    this.yaw = this.homeYaw = at.yaw;
    this.hp = o.hp ?? 1;
    this.char.pose = "walk";
    this.char.speed = 0;
    if (o.patrol?.length) this.mode = "patrol";
    this.cone = o.sight ? new SightCone(o.sight.range, o.sight.half) : null;
    if (this.cone) {
      char.root.add(this.cone.mesh);
      char.torch = true;
      char.root.add(buildTorch());
    }
    if (civilian) {
      // the same detailed models the pavement crowds use
      const kinds = CIVILIAN_MODEL_KINDS;
      const glb = instantiateNpc(kinds[Math.floor(Math.random() * kinds.length)]);
      if (glb) {
        for (const c of char.root.children) c.visible = false;
        char.root.add(glb);
        this.model = glb;
      }
    }
    this.sync();
  }

  get down(): boolean {
    return this.mode === "down";
  }

  walkTo(p: Spot, speed = 1.6): boolean {
    if (this.down) return false;
    // a new errand (not just a bus door that has shifted a little)
    if (this.mode !== "walk" || !this.target || Math.hypot(p.x - this.target.x, p.z - this.target.z) > 1) this.newWalk();
    this.mode = "walk";
    this.target = p;
    this.speed = speed;
    return Math.hypot(p.x - this.pos.x, p.z - this.pos.z) < 0.45;
  }

  fight(): void {
    if (this.down) return;
    this.mode = "fight";
    this.alert = 1;
    if (this.cone) this.cone.mesh.visible = false;
  }

  leave(via?: Spot): void {
    if (this.down || this.mode === "leave") return;
    this.mode = "leave";
    this.walked = 0;
    this.via = via ?? null;
    this.newWalk();
    this.away = this.homeYaw + (Math.random() < 0.5 ? 1 : -1) * (Math.PI / 2); // along the pavement
    if (this.cone) this.cone.mesh.visible = false;
  }

  remove(): void {
    this.gone = true;
  }

  /** Take a punch (or a bumper) from direction `dir`. */
  hit(dir: THREE.Vector3, force: number, damage = 1): void {
    if (this.down) return;
    this.hp -= damage;
    this.windup = 0;
    this.stagger = 0.45;
    this.vel.copy(dir).multiplyScalar(force);
    if (this.hp > 0) return;
    this.mode = "down";
    this.vel.y = 2 + force * 0.2;
    this.char.pose = "knocked";
    if (this.cone) this.cone.mesh.visible = false;
  }

  private newWalk(): void {
    this.closest = Infinity;
    this.noGain = 0;
  }

  /**
   * The mission is waiting for this walk, so it must never fail. Someone cut off by street furniture
   * for a couple of seconds goes through it.
   */
  private errand(p: Spot, speed: number, dt: number): number {
    const left = this.go(p, speed, dt, 0.3, this.noGain > PATIENCE);
    if (left < this.closest - 0.15) {
      this.closest = left;
      if (this.noGain <= PATIENCE) this.noGain = 0; // once through, keep going until they arrive
    } else this.noGain += dt;
    return left;
  }

  /** Room to stand: nothing within arm's reach, and not shut inside something hollow like a pillar. */
  private roomAt(x: number, z: number): boolean {
    const free = (a: number, r: number) => this.open({ x, z }, { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r });
    for (let k = 0; k < 8; k++) if (!free((k * Math.PI) / 4, BODY + 0.05)) return false;
    return [0, 1, 2, 3].some((k) => free((k * Math.PI) / 2, 1.5));
  }

  /** The map doesn't know about pillars, poles and stalls: step along the pavement out of any they landed in. */
  private settle(): void {
    if (this.roomAt(this.pos.x, this.pos.z)) return;
    const ax = Math.cos(this.homeYaw), az = -Math.sin(this.homeYaw);
    for (let d = 0.5; d <= 5; d += 0.5) for (const side of [1, -1]) {
      const x = this.pos.x + ax * d * side, z = this.pos.z + az * d * side;
      if (!this.roomAt(x, z)) continue;
      this.pos.x = x;
      this.pos.z = z;
      return;
    }
  }

  /** Move on the ground, sliding along walls instead of through them. */
  move(dx: number, dz: number): void {
    for (const [mx, mz] of [[dx, dz], [dx, 0], [0, dz]]) {
      const d = Math.hypot(mx, mz);
      if (d < 1e-6) continue;
      const k = (d + BODY) / d;
      if (!this.open(this.pos, { x: this.pos.x + mx * k, z: this.pos.z + mz * k })) continue;
      this.pos.x += mx;
      this.pos.z += mz;
      return;
    }
  }

  /** Step towards a point; returns the distance left. */
  private go(p: Spot, speed: number, dt: number, stop = 0.3, through = false): number {
    const dx = p.x - this.pos.x, dz = p.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    if (d <= stop) {
      this.char.speed = 0;
      return d;
    }
    const step = Math.min(d, speed * dt);
    if (through) {
      this.pos.x += (dx / d) * step;
      this.pos.z += (dz / d) * step;
    } else this.move((dx / d) * step, (dz / d) * step);
    this.yaw = lerpAngle(this.yaw, Math.atan2(-dx, -dz), Math.min(1, dt * 8));
    this.char.speed = speed;
    return d - step;
  }

  /** `slot` spreads fighters around the player; `mayAttack` limits how many swing at once. Returns damage landed. */
  update(dt: number, player: THREE.Vector3, vehicle: VehicleEntity | null, slot: number, mayAttack: boolean): number {
    this.t += dt;
    this.cooldown -= dt;
    let dealt = 0;

    if (this.down || this.stagger > 0) {
      this.stagger -= dt;
      this.vel.y -= 18 * dt;
      this.move(this.vel.x * dt, this.vel.z * dt);
      this.pos.y += this.vel.y * dt;
      if (this.pos.y <= 0) {
        this.pos.y = 0;
        this.vel.y = 0;
        this.vel.multiplyScalar(Math.max(0, 1 - dt * 7));
      }
      this.char.speed = 0;
    } else {
      this.pos.y = 0;
      switch (this.mode) {
        case "walk":
          if (this.target) this.errand(this.target, this.speed, dt);
          break;
        case "patrol": {
          const pts = this.o.patrol!;
          if (this.pause > 0) {
            // look around at each end before turning back
            this.pause -= dt;
            this.char.speed = 0;
            this.yaw += Math.sin(this.t * 1.8) * dt * 0.9;
          } else if (this.go(pts[this.leg % pts.length], 1.25, dt) <= 0.3) {
            this.leg++;
            this.pause = 2.2;
          }
          break;
        }
        case "fight":
          dealt = this.brawl(dt, player, vehicle, slot, mayAttack);
          break;
        case "leave":
          if (this.via) {
            if (this.errand(this.via, 1.5, dt) <= 0.3) this.via = null;
            break;
          }
          this.walked += dt;
          if (this.walked < 12) {
            this.yaw = lerpAngle(this.yaw, this.away, Math.min(1, dt * 6));
            this.move(-Math.sin(this.yaw) * 1.3 * dt, -Math.cos(this.yaw) * 1.3 * dt);
            this.char.speed = 1.3;
          } else this.char.speed = 0;
          if (this.walked > 4 && this.pos.distanceTo(player) > DESPAWN) this.gone = true;
          break;
        default:
          this.char.speed = 0;
          this.settleIn -= dt;
          if (this.settleIn <= 0 && this.pos.distanceTo(player) < SETTLE_RANGE) {
            this.settleIn = 1; // keep checking, as streets go on loading around the player
            this.settle();
          }
          if (this.o.sweep) this.yaw = this.homeYaw + Math.sin(this.t * 0.7) * this.o.sweep;
      }
    }

    this.cone?.tint(this.alert, this.t);
    this.char.update(dt);
    if (this.model) {
      const moving = this.char.speed > 0.1;
      if (this.down) {
        this.model.position.y = 0.35;
        this.model.rotation.set(Math.PI / 2, 0, 0);
      } else {
        this.model.position.y = moving ? Math.abs(Math.sin(this.t * 7)) * 0.05 : 0;
        this.model.rotation.set(moving ? 0.05 : 0, 0, moving ? Math.sin(this.t * 7) * 0.035 : Math.sin(this.t * 0.9) * 0.008);
      }
    }
    this.sync();
    return dealt;
  }

  private brawl(dt: number, player: THREE.Vector3, vehicle: VehicleEntity | null, slot: number, mayAttack: boolean): number {
    const d = Math.hypot(player.x - this.pos.x, player.z - this.pos.z);
    if (this.windup > 0) {
      this.char.speed = 0;
      this.windup -= dt;
      if (this.windup > 0) return 0;
      this.cooldown = 1.1 + Math.random() * 0.7;
      return !vehicle && d < REACH && this.open(this.pos, player) ? PUNCH_DAMAGE : 0;
    }
    // close in from a different side each; without an opening, hang back and circle
    const stand = vehicle ? vehicle.spec.halfExtents[2] + 2 : mayAttack ? 1.0 : 2.8;
    const a = slot * 2.4 + (mayAttack ? 0 : this.t * 0.35);
    const spot = { x: player.x + Math.sin(a) * stand, z: player.z + Math.cos(a) * stand };
    this.go(spot, d > 5 ? 4.4 : mayAttack ? 2.6 : 1.7, dt, 0.2);
    // always square up to the player once close
    if (d < 6) this.yaw = lerpAngle(this.yaw, Math.atan2(-(player.x - this.pos.x), -(player.z - this.pos.z)), Math.min(1, dt * 10));
    if (!vehicle && mayAttack && d < REACH && this.cooldown <= 0) {
      this.windup = WINDUP;
      this.char.punch();
    }
    return 0;
  }

  private sync(): void {
    this.char.root.position.copy(this.pos);
    this.char.root.rotation.set(0, this.yaw, 0);
  }

  dispose(): void {
    this.cone?.dispose();
    this.char.root.removeFromParent();
  }
}

/** Everyone the current mission has put on the street. */
export class Actors {
  readonly list: Actor[] = [];

  constructor(private readonly scene: THREE.Scene, private readonly open: Clear) {}

  spawn(o: ActorOptions): Actor {
    const civilian = o.as === "civilian";
    const look = typeof o.as === "object" ? o.as : o.as === "guard" ? guardLook() : randomLook(o.as);
    return this.add(new Actor(new Character(look), o.at, this.open, o, civilian));
  }

  /** Take over a character who was riding with the player, so they can walk away. */
  adopt(char: Character, at: Spot & { yaw: number }): Actor {
    return this.add(new Actor(char, at, this.open));
  }

  private add(a: Actor): Actor {
    this.scene.add(a.char.root);
    this.list.push(a);
    return a;
  }

  /** The player throws a punch. Returns whoever it landed on. */
  punch(at: THREE.Vector3, dir: THREE.Vector3): Actor | null {
    let best: Actor | null = null, bd = 1.4;
    for (const a of this.list) {
      if (a.down || a.mode === "leave") continue;
      const d = Math.hypot(a.pos.x - at.x, a.pos.z - at.z);
      if (d < bd && this.open(at, a.pos)) {
        bd = d;
        best = a;
      }
    }
    best?.hit(dir, best.hp > 1 ? 3.2 : 5);
    return best;
  }

  /** Returns the damage dealt to the player on foot this frame, and who their vehicle ran into. */
  update(dt: number, player: THREE.Vector3, vehicle: VehicleEntity | null, vehicleVel: THREE.Vector3): { damage: number; struck: Actor[] } {
    const out = { damage: 0, struck: [] as Actor[] };
    // the closest fighters who are not reeling get to attack
    const fighters = this.list.filter((a) => a.mode === "fight" && a.stagger <= 0);
    const attackers = new Set(
      [...fighters].sort((a, b) => a.pos.distanceToSquared(player) - b.pos.distanceToSquared(player)).slice(0, MAX_ATTACKERS),
    );
    const speed = vehicleVel.length();
    for (let i = this.list.length - 1; i >= 0; i--) {
      const a = this.list[i];
      out.damage += a.update(dt, player, vehicle, i, attackers.has(a));
      if (vehicle && !a.down && speed > 3) {
        const local = vehicle.model.root.worldToLocal(a.pos.clone().setY(vehicle.position.y));
        const [hx, , hz] = vehicle.spec.halfExtents;
        if (Math.abs(local.x) < hx + 0.3 && Math.abs(local.z) < hz + 0.3) {
          a.hit(vehicleVel.clone().setY(0).normalize(), Math.min(14, speed), 99);
          out.struck.push(a);
        }
      }
      if (a.gone) {
        a.dispose();
        this.list.splice(i, 1);
      }
    }
    // keep people from standing inside each other
    for (let i = 0; i < this.list.length; i++) for (let j = i + 1; j < this.list.length; j++) {
      const a = this.list[i], b = this.list[j];
      if (a.down || b.down || (a.mode !== "fight" && b.mode !== "fight")) continue;
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.75 || d < 1e-4) continue;
      const push = (0.75 - d) / 2 / d;
      a.move(-dx * push, -dz * push);
      b.move(dx * push, dz * push);
    }
    return out;
  }

  /** The mission went well: let people wander off naturally. Anyone knocked out is cleared once out of sight. */
  dismiss(): void {
    for (const a of this.list) a.leave();
  }

  /** Drop knocked-out leftovers once the player has gone. */
  sweep(player: THREE.Vector3): void {
    for (const a of this.list) if (a.down && a.pos.distanceTo(player) > DESPAWN) a.gone = true;
  }

  clear(): void {
    for (const a of this.list) a.dispose();
    this.list.length = 0;
  }
}
