import * as THREE from "three";
import type { City } from "../world/city";
import type { GEdge } from "../world/roadgraph";
import { MAJOR_TYPES, walkable } from "../world/roadgraph";
import { Character, randomLook, type NpcRole } from "../entities/character";
import type { VehicleEntity } from "../entities/vehicles";
import type { BarkKind } from "../content/barks";
import type { Blocker } from "./spacing";
import { CIVILIAN_MODEL_KINDS, instantiateNpc, instantiateRickshawala, loadNpcModel, loadRickshawalaModel, type CivilianModelKind, type NpcModelKind } from "../world/models";

export type PedState = "walk" | "cross" | "flee" | "knocked" | "chase" | "traffic" | "idle";

export interface Ped {
  char: Character;
  pos: THREE.Vector3;
  yaw: number;
  edge: GEdge;
  t: number;
  side: 1 | -1;
  speed: number;
  state: PedState;
  timer: number;
  vel: THREE.Vector3;
  role: NpcRole;
  target?: THREE.Vector3;
  cross?: THREE.Vector3;
  barkCD: number;
  down: boolean; // stays down (badly hurt)
  glbMesh?: THREE.Object3D;
  bobPhase?: number;
}

export interface PedEvent {
  type: "hit" | "nearMiss" | "punched" | "arrestTouch";
  ped: Ped;
  speed: number;
}

export class Pedestrians {
  readonly peds: Ped[] = [];
  target = 90;
  readonly events: PedEvent[] = [];
  onBark: ((kind: BarkKind, pos: THREE.Vector3) => void) | null = null;
  private readonly rnd = Math.random;
  private readonly trafficPosts = new Set<number>();
  private readonly postOf = new Map<Ped, number>(); // which junction each traffic policeman is minding

  constructor(private readonly scene: THREE.Scene, private readonly city: City) {
    void loadRickshawalaModel();
    void loadNpcModel("police_npc");
    for (const k of CIVILIAN_MODEL_KINDS) void loadNpcModel(k);
  }

  private applyGlbMesh(ped: Ped, kind: NpcModelKind): void {
    const clone = kind === "rickshawala" ? instantiateRickshawala() : instantiateNpc(kind);
    if (!clone) return;
    for (const child of ped.char.root.children) child.visible = false;
    ped.char.root.add(clone);
    ped.glbMesh = clone;
    ped.bobPhase = this.rnd() * Math.PI * 2;
  }

  private attachRoleGlb(ped: Ped, kind: NpcModelKind): void {
    const existing = kind === "rickshawala" ? instantiateRickshawala() : instantiateNpc(kind);
    if (existing) {
      this.applyGlbMesh(ped, kind);
      return;
    }
    const loader = kind === "rickshawala" ? () => loadRickshawalaModel() : () => loadNpcModel(kind);
    void loader().then(() => {
      if (!ped.glbMesh && this.peds.includes(ped)) this.applyGlbMesh(ped, kind);
    });
  }

  private make(role: NpcRole, edge: GEdge, t: number, side: 1 | -1, state: PedState = "walk"): Ped {
    const char = new Character(randomLook(role));
    this.scene.add(char.root);
    const ped: Ped = {
      char, pos: new THREE.Vector3(), yaw: 0, edge, t, side,
      speed: role === "police" ? 5.5 : 1.1 + this.rnd() * 0.7,
      state, timer: 0, vel: new THREE.Vector3(), role, barkCD: 0, down: false,
    };
    if (role === "rickshawalla" || role === "police") {
      this.attachRoleGlb(ped, role === "rickshawalla" ? "rickshawala" : "police_npc");
    } else if (role === "civilian") {
      this.attachRoleGlb(ped, this.pickCivilianKind());
    }
    this.placeOnEdge(ped);
    this.peds.push(ped);
    return ped;
  }

  private pickCivilianKind(): CivilianModelKind {
    if (this.rnd() < 0.4) {
      const k = this.rnd();
      if (k < 0.35) return "civ_saree";
      if (k < 0.55) return "civ_burqa";
      return "civ_salwar";
    }
    const k = this.rnd();
    if (k < 0.25) return "civ_panjabi";
    if (k < 0.45) return "civ_lungi";
    return "civ_casual";
  }

