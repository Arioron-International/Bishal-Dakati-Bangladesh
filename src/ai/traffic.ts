import * as THREE from "three";
import type RAPIER from "@dimforge/rapier3d-compat";
import type { PhysicsWorld } from "../physics/world";
import { isPedal, SPECS, yawQuat, type VehicleKind } from "../physics/vehicle";
import type { City, Signal } from "../world/city";
import { MAJOR_TYPES, type GEdge } from "../world/roadgraph";
import { VehicleEntity } from "../entities/vehicles";
import { Character, randomLook } from "../entities/character";
import { lerpAngle } from "../entities/player";
import type { Audio } from "../core/audio";
import type { BarkKind } from "../content/barks";

export interface TrafficCar {
  ent: VehicleEntity;
  body: RAPIER.RigidBody;
  edge: GEdge;
  t: number;
  speed: number;
  cruise: number;
  offset: number;
  reckless: boolean;
  blocked: number;
  honkCD: number;
  stunned: number;
  yaw: number;
  ride: number;
}

export interface Obstacle {
  x: number;
  z: number;
  r: number;
}

const DAY_MIX: [VehicleKind, number][] = [
  ["rickshaw", 30], ["cng", 24], ["sedan", 16], ["motorbike", 14], ["bus", 12], ["microbus", 10], ["easy_bike", 8], ["rickshaw_van", 6], ["police", 3], ["truck", 1],
];
const NIGHT_MIX: [VehicleKind, number][] = [
  ["rickshaw", 18], ["cng", 20], ["sedan", 14], ["motorbike", 8], ["bus", 8], ["microbus", 8], ["rickshaw_van", 8], ["easy_bike", 5], ["police", 4], ["truck", 22],
];
/** Lanes and gullies are rickshaw and easy-bike country, with a few CNGs, bikes and cars squeezing through. */
const LANE_MIX: [VehicleKind, number][] = [["rickshaw", 46], ["cng", 16], ["easy_bike", 14], ["motorbike", 10], ["rickshaw_van", 6], ["sedan", 4], ["microbus", 3], ["police", 1]];
const CRUISE: Partial<Record<VehicleKind, number>> = { rickshaw: 4.2, rickshaw_van: 3.6, easy_bike: 6.5, cng: 10, bus: 11, truck: 12 };
const NO_RICKSHAW = new Set(["trunk", "motorway", "trunk_link", "motorway_link", "primary"]);

