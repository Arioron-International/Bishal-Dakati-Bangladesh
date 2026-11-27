import * as THREE from "three";
import type { PhysicsWorld } from "../physics/world";
import { SPECS } from "../physics/vehicle";
import type { City } from "../world/city";
import { VehicleEntity } from "../entities/vehicles";
import type { Pedestrians, Ped } from "./pedestrians";
import type { Audio } from "../core/audio";
import type { Wanted } from "../game/wanted";
import type { DriveInput } from "../core/input";

interface Unit {
  ent: VehicleEntity;
  path: number[];
  wp: number;
  repath: number;
  stuck: number;
  reverse: number;
  shotCD: number;
  dismounted: boolean;
  life: number;
  input: DriveInput;
}

export interface PoliceResult {
  seen: boolean;
  bust: boolean; // close enough to arrest this frame
  damage: number; // damage dealt to the player on foot
  vehicleDamage: number;
  shots: THREE.Vector3[];
}

export class Police {
  readonly units: Unit[] = [];
  readonly cops: Ped[] = [];
  private readonly ray: InstanceType<PhysicsWorld["rapier"]["Ray"]>;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly phys: PhysicsWorld,
    private readonly city: City,
    private readonly peds: Pedestrians,
    private readonly audio: Audio,
  ) {
    this.ray = new phys.rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 });
  }

  clear(): void {
    for (const u of this.units) u.ent.dispose(this.scene);
    this.units.length = 0;
    for (const c of this.cops) this.peds.remove(c);
    this.cops.length = 0;
  }

  /** Line of sight against buildings only. */
  canSee(from: THREE.Vector3, to: THREE.Vector3): boolean {
    const dx = to.x - from.x, dz = to.z - from.z;
    const d = Math.hypot(dx, dz);
    if (d < 1) return true;
    this.ray.origin = { x: from.x, y: 1.6, z: from.z };
    this.ray.dir = { x: dx / d, y: 0, z: dz / d };
    const f = this.phys.rapier.QueryFilterFlags;
    const hit = this.phys.world.castRay(this.ray, d, true, f.EXCLUDE_DYNAMIC | f.EXCLUDE_KINEMATIC);
    return !hit || hit.timeOfImpact >= d - 1;
  }

  private spawnUnit(player: THREE.Vector3): void {
    for (let tries = 0; tries < 6; tries++) {
      const a = Math.random() * Math.PI * 2, d = 110 + Math.random() * 90;
      const hit = this.city.graph.nearestEdge(player.x + Math.cos(a) * d, player.z + Math.sin(a) * d, (e) => e.width >= 6, 2);
      if (!hit || hit.dist > 30) continue;
      const ent = new VehicleEntity(SPECS.police, this.scene);
      ent.setDriver("police");
      ent.model.root.position.set(hit.x, hit.y + 1.2, hit.z);
      ent.model.root.rotation.y = Math.atan2(-hit.edge.dx, -hit.edge.dz);
      ent.enablePhysics(this.phys);
      ent.sirenOn = true;
      this.units.push({ ent, path: [], wp: 0, repath: 0, stuck: 0, reverse: 0, shotCD: 1 + Math.random(), dismounted: false, life: 0, input: { throttle: 0, steer: 0, brake: false, reset: false } });
      return;
    }
  }

  update(dt: number, player: THREE.Vector3, playerVehicle: VehicleEntity | null, wanted: Wanted, night: number): PoliceResult {
    const res: PoliceResult = { seen: false, bust: false, damage: 0, vehicleDamage: 0, shots: [] };
    const want = [0, 1, 2, 3, 4, 5][wanted.level];

    // spawn / retire
    if (this.units.length < want && Math.random() < dt * 0.8) this.spawnUnit(player);
    for (const u of [...this.units]) {
      u.life += dt;
      const far = u.ent.position.distanceTo(player);
      if ((wanted.level === 0 && (far > 90 || u.life > 25)) || far > 380) {
        u.ent.dispose(this.scene);
        this.units.splice(this.units.indexOf(u), 1);
      }
    }
    if (wanted.level === 0) {
      for (const c of [...this.cops]) {
        c.state = "flee";
        c.timer = 3;
        this.cops.splice(this.cops.indexOf(c), 1);
      }
    }

    for (const u of this.units) {
      const v = u.ent.physics!;
      const pos = u.ent.position;
      const dist = pos.distanceTo(player);
      if (wanted.level > 0 && dist < 85 && this.canSee(pos, player)) res.seen = true;

      // drive
      let throttle = 0, steer = 0, brake = false;
      if (wanted.level > 0) {
        u.repath -= dt;
        if (u.repath <= 0) {
          u.repath = 2;
          const a = this.city.graph.nearestNode(pos.x, pos.z);
          const b = this.city.graph.nearestNode(player.x, player.z);
          u.path = this.city.graph.path(a, b, 8000, true);
          u.wp = 1;
        }
        let tx = player.x, tz = player.z;
        let turnAhead = 0;
        if (dist > 35 && u.path.length > u.wp) {
          const g = this.city.graph;
          // skip waypoints we've already passed (closest-ahead)
          while (u.wp < u.path.length - 1 && Math.hypot(g.nodes[u.path[u.wp]].x - pos.x, g.nodes[u.path[u.wp]].z - pos.z) < 9) u.wp++;
          const n = g.nodes[u.path[u.wp]];
          tx = n.x;
          tz = n.z;
          const nn = u.path[u.wp + 1] !== undefined ? g.nodes[u.path[u.wp + 1]] : null;
          if (nn) {
            const a1 = Math.atan2(n.x - pos.x, n.z - pos.z), a2 = Math.atan2(nn.x - n.x, nn.z - n.z);
            let d = Math.abs(a2 - a1) % (Math.PI * 2);
            if (d > Math.PI) d = Math.PI * 2 - d;
            const wd = Math.hypot(n.x - pos.x, n.z - pos.z);
            if (wd < 30) turnAhead = d;
          }
        }
        const f = u.ent.forward(new THREE.Vector3());
        const dx = tx - pos.x, dz = tz - pos.z;
        const dl = Math.hypot(dx, dz) || 1;
        const s = (f.x * dz - f.z * dx) / dl;
        const c = (f.x * dx + f.z * dz) / dl;
        const ang = Math.atan2(s, c);
        steer = THREE.MathUtils.clamp(ang * 2, -1, 1);
        // speed control: fast on straights, slow for corners and when close
        let want = 95 - Math.min(1, turnAhead / 1.2) * 60 - Math.min(1, Math.abs(ang) / 0.9) * 55;
        if (dist < 40) want = Math.min(want, 25 + dist);
        want = Math.max(18, want);
        const kmh = v.speedKmh;
        throttle = kmh < want ? 1 : 0;
        if (Math.abs(ang) > 1.6) throttle = 0.5;
        brake = kmh > want + 12;
        if (!playerVehicle && dist < 14) {
          throttle = 0;
          brake = true;
        }

        // unstick
        if (throttle > 0 && v.speedKmh < 2) u.stuck += dt;
        else u.stuck = Math.max(0, u.stuck - dt);
        if (u.stuck > 1.8) {
          u.reverse = 1.4;
          u.stuck = 0;
        }
        if (u.reverse > 0) {
          u.reverse -= dt;
          throttle = -1;
          steer = -steer;
          brake = false;
        }
        // flip back if rolled
        const up = new THREE.Vector3(0, 1, 0).applyQuaternion(u.ent.model.root.quaternion);
        if (up.y < 0.3) v.reset();
      } else {
        throttle = 0.5;
      }
      u.input = { throttle, steer, brake, reset: false };

      // dismount when the player is on foot nearby
      if (!playerVehicle && wanted.level > 0 && dist < 26 && !u.dismounted && v.speedKmh < 10) {
        u.dismounted = true;
        const out = u.ent.model.root.localToWorld(u.ent.model.exitSide.clone());
        this.cops.push(this.peds.spawnCop(out));
        this.audio.horn("police", dist);
      }

      // gunfire at 3+ stars
      u.shotCD -= dt;
      if (wanted.level >= 3 && dist < 45 && u.shotCD <= 0 && this.canSee(pos, player)) {
        u.shotCD = 1.1 - wanted.level * 0.12 + Math.random() * 0.5;
        this.audio.gunshot(dist);
        res.shots.push(pos.clone().setY(1.6));
        if (Math.random() < 0.55) {
          if (playerVehicle) res.vehicleDamage += 30;
          else res.damage += 6 + wanted.level;
        }
      }

      // ramming / boxing in a slow player vehicle
      if (playerVehicle && dist < 7.5 && (playerVehicle.physics?.speedKmh ?? 0) < 4) res.bust = true;
      u.ent.sync(dt, brake, night);
    }

    // on-foot cops
    for (const c of [...this.cops]) {
      if (!this.peds.peds.includes(c)) {
        this.cops.splice(this.cops.indexOf(c), 1);
        continue;
      }
      if (wanted.level > 0 && c.pos.distanceTo(player) < 40 && this.canSee(c.pos, player)) res.seen = true;
      if (c.state === "knocked") continue;
      c.state = "chase";
    }
    for (const e of this.peds.events) if (e.type === "arrestTouch" && wanted.level > 0) res.bust = true;
    return res;
  }

  /** Apply stored driving input; call once per fixed physics step. */
  stepPhysics(dt: number): void {
    for (const u of this.units) u.ent.physics?.update(dt, u.input);
  }

  /** The player steals a police car: it stops being an AI unit. */
  release(ent: VehicleEntity): boolean {
    const i = this.units.findIndex((u) => u.ent === ent);
    if (i < 0) return false;
    this.units.splice(i, 1);
    ent.setDriver(null);
    return true;
  }

  nearestUnit(pos: THREE.Vector3, maxDist: number): VehicleEntity | null {
    let best: VehicleEntity | null = null, bd = maxDist;
    for (const u of this.units) {
      const d = u.ent.position.distanceTo(pos);
      if (d < bd) {
        bd = d;
        best = u.ent;
      }
    }
    return best;
  }

  get sirenLevel(): number {
    return this.units.length ? 1 : 0;
  }
}