  private placeOnEdge(p: Ped): void {
    const A = this.city.graph.nodes[p.edge.a];
    const off = p.side * (p.edge.width / 2 + 1.7);
    const lx = p.edge.dz, lz = -p.edge.dx;
    p.pos.set(A.x + p.edge.dx * p.t + lx * off, 0, A.z + p.edge.dz * p.t + lz * off);
    p.yaw = Math.atan2(-p.edge.dx, -p.edge.dz);
  }

  spawnAround(player: THREE.Vector3, minD: number, maxD: number): void {
    // weighted toward the player, so the streets you can actually see are the crowded ones
    const a = this.rnd() * Math.PI * 2, d = minD + this.rnd() ** 1.8 * (maxD - minD);
    const hit = this.city.graph.nearestEdge(player.x + Math.cos(a) * d, player.z + Math.sin(a) * d, walkable, 2);
    if (!hit || hit.dist > 30) return;
    // the bias sends many tries to the same nearest point; keep people from being spawned inside each other
    if (this.peds.some((q) => q.edge === hit.edge && Math.abs(q.t - hit.t) < 1.5)) return;
    const r = this.rnd();
    const role: NpcRole = r < 0.08 ? "rickshawalla" : r < 0.11 ? "mastan" : r < 0.13 ? "police" : "civilian";
    const p = this.make(role, hit.edge, hit.t, this.rnd() < 0.5 ? 1 : -1);
    if (role === "police") p.speed = 1.3;
  }

  /** Someone thrown out of their vehicle: they stumble out and run (or shout). */
  addEjected(char: Character, at: THREE.Vector3, role: NpcRole): Ped {
    const hit = this.city.graph.nearestEdge(at.x, at.z, walkable)!;
    char.pose = "walk";
    char.root.visible = true;
    char.root.position.set(0, 0, 0);
    this.scene.add(char.root);
    const ped: Ped = {
      char, pos: at.clone().setY(0), yaw: 0, edge: hit.edge, t: hit.t, side: 1, speed: 1.4, state: "flee", timer: 6,
      vel: new THREE.Vector3(), role, barkCD: 0, down: false,
    };
    this.peds.push(ped);
    return ped;
  }

  /** On-foot cop that investigates a last-known position. */
  spawnCop(at: THREE.Vector3, target: THREE.Vector3 = at): Ped {
    const hit = this.city.graph.nearestEdge(at.x, at.z, walkable)!;
    const p = this.make("police", hit.edge, hit.t, 1, "chase");
    p.pos.set(at.x, 0, at.z); // the car door is a metre up; cops stand on the street
    p.target = target.clone();
    return p;
  }

  remove(p: Ped): void {
    this.scene.remove(p.char.root);
    const i = this.peds.indexOf(p);
    if (i >= 0) this.peds.splice(i, 1);
  }

  clear(): void {
    for (const p of [...this.peds]) this.remove(p);
    this.trafficPosts.clear();
    this.postOf.clear();
  }

  knock(p: Ped, vel: THREE.Vector3): void {
    p.state = "knocked";
    p.vel.copy(vel);
    p.vel.y = Math.max(p.vel.y, 2 + vel.length() * 0.2);
    p.timer = 6 + this.rnd() * 4;
    p.down = vel.length() > 17;
  }

  fleeFrom(pos: THREE.Vector3, radius: number): void {
    for (const p of this.peds) {
      if (p.state === "knocked" || p.state === "chase" || p.state === "traffic" || p.role === "police") continue;
      if (p.pos.distanceTo(pos) < radius) {
        p.state = "flee";
        p.timer = 6 + this.rnd() * 4;
        p.yaw = Math.atan2(-(p.pos.x - pos.x), -(p.pos.z - pos.z));
      }
    }
  }