export class Traffic {
  readonly cars: TrafficCar[] = [];
  target = 65;
  onBark: ((kind: BarkKind, pos: THREE.Vector3) => void) | null = null;
  private readonly signalAt = new Map<number, Signal>();
  private readonly grid = new Map<string, TrafficCar[]>();
  private readonly rnd = Math.random;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly phys: PhysicsWorld,
    private readonly city: City,
    private readonly audio: Audio,
  ) {
    for (const s of city.signals) this.signalAt.set(s.node, s);
  }

  private allowed(kind: VehicleKind) {
    const roads = this.city.data.roads;
    return (e: GEdge) => {
      const t = roads[e.road].t;
      if (isPedal(kind) || kind === "easy_bike") return !NO_RICKSHAW.has(t);
      if (kind === "bus" || kind === "truck") return t !== "service" && t !== "living_street" && t !== "residential";
      return t !== "service" || kind === "cng" || kind === "motorbike";
    };
  }

  private pickKind(night: boolean, lane = false): VehicleKind {
    const mix = lane ? LANE_MIX : night ? NIGHT_MIX : DAY_MIX;
    let r = this.rnd() * mix.reduce((a, [, w]) => a + w, 0);
    for (const [k, w] of mix) {
      r -= w;
      if (r <= 0) return k;
    }
    return "cng";
  }

  spawn(near: THREE.Vector3, night: boolean, minD = 90, maxD = 260): TrafficCar | null {
    const ang = this.rnd() * Math.PI * 2;
    const d = minD + this.rnd() * (maxD - minD);
    const px = near.x + Math.cos(ang) * d, pz = near.z + Math.sin(ang) * d;
    // Most of Dhaka's traffic is on its main roads, but lanes outnumber them fifteen to one, so a
    // uniformly random spot almost always lands in a lane: send about four spawns in five to a main road.
    // Deep in Old Dhaka there may be no main road in reach; those spawns go to the lanes instead.
    const roads = this.city.data.roads;
    let kind = this.pickKind(night);
    let main = this.rnd() < 0.78;
    let hit = main ? this.city.graph.nearestEdge(px, pz, (e: GEdge) => this.allowed(kind)(e) && MAJOR_TYPES.has(roads[e.road].t), 3) : null;
    if (!hit || hit.dist > 90) {
      main = false;
      kind = this.pickKind(night, true);
      const allowed = this.allowed(kind);
      hit = this.city.graph.nearestEdge(px, pz, (e: GEdge) => allowed(e) && !MAJOR_TYPES.has(roads[e.road].t), 2);
    }
    if (!hit || hit.dist > (main ? 90 : 40) || Math.hypot(hit.x - near.x, hit.z - near.z) < 25) return null;
    if (this.cars.some((c) => Math.abs(c.ent.position.x - hit.x) < 9 && Math.abs(c.ent.position.z - hit.z) < 9)) return null;
    const spec = SPECS[kind];
    const ent = new VehicleEntity(spec, this.scene);
    ent.setDriver(isPedal(kind) ? "rickshawalla" : kind === "police" ? "police" : "driver");
    this.addPassengers(ent, kind);
    const [hx, hy, hz] = spec.halfExtents;
    const ride = hy - 0.1 + spec.suspensionRest + spec.wheelRadius;
    const body = this.phys.world.createRigidBody(this.phys.rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(hit.x, ride + hit.y, hit.z));
    this.phys.world.createCollider(this.phys.rapier.ColliderDesc.cuboid(hx, hy, hz), body);
    const road = this.city.data.roads[hit.edge.road];
    const half = hit.edge.width / 2;
    // Bangladesh drives on the LEFT; one-ways use the whole carriageway
    const offset = road.o
      ? (this.rnd() - 0.5) * Math.max(0, hit.edge.width - hx * 2 - 0.6)
      : Math.max(0.3, isPedal(kind) || kind === "easy_bike" ? half - hx - 0.2 : Math.min(half - hx - 0.4, half / 2 + 0.3));
    const car: TrafficCar = {
      ent, body, edge: hit.edge, t: hit.t, speed: 0,
      cruise: Math.min(hit.edge.speed, CRUISE[kind] ?? 99) * (0.8 + this.rnd() * 0.4),
      offset, reckless: this.rnd() < 0.4, blocked: 0, honkCD: this.rnd() * 4, stunned: 0,
      yaw: Math.atan2(-hit.edge.dx, -hit.edge.dz), ride,
    };
    car.speed = car.cruise * 0.6;
    this.cars.push(car);
    this.place(car, 0);
    return car;
  }

  private addPassengers(ent: VehicleEntity, kind: VehicleKind): void {
    const add = (role: "civilian" | "busHelper", x: number, y: number, z: number, pose: "sit" | "wave") => {
      const c = new Character(randomLook(role));
      c.pose = pose;
      c.passenger = true;
      c.root.position.set(x, y, z);
      if (pose === "wave") c.root.rotation.y = Math.PI / 2;
      ent.model.root.add(c.root);
      ent.passengers.push(c);
    };
    const bottom = -SPECS[kind].halfExtents[1];
    if (kind === "rickshaw") {
      const n = this.rnd() < 0.7 ? (this.rnd() < 0.5 ? 1 : 2) : 0;
      for (let i = 0; i < n; i++) add("civilian", n === 1 ? 0 : i ? 0.25 : -0.25, bottom + 0.42, 0.5, "sit");
    } else if (kind === "cng" && this.rnd() < 0.6) {
      add("civilian", this.rnd() < 0.5 ? -0.3 : 0.3, bottom + 0.48, 0.75, "sit");
    } else if (kind === "easy_bike") {
      // up to four on the two benches: the back bench faces forward, the front one faces back
      const n = this.rnd() < 0.75 ? 1 + Math.floor(this.rnd() * 4) : 0;
      const seats: [number, number, boolean][] = [[-0.25, 1.12, false], [0.25, 1.12, false], [-0.25, 0.03, true], [0.25, 0.03, true]];
      for (let i = 0; i < n; i++) {
        const [x, z, back] = seats[i];
        add("civilian", x, bottom - 0.01, z, "sit");
        if (back) ent.passengers[ent.passengers.length - 1].root.rotation.y = Math.PI;
      }
    } else if (kind === "bus" && this.rnd() < 0.8) {
      add("busHelper", -1.45, bottom + 0.25, -3.7, "wave"); // helper hanging off the door
    }
  }

  private place(car: TrafficCar, dt: number): void {
    const { edge } = car;
    const A = this.city.graph.nodes[edge.a];
    const lx = edge.dz, lz = -edge.dx;
    const x = A.x + edge.dx * car.t + lx * car.offset;
    const z = A.z + edge.dz * car.t + lz * car.offset;
    const target = Math.atan2(-edge.dx, -edge.dz);
    car.yaw = dt > 0 ? lerpAngle(car.yaw, target, Math.min(1, dt * 5)) : target;
    const q = yawQuat(car.yaw);
    const y = car.ride + this.city.graph.heightOn(edge, car.t);
    car.body.setNextKinematicTranslation({ x, y, z });
    car.body.setNextKinematicRotation(q);
    car.ent.model.root.position.set(x, y, z);
    car.ent.model.root.quaternion.set(q.x, q.y, q.z, q.w);
  }

  remove(car: TrafficCar, keepModel = false): void {
    const i = this.cars.indexOf(car);
    if (i >= 0) this.cars.splice(i, 1);
    this.phys.world.removeRigidBody(car.body);
    if (!keepModel) car.ent.dispose(this.scene);
  }

  /** Hand a traffic vehicle over to physics (carjacking). */
  takeOver(car: TrafficCar): VehicleEntity {
    this.remove(car, true);
    for (const p of car.ent.passengers) car.ent.model.root.remove(p.root);
    car.ent.passengers = [];
    return car.ent;
  }

  nearest(pos: THREE.Vector3, maxDist: number): TrafficCar | null {
    let best: TrafficCar | null = null;
    let bd = maxDist;
    for (const c of this.cars) {
      const d = c.ent.position.distanceTo(pos);
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    return best;
  }

  clear(): void {
    for (const c of [...this.cars]) this.remove(c);
  }

  update(dt: number, player: THREE.Vector3, obstacles: Obstacle[], night: number, density: number): void {
    const target = Math.round(this.target * density);
    for (const c of [...this.cars]) if (c.ent.position.distanceTo(player) > 330) this.remove(c);
    let tries = 4;
    while (this.cars.length < target && tries-- > 0) this.spawn(player, night > 0.5, this.cars.length < target / 2 ? 40 : 90);

    this.grid.clear();
    for (const c of this.cars) {
      const k = `${Math.floor(c.ent.position.x / 25)},${Math.floor(c.ent.position.z / 25)}`;
      let l = this.grid.get(k);
      if (!l) this.grid.set(k, (l = []));
      l.push(c);
    }

    const graph = this.city.graph;
    for (const car of [...this.cars]) {
      const { edge } = car;
      const pos = car.ent.position;
      const spec = car.ent.spec;
      const hz = spec.halfExtents[2], hx = spec.halfExtents[0];
      let want = car.cruise;
      const look = 5 + car.speed * 1.4 + hz;

      if (car.stunned > 0) {
        car.stunned -= dt;
        want = 0;
      }

      const cx = Math.floor(pos.x / 25), cz = Math.floor(pos.z / 25);
      const fwdX = -Math.sin(car.yaw), fwdZ = -Math.cos(car.yaw);
      const consider = (ox: number, oz: number, r: number) => {
        const rx = ox - pos.x, rz = oz - pos.z;
        const along = rx * fwdX + rz * fwdZ;
        if (along <= 0 || along > look + r) return;
        const lat = Math.abs(rx * fwdZ - rz * fwdX);
        if (lat > hx + r + 0.6) return;
        const gap = Math.max(0, along - hz - r - 1.5);
        want = Math.min(want, gap < 0.5 ? 0 : car.cruise * Math.min(1, gap / look) * 1.2);
      };
      for (let i = -1; i <= 1; i++)
        for (let j = -1; j <= 1; j++) {
          const l = this.grid.get(`${cx + i},${cz + j}`);
          if (!l) continue;
          for (const o of l) if (o !== car) consider(o.ent.position.x, o.ent.position.z, o.ent.spec.halfExtents[2] * 0.8);
        }
      for (const o of obstacles) consider(o.x, o.z, o.r);

      // traffic lights (plenty of drivers ignore them — this is Dhaka)
      const sig = this.signalAt.get(edge.b);
      if (sig && !car.reckless) {
        const toEnd = edge.len - car.t;
        const ew = Math.abs(edge.dx) > Math.abs(edge.dz);
        const green = this.city.signalGreenEW(sig) === ew;
        if (!green && toEnd < 22 && toEnd > 7) want = Math.min(want, Math.max(0, (toEnd - 9) * 0.8));
      }

      const acc = want > car.speed ? 2.5 : 7;
      car.speed += Math.sign(want - car.speed) * Math.min(Math.abs(want - car.speed), acc * dt);
      if (want < car.cruise * 0.3 && car.speed < 1) car.blocked += dt;
      else car.blocked = Math.max(0, car.blocked - dt * 2);

      // the honking never stops
      car.honkCD -= dt;
      const dPlayer = pos.distanceTo(player);
      if (car.honkCD <= 0 && dPlayer < 110) {
        if (car.blocked > 1.0 || this.rnd() < 0.08) {
          this.audio.horn(spec.kind, dPlayer, car.blocked > 3);
          car.honkCD = 1.5 + this.rnd() * 4;
          if (car.blocked > 2 && dPlayer < 15 && this.onBark && this.rnd() < 0.3) this.onBark("honked", pos);
        } else car.honkCD = 1 + this.rnd() * 2;
      }
      if (spec.kind === "bus" && car.ent.passengers.length && dPlayer < 18 && this.rnd() < dt * 0.15 && this.onBark) this.onBark("busHelper", pos);

      car.t += car.speed * dt;
      let guard = 4;
      let gone = false;
      while (car.t >= car.edge.len && guard-- > 0) {
        car.t -= car.edge.len;
        const next = graph.nextEdge(car.edge.b, car.edge, this.rnd, this.allowed(spec.kind));
        if (!next) {
          this.remove(car);
          gone = true;
          break;
        }
        car.edge = next;
      }
      if (gone) continue;
      car.ent.spinWheels(car.speed * dt);
      this.place(car, dt);
      const close = dPlayer < 75;
      // a far-off car hides its driver behind glass; a bike without its rider would be riding itself
      if (car.ent.driver) car.ent.driver.root.visible = close || !!car.ent.spec.bike;
      for (const c of car.ent.passengers) {
        c.root.visible = close;
        if (close) c.update(dt);
      }
      car.ent.sync(dt, want < car.speed - 0.5, night);
    }
  }
}