  nearestTo(pos: THREE.Vector3, maxDist: number, filter?: (p: Ped) => boolean): Ped | null {
    let best: Ped | null = null, bd = maxDist;
    for (const p of this.peds) {
      if (filter && !filter(p)) continue;
      const d = p.pos.distanceTo(pos);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }

  /** Obstacles traffic should avoid (people on or crossing the road). */
  roadObstacles(out: Blocker[]): void {
    for (const p of this.peds) if (p.state === "cross" || p.state === "knocked" || p.state === "traffic") out.push({ x: p.pos.x, z: p.pos.z, r: 0.6 });
  }

  update(dt: number, player: THREE.Vector3, playerVehicle: VehicleEntity | null, playerVehVel: THREE.Vector3, density: number): void {
    this.events.length = 0;
    for (const p of [...this.peds]) {
      if (p.pos.distanceTo(player) > 170 && p.state !== "chase") this.remove(p);
    }
    const target = Math.round(this.target * density);
    let tries = 4;
    while (this.peds.length < target && tries-- > 0) this.spawnAround(player, this.peds.length < target / 2 ? 15 : 60, 140);
    this.ensureTrafficPolice(player);

    const vspeed = playerVehVel.length();
    for (const p of this.peds) {
      p.barkCD -= dt;
      switch (p.state) {
        case "walk":
          this.walk(p, dt);
          if (MAJOR_TYPES.has(this.city.data.roads[p.edge.road].t) && this.rnd() < dt * 0.025) this.startCross(p);
          break;
        case "cross": {
          const c = p.cross!;
          const dx = c.x - p.pos.x, dz = c.z - p.pos.z;
          const d = Math.hypot(dx, dz);
          if (d < 0.3) {
            p.side = (p.side * -1) as 1 | -1;
            p.state = "walk";
          } else {
            const s = p.speed * 1.2;
            p.pos.x += (dx / d) * s * dt;
            p.pos.z += (dz / d) * s * dt;
            p.yaw = Math.atan2(-dx, -dz);
          }
          p.char.speed = p.speed * 1.2;
          break;
        }
        case "flee": {
          p.timer -= dt;
          p.pos.x += -Math.sin(p.yaw) * 5 * dt;
          p.pos.z += -Math.cos(p.yaw) * 5 * dt;
          p.char.speed = 5;
          if (p.timer <= 0) this.rejoin(p);
          break;
        }
        case "chase": {
          const target = p.target ?? player;
          const dx = target.x - p.pos.x, dz = target.z - p.pos.z;
          const d = Math.hypot(dx, dz);
          if (d > 1.2) {
            p.pos.x += (dx / d) * p.speed * dt;
            p.pos.z += (dz / d) * p.speed * dt;
            p.char.speed = p.speed;
          } else {
            p.char.speed = 0;
            if (!playerVehicle && Math.hypot(player.x - p.pos.x, player.z - p.pos.z) < 1.2) this.events.push({ type: "arrestTouch", ped: p, speed: 0 });
          }
          p.yaw = Math.atan2(-dx, -dz);
          break;
        }
        case "knocked": {
          p.timer -= dt;
          p.vel.y -= 18 * dt;
          p.pos.addScaledVector(p.vel, dt);
          if (p.pos.y <= 0) {
            p.pos.y = 0;
            p.vel.multiplyScalar(Math.max(0, 1 - dt * 6));
            p.vel.y = 0;
          }
          p.char.pose = "knocked";
          if (p.timer <= 0 && !p.down) {
            p.char.pose = "walk";
            p.state = "flee";
            p.timer = 5;
            if (this.onBark && p.barkCD <= 0) {
              this.onBark("hit", p.pos);
              p.barkCD = 8;
            }
          }
          if (p.timer < -25) this.remove(p);
          break;
        }
        case "traffic":
          p.char.pose = "wave";
          break;
        default:
          p.char.speed = 0;
      }

      // hit by the player's vehicle
      if (playerVehicle && p.state !== "knocked" && vspeed > 2.2) {
        const local = playerVehicle.model.root.worldToLocal(p.pos.clone().setY(0.8));
        const [hx, , hz] = playerVehicle.spec.halfExtents;
        if (Math.abs(local.x) < hx + 0.35 && Math.abs(local.z) < hz + 0.35) {
          this.knock(p, playerVehVel.clone().multiplyScalar(0.8));
          this.events.push({ type: "hit", ped: p, speed: vspeed });
        } else if (vspeed > 8 && Math.abs(local.x) < hx + 2.2 && Math.abs(local.z) < hz + 2 && p.barkCD <= 0) {
          p.barkCD = 6;
          this.events.push({ type: "nearMiss", ped: p, speed: vspeed });
          if (p.state === "walk" || p.state === "cross") {
            p.state = "flee";
            p.timer = 2;
            p.yaw = Math.atan2(-local.x, 0) + playerVehicle.yaw;
          }
        }
      }

      p.char.root.position.copy(p.pos);
      p.char.root.rotation.set(0, p.yaw, 0);
      // distance culling keeps draw calls down in dense crowds
      const vis = p.state === "chase" || Math.abs(p.pos.x - player.x) + Math.abs(p.pos.z - player.z) < 120;
      p.char.root.visible = vis;
      if (vis) {
        p.char.update(dt);
        if (p.glbMesh) {
          if (p.state === "knocked") {
            p.glbMesh.position.set(0, 0.35, 0);
            p.glbMesh.rotation.set(Math.PI / 2, 0, 0);
          } else {
            const moving = p.char.speed > 0.1;
            if (moving) p.bobPhase = (p.bobPhase ?? 0) + dt * p.char.speed * 6.5;
            const phase = p.bobPhase ?? 0;
            p.glbMesh.position.set(0, moving ? Math.abs(Math.sin(phase)) * 0.06 : 0, 0);
            p.glbMesh.rotation.set(moving ? 0.06 : 0, 0, moving ? Math.sin(phase) * 0.04 : 0);
          }
        }
      }
    }
  }

  /** Punch the closest person in front of the player. */
  punch(at: THREE.Vector3, dir: THREE.Vector3): Ped | null {
    const p = this.nearestTo(at, 1.3, (q) => q.state !== "knocked");
    if (!p) return null;
    this.knock(p, dir.clone().multiplyScalar(4));
    p.timer = 4;
    p.down = false;
    this.events.push({ type: "punched", ped: p, speed: 0 });
    return p;
  }

  private walk(p: Ped, dt: number): void {
    p.t += p.speed * dt;
    if (p.t >= p.edge.len) {
      const next = this.city.graph.nextEdge(p.edge.b, p.edge, this.rnd, walkable);
      if (!next) {
        // turn around: use the reverse edge if it exists
        const back = this.city.graph.nodes[p.edge.b].out.map((i) => this.city.graph.edges[i]).find((e) => e.b === p.edge.a);
        if (back) {
          p.edge = back;
          p.side = (p.side * -1) as 1 | -1;
        }
        p.t = 0;
      } else {
        p.t -= p.edge.len;
        p.edge = next;
      }
    }
    this.placeOnEdge(p);
    p.char.pose = "walk";
    p.char.speed = p.speed;
  }

  private startCross(p: Ped): void {
    const lx = p.edge.dz, lz = -p.edge.dx;
    const w = p.edge.width + 3.4;
    p.cross = new THREE.Vector3(p.pos.x - lx * p.side * w, 0, p.pos.z - lz * p.side * w);
    p.state = "cross";
  }

  private rejoin(p: Ped): void {
    const hit = this.city.graph.nearestEdge(p.pos.x, p.pos.z, walkable);
    if (!hit) return this.remove(p);
    p.edge = hit.edge;
    p.t = hit.t;
    const lx = hit.edge.dz, lz = -hit.edge.dx;
    p.side = (p.pos.x - hit.x) * lx + (p.pos.z - hit.z) * lz >= 0 ? 1 : -1;
    p.state = "walk";
  }

  /** Traffic police waving at a few signalised junctions near the player. */
  private ensureTrafficPolice(player: THREE.Vector3): void {
    for (const s of this.city.signals) {
      if (this.trafficPosts.has(s.node)) continue;
      if (Math.hypot(s.x - player.x, s.z - player.z) > 140) continue;
      if (s.node % 3 !== 0) continue; // only some junctions are manned
      this.trafficPosts.add(s.node);
      // on the corner, waving traffic through: standing in a lane, he would hold up the whole junction
      const at = this.city.graph.junctionCorner(s.x, s.z);
      if (!at) continue;
      const hit = this.city.graph.nearestEdge(at.x, at.z, walkable)!;
      const p = this.make("trafficPolice", hit.edge, hit.t, 1, "traffic");
      p.pos.set(at.x, 0, at.z);
      p.yaw = at.yaw;
      this.postOf.set(p, s.node);
    }
    // forget posts far away so they can respawn later
    for (const [p, node] of this.postOf) {
      if (this.peds.includes(p) && p.pos.distanceTo(player) <= 165) continue;
      this.trafficPosts.delete(node);
      this.postOf.delete(p);
    }
  }
}