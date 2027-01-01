import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { CHANDA_SHOPS, FARE_LEGS, HEIST, MISSIONS, PURSUIT } from "../src/game/missions";
import {
  blockedBy, noticeRate, Ride, TIPOFF_WARNING, type ActorOptions, type MissionHost, type MissionResult, type MissionScript, type Spot,
} from "../src/game/mission-kit";
import {
  BUS_BONUS, BUS_ROUTE, busLimit, busTakings, deliveryLimit, deliveryPay, DELIVERIES, GANG, NIGHT, PARCEL_GAP, TURF_AMBUSH, TURF_SHOPS,
} from "../src/game/missions-late";
import { SPOTS } from "../src/world/places";
import { RoadGraph, type RoadIn } from "../src/world/roadgraph";
import { kerbLane, kerbside } from "../src/world/roadside";

interface Tile { buildings: { p: number[]; n?: string }[]; stops?: [number, number, string, string][] }
const index = Object.values(import.meta.glob<{ roads: RoadIn[]; rails: { t: string; p: number[]; e?: number[] }[]; tile: number }>("../public/world/dhaka/index.json", { eager: true, import: "default" }))[0];
const tiles = import.meta.glob<Tile>("../public/world/dhaka/t/*.json", { eager: true, import: "default" });
const graph = new RoadGraph(index.roads, index.rails);

const mission = (id: string) => MISSIONS.find((m) => m.id === id)!;

class FakeActor {
  readonly pos: THREE.Vector3;
  yaw: number;
  down = false;
  alert = 0;
  state = "idle";
  constructor(readonly o: ActorOptions) {
    this.pos = new THREE.Vector3(o.at.x, 0, o.at.z);
    this.yaw = o.at.yaw;
  }
  walkTo(p: Spot) { this.pos.set(p.x, 0, p.z); return true; }
  fight() { this.state = "fight"; }
  leave() { this.state = "leave"; }
  remove() { this.state = "removed"; }
}

/** A stand-in for Game on the real road graph: tests move the player and read back what happened. */
function makeHost(kind = "cng") {
  const make = (k: string) => ({ spec: { kind: k, halfExtents: [0.92, 0.7, 2.3] }, physics: { speedKmh: 0 }, health: 1000, position: new THREE.Vector3(), yaw: 0 });
  const own = make(kind);
  const h = {
    pos: new THREE.Vector3(), vehicle: null as ReturnType<typeof make> | null, own, parked: null as ReturnType<typeof make> | null,
    wanted: 0, money: 0, helps: [] as string[], said: [] as string[], objective: "", timer: null as number | null,
    gauge: null as [string, number] | null, hour: null as number | null, wall: false,
    actors: [] as FakeActor[], props: [] as { kind: string; state: string }[], companions: 0,
  };
  const host = {
    get playerPos() { return h.pos; },
    get playerVehicle() { return h.vehicle; },
    get wantedLevel() { return h.wanted; },
    who: "mushfiq",
    setWanted: (n: number) => { h.wanted = Math.max(h.wanted, n); },
    say: (_w: string, bn: string, en: string) => { expect(bn).toMatch(/[ঀ-৿]/); h.said.push(en); },
    help: (s: string) => { h.helps.push(s); },
    objective: (s: string | null) => { h.objective = s ?? ""; },
    marker: () => {}, gps: () => {}, sound: () => {}, titleCard: () => {},
    timer: (s: number | null) => { h.timer = s; },
    gauge: (label: string | null, v = 0) => { h.gauge = label === null ? null : [label, v]; },
    setClock: (hour: number) => { h.hour = hour; },
    spawnVehicle: make,
    parkVehicle: (k: string, at: Spot & { yaw: number }) => {
      h.parked = make(k);
      h.parked.position.set(at.x, 0, at.z);
      h.parked.yaw = at.yaw;
      return h.parked;
    },
    doorway: (v: { position: THREE.Vector3 }) => ({ x: v.position.x - 1.5, z: v.position.z }),
    kerb: (p: Spot, along = 0) => kerbside(graph, p, along),
    lane: (p: Spot, half = 1) => kerbLane(graph, p, half),
    canSee: () => !h.wall,
    actor: (o: ActorOptions) => { const a = new FakeActor(o); h.actors.push(a); return a; },
    prop: (kind: string) => {
      const p = { kind, state: "new" };
      h.props.push(p);
      return { place: () => { p.state = "ground"; }, carry: () => { p.state = "carried"; }, remove: () => { p.state = "removed"; } };
    },
    spawnCompanion: () => { h.companions++; return {}; },
    companionHangOn: () => {}, companionBoard: () => {},
    companionAlight: () => { h.companions--; },
    removeCompanion: () => { h.companions--; },
    addMoney: (n: number) => { h.money += n; },
  };
  /** On foot, or in a vehicle (which moves too). */
  const go = (p: Spot, v: ReturnType<typeof make> | null = null, kmh = 0) => {
    h.vehicle = v;
    h.pos.set(p.x, 0, p.z);
    if (v) {
      v.position.set(p.x, 0, p.z);
      v.physics.speedKmh = kmh;
    }
  };
  return { h, host: host as unknown as MissionHost, go };
}

function run(script: MissionScript, host: MissionHost, secs: number, dt = 0.1): MissionResult {
  let r: MissionResult = "running";
  for (let t = 0; t < secs && r === "running"; t += dt) r = script.update(dt, host);
  return r;
}

const far = { x: -5000, z: -5000 };

describe("story order", () => {
  it("has nine missions with unique ids, numbered in order", () => {
    expect(MISSIONS.map((m) => m.id)).toEqual(["late", "chanda", "heist", "fare", "pursuit", "parcels", "gatelock", "turf", "night"]);
    MISSIONS.forEach((m, i) => {
      const { host } = makeHost();
      let card = "";
      (host as unknown as { titleCard: (a: string) => void }).titleCard = (a) => { card = a; };
      m.create().update(0.1, host);
      expect(card, m.id).toBe(`MISSION ${i + 1}`);
    });
  });
});

describe("real map data", () => {
  // Flyovers and the metro stand on piers every 32 m somewhere along their centre lines (elevatedDeck in
  // city.ts), so anywhere on such a line that is high enough may have a pier on it.
  const pierLines = new Map<string, [number, number, number][]>();
  const addPiers = (p: number[], e: number[] | undefined, thick: number, half: number) => {
    for (let i = 0; e && i + 3 < p.length; i += 2) {
      const len = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]);
      for (let s = 0; s < len; s += 2) {
        const f = s / len;
        if (e[i / 2] + (e[i / 2 + 1] - e[i / 2]) * f - thick <= 2.6) continue;
        const x = p[i] + (p[i + 2] - p[i]) * f, z = p[i + 1] + (p[i + 3] - p[i + 1]) * f;
        const k = `${Math.floor(x / 20)},${Math.floor(z / 20)}`;
        pierLines.set(k, [...(pierLines.get(k) ?? []), [x, z, half]]);
      }
    }
  };
  for (const r of index.roads) addPiers(r.p, r.e, 1.1, Math.min(2.2, 1 + r.w * 0.06) / 2);
  for (const r of index.rails) addPiers(r.p, r.e, 1.6, 0.67);
  const pierNear = (p: Spot, margin: number): boolean => {
    const cx = Math.floor(p.x / 20), cz = Math.floor(p.z / 20);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++)
      for (const [x, z, half] of pierLines.get(`${cx + i},${cz + j}`) ?? []) if (Math.hypot(x - p.x, z - p.z) < half + margin) return true;
    return false;
  };

  it("finds the piers that stand in Kazi Nazrul Islam Avenue at Farmgate", () => {
    expect(pierLines.size).toBeGreaterThan(500);
    expect(pierNear({ x: -284.5, z: -1510 }, 0.5)).toBe(true); // a pier the bus hit in the game
  });

  it("never asks the bus for a turn it can't make", () => {
    for (let i = 1; i < BUS_ROUTE.length; i++) {
      const from = kerbLane(graph, BUS_ROUTE[i - 1].at, 1.25), to = kerbLane(graph, BUS_ROUTE[i].at, 1.25);
      const { ids } = graph.drive(from, { x: -Math.sin(from.yaw), z: -Math.cos(from.yaw) }, to)!;
      const pts = [from, ...ids.map((id) => graph.nodes[id]), to];
      const legs: { at: number; heading: number }[] = [];
      let run = 0;
      for (let k = 1; k < pts.length; k++) {
        const dx = pts[k].x - pts[k - 1].x, dz = pts[k].z - pts[k - 1].z, len = Math.hypot(dx, dz);
        if (len < 0.5) continue;
        legs.push({ at: run, heading: Math.atan2(dx, dz) });
        run += len;
      }
      // the most the heading changes over any 30 m, about three bus lengths: a U-turn is 180
      let worst = 0;
      for (let a = 1; a < legs.length; a++) {
        let sum = 0;
        for (let b = a; b < legs.length && legs[b].at - legs[a].at <= 30; b++) {
          const d = legs[b].heading - legs[b - 1].heading;
          sum += Math.atan2(Math.sin(d), Math.cos(d));
          worst = Math.max(worst, Math.abs(sum));
        }
      }
      expect((worst * 180) / Math.PI, `sharpest turn on the way to ${BUS_ROUTE[i].en}`).toBeLessThan(100);
    }
  });

  it("parks the cash van in a lane of a real street, clear of buildings and piers, with a way out", () => {
    const berth = kerbLane(graph, HEIST.van, 0.92);
    const hit = graph.nearestEdge(berth.x, berth.z, (e) => !e.elev && e.width >= 5)!;
    expect(hit.dist + 0.92, "inside the carriageway").toBeLessThanOrEqual(hit.edge.width / 2);
    expect(["trunk", "primary", "secondary"]).toContain(graph.roads[hit.edge.road].t);
    const f = { x: -Math.sin(berth.yaw), z: -Math.cos(berth.yaw) };
    for (const a of [-2.6, 0, 2.6]) expect(pierNear({ x: berth.x + f.x * a, z: berth.z + f.z * a }, 1.2), "a pier in the van").toBe(false);
    expect(Math.hypot(berth.x - SPOTS.bank.x, berth.z - SPOTS.bank.z), "near the bank").toBeLessThan(120);
    expect(graph.drive({ ...berth, y: 0 }, f, NIGHT.garage), "a road to the garage").not.toBeNull();
  });

  it("keeps every driving mission's lane clear of rows of piers", () => {
    const trips: [string, Spot, Spot][] = [
      ...FARE_LEGS.map((l): [string, Spot, Spot] => [`fare to ${l.toName.en}`, l.from, l.to]),
      ...DELIVERIES.map((d): [string, Spot, Spot] => [`parcel to ${d.toName.en}`, d.from, d.to]),
      ["pursuit", PURSUIT.pickup, PURSUIT.dropoff], ["night van", NIGHT.van, NIGHT.garage],
    ];
    for (const [name, a, b] of trips) {
      const from = kerbLane(graph, a, 0.9);
      const { ids } = graph.drive(from, { x: -Math.sin(from.yaw), z: -Math.cos(from.yaw) }, kerbLane(graph, b, 0.9))!;
      let blocked = 0;
      for (let k = 1; k < ids.length; k++) {
        const e = graph.nodes[ids[k - 1]].out.map((id) => graph.edges[id]).find((x) => x.b === ids[k])!;
        if (e.elev) continue;
        const A = graph.nodes[e.a], lane = e.width * (graph.roads[e.road].o ? 0.15 : 0.24);
        for (let t = 0; t < e.len; t += 2)
          if (pierNear({ x: A.x + e.dx * t + e.dz * lane, z: A.z + e.dz * t - e.dx * lane }, 0.9)) blocked += 2;
      }
      expect(blocked, `metres of pier line in the lane: ${name}`).toBeLessThan(24); // a few short crossings
    }
  }, 30_000); // routes across the whole city: slow when the suite runs in parallel

  it("keeps the bus's lane, bays and queues clear of piers", () => {
    for (const s of BUS_ROUTE) {
      expect(pierNear(kerbLane(graph, s.at, 1.25), 2.5), `${s.en} bay`).toBe(false);
      for (const o of [-1.5, -0.5, 0.5, 1.5]) expect(pierNear(kerbside(graph, s.at, o), 1), `${s.en} queue`).toBe(false);
    }
    for (let i = 1; i < BUS_ROUTE.length; i++) {
      const from = kerbLane(graph, BUS_ROUTE[i - 1].at, 1.25);
      const { ids } = graph.drive(from, { x: -Math.sin(from.yaw), z: -Math.cos(from.yaw) }, kerbLane(graph, BUS_ROUTE[i].at, 1.25))!;
      let blocked = 0;
      for (let k = 1; k < ids.length; k++) {
        const e = graph.nodes[ids[k - 1]].out.map((id) => graph.edges[id]).find((x) => x.b === ids[k])!;
        if (e.elev) continue;
        const A = graph.nodes[e.a], lane = e.width * (graph.roads[e.road].o ? 0.15 : 0.24);
        for (let t = 0; t < e.len; t += 2)
          if (pierNear({ x: A.x + e.dx * t + e.dz * lane, z: A.z + e.dz * t - e.dx * lane }, 1.25)) blocked += 2;
      }
      // a line crossing overhead takes a few metres of road; running along the lane takes hundreds
      expect(blocked, `metres of pier line in the lane to ${BUS_ROUTE[i].en}`).toBeLessThan(16);
    }
  });
  /** Legal driving distance: one-ways obeyed. */
  function drive(a: Spot, b: Spot, half = 1): { metres: number; elevated: number } {
    // exactly what the in-game GPS does, from one kerbside to the other
    const from = kerbLane(graph, a, half);
    const r = graph.drive(from, { x: -Math.sin(from.yaw), z: -Math.cos(from.yaw) }, kerbLane(graph, b, half))!;
    expect(r.ids.length).toBeGreaterThan(1);
    let elevated = 0;
    for (let i = 1; i < r.ids.length; i++) {
      const A = graph.nodes[r.ids[i - 1]], B = graph.nodes[r.ids[i]];
      if (Math.max(A.y, B.y) > 0.5) elevated += Math.hypot(A.x - B.x, A.z - B.z);
    }
    return { metres: r.metres, elevated };
  }
  const legs: [string, Spot, Spot, number][] = [
    ...FARE_LEGS.map((l): [string, Spot, Spot, number] => [`fare to ${l.toName.en}`, l.from, l.to, l.drive]),
    ["pursuit", PURSUIT.pickup, PURSUIT.dropoff, PURSUIT.drive],
    ...DELIVERIES.map((d): [string, Spot, Spot, number] => [`parcel to ${d.toName.en}`, d.from, d.to, d.drive]),
    ...BUS_ROUTE.slice(1).map((s, i): [string, Spot, Spot, number] => [`bus to ${s.en}`, BUS_ROUTE[i].at, s.at, s.drive]),
    ["night van", NIGHT.van, NIGHT.garage, NIGHT.drive],
  ];
  it.each(legs)("%s: the stated driving distance is right", (_n, a, b, stated) => {
    const { metres } = drive(a, b);
    expect(Math.abs(metres - stated) / metres).toBeLessThan(0.1);
  });

  it("leaves every bus stop on the road ahead, never sent back or down the slip road beside it", () => {
    for (let i = 1; i < BUS_ROUTE.length; i++) {
      const bay = kerbLane(graph, BUS_ROUTE[i - 1].at, 1.25);
      const f = { x: -Math.sin(bay.yaw), z: -Math.cos(bay.yaw) };
      const first = graph.nodes[graph.drive(bay, f, kerbLane(graph, BUS_ROUTE[i].at, 1.25))!.ids[0]];
      expect((first.x - bay.x) * f.x + (first.z - bay.z) * f.z, `leaving ${BUS_ROUTE[i - 1].en}`).toBeGreaterThan(0);
    }
  });

  it("never sends the bus, a fare, a delivery, the pursuit or the night van down a narrow two-way lane", () => {
    const check = (name: string, a: Spot, b: Spot, half: number) => {
      const from = kerbLane(graph, a, half);
      const { ids } = graph.drive(from, { x: -Math.sin(from.yaw), z: -Math.cos(from.yaw) }, kerbLane(graph, b, half))!;
      for (let i = 1; i < ids.length; i++) {
        const e = graph.nodes[ids[i - 1]].out.map((id) => graph.edges[id]).find((x) => x.b === ids[i])!;
        expect(e.width < 6 && !graph.roads[e.road].o, `${name}: ${graph.roads[e.road].n || graph.roads[e.road].t}, ${e.width} m wide`).toBe(false);
      }
    };
    for (let i = 1; i < BUS_ROUTE.length; i++) check(`bus to ${BUS_ROUTE[i].en}`, BUS_ROUTE[i - 1].at, BUS_ROUTE[i].at, 1.25);
    for (const d of DELIVERIES) check(`parcel to ${d.toName.en}`, d.from, d.to, 0.9);
    for (const l of FARE_LEGS) check(`fare to ${l.toName.en}`, l.from, l.to, 0.7);
    check("pursuit", PURSUIT.pickup, PURSUIT.dropoff, 0.9);
    check("night van", NIGHT.van, NIGHT.garage, 0.92);
  });

  it("keeps the bus off flyovers and stops it at real OpenStreetMap bus stops", () => {
    const stops = Object.values(tiles).flatMap((t) => t.stops ?? []);
    for (const s of BUS_ROUTE) expect(stops.some(([x, z]) => Math.hypot(x - s.at.x, z - s.at.z) < 1), s.en).toBe(true);
    for (let i = 1; i < BUS_ROUTE.length; i++) expect(drive(BUS_ROUTE[i - 1].at, BUS_ROUTE[i].at).elevated).toBeLessThan(1);
  });

  it("puts each bus bay in the lane beside its shelter, pointing with the traffic", () => {
    for (const s of BUS_ROUTE) {
      const bay = kerbLane(graph, s.at, 1.25);
      const kerb = kerbside(graph, s.at);
      const hit = graph.nearestEdge(bay.x, bay.z, (e) => !e.elev && e.width >= 5)!;
      expect(hit.dist + 1.25, `${s.en}: inside the road`).toBeLessThanOrEqual(hit.edge.width / 2);
      expect(Math.hypot(bay.x - kerb.x, bay.z - kerb.z), `${s.en}: next to the kerb`).toBeLessThan(3.5);
      // the doors are on the left, so the shelter has to be on the bus's left
      const left = { x: -Math.cos(bay.yaw), z: Math.sin(bay.yaw) };
      expect((kerb.x - bay.x) * left.x + (kerb.z - bay.z) * left.z, `${s.en}: shelter on the left`).toBeGreaterThan(1);
      if (graph.roads[hit.edge.road].o)
        expect(-Math.sin(bay.yaw) * hit.edge.dx - Math.cos(bay.yaw) * hit.edge.dz, `${s.en}: with the traffic`).toBeGreaterThan(0.95);
    }
  });

  // everyone a mission stands on the pavement, including the spread-out ones
  const people: [string, Spot][] = [];
  const add = (name: string, p: Spot, along: number[] = [0]) => along.forEach((a) => people.push([`${name} ${a}`, kerbside(graph, p, a)]));
  for (const l of FARE_LEGS) add(`fare ${l.fromName.en}`, l.from);
  add("Rafiq in Paltan", PURSUIT.pickup);
  for (const d of DELIVERIES) { add(`sender ${d.fromName.en}`, d.from, [0, PARCEL_GAP]); add(`customer ${d.toName.en}`, d.to); }
  for (const s of BUS_ROUTE) add(`queue ${s.en}`, s.at, [-1.5, 0, 1.5]);
  for (const s of TURF_SHOPS) add(`shopkeeper ${s.en}`, s.at);
  for (const s of CHANDA_SHOPS) add(`protection money at ${s.en}`, s, [s.along]);
  add("gang", TURF_AMBUSH.at, [0, -1.7, 2.2, -2.7]);
  add("Rafiq at Sadarghat", SPOTS.sadarghat);
  add("guards", NIGHT.van, [-9, 6, 11]);

  const inside = (p: Spot, poly: number[]): boolean => {
    let r = false;
    for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
      const [xi, zi, xj, zj] = [poly[i], poly[i + 1], poly[j], poly[j + 1]];
      if (zi > p.z !== zj > p.z && p.x < ((xj - xi) * (p.z - zi)) / (zj - zi) + xi) r = !r;
    }
    return r;
  };
  it.each(people)("%s stands on open pavement", (_n, p) => {
    const [ti, tj] = [Math.floor(p.x / index.tile), Math.floor(p.z / index.tile)];
    for (let i = ti - 1; i <= ti + 1; i++) for (let j = tj - 1; j <= tj + 1; j++) {
      const b = tiles[`../public/world/dhaka/t/${i}_${j}.json`]?.buildings.find((q) => inside(p, q.p));
      expect(b, "inside a building").toBeUndefined();
    }
    // every street, not just the one with the nearest centre line: a wide road can reach further
    let gap = Infinity;
    for (const e of graph.edges) {
      if (e.elev || e.width < 5) continue;
      const A = graph.nodes[e.a];
      const t = Math.max(0, Math.min(e.len, (p.x - A.x) * e.dx + (p.z - A.z) * e.dz));
      gap = Math.min(gap, Math.hypot(p.x - A.x - e.dx * t, p.z - A.z - e.dz * t) - e.width / 2);
    }
    expect(gap, "in the road").toBeGreaterThan(0.3);
    expect(pierNear(p, 0.4), "in a flyover or metro pier").toBe(false);
  });
});

describe("mission kit", () => {
  it("Ride: only new damage counts, and repairs do not mend the load", () => {
    const r = new Ride(500);
    const dented = { health: 600 };
    r.update(dented);
    expect(r.condition).toBe(1);
    dented.health = 550;
    expect(r.update(dented)).toBeCloseTo(0.1);
    dented.health = 1000; // repaired
    r.update(dented);
    expect(r.condition).toBeCloseTo(0.9);
    r.update({ health: 200 }); // swapping into a wreck costs nothing
    expect(r.condition).toBeCloseTo(0.9);
    dented.health = 0;
    r.update(dented);
    dented.health = -600;
    r.update(dented);
    expect(r.condition).toBe(0);
  });

  it("noticeRate: needs range and angle, and rises up close", () => {
    const g = { x: 0, z: 0, yaw: 0 }; // facing -z
    expect(noticeRate(g, { x: 0, z: -12 }, 13, 0.6)).toBeGreaterThan(0);
    expect(noticeRate(g, { x: 0, z: -3 }, 13, 0.6)).toBeGreaterThan(noticeRate(g, { x: 0, z: -12 }, 13, 0.6));
    expect(noticeRate(g, { x: 0, z: -14 }, 13, 0.6)).toBe(0);
    expect(noticeRate(g, { x: 0, z: 1 }, 13, 0.6)).toBe(0); // right behind them
    expect(noticeRate(g, { x: 5, z: -1 }, 13, 0.6)).toBe(0);
    expect(noticeRate({ ...g, yaw: Math.PI / 2 }, { x: -5, z: 0 }, 13, 0.6)).toBeGreaterThan(0); // yaw turns left
  });

  it("blockedBy: a van hides you whichever way it points", () => {
    for (const yaw of [0, 0.7, Math.PI / 2, 2.5]) {
      const van = { x: 10, z: 10, yaw, halfW: 0.92, halfL: 2.3 };
      const along = { x: -Math.sin(yaw), z: -Math.cos(yaw) }, across = { x: Math.cos(yaw), z: -Math.sin(yaw) };
      const at = (l: number, s: number) => ({ x: 10 + along.x * l + across.x * s, z: 10 + along.z * l + across.z * s });
      expect(blockedBy(at(0, 4), at(0, -4), van)).toBe(true);
      expect(blockedBy(at(2, 4), at(2, -4), van)).toBe(true); // near the bumper
      expect(blockedBy(at(2.6, 4), at(2.6, -4), van)).toBe(false); // just past it
      expect(blockedBy(at(5, 1.2), at(-5, 1.2), van)).toBe(false); // alongside
      expect(blockedBy(at(0, 4), at(0, 2), van)).toBe(false); // both on the same side
    }
  });
});

describe("Handle With Care", () => {
  const start = (kind = "cng") => {
    const t = makeHost(kind);
    const script = mission("parcels").create();
    t.go(far);
    run(script, t.host, 2);
    return { ...t, script };
  };
  const collect = (t: ReturnType<typeof start>, i: number) => {
    t.go(kerbside(graph, DELIVERIES[i].from, PARCEL_GAP));
    return run(t.script, t.host, 2.5);
  };

  it("carries all three parcels and pays in full for perfect ones", () => {
    const t = start();
    let expected = 0;
    DELIVERIES.forEach((d, i) => {
      collect(t, i);
      expect(t.h.props[i].state).toBe("carried");
      t.go(d.to, t.h.own, 40);
      run(t.script, t.host, 1);
      expect(t.h.gauge).toEqual([expect.any(String), 1]);
      t.go(kerbside(graph, d.to)); // out of the car and over to the customer
      run(t.script, t.host, 0.1);
      expected += deliveryPay(d.drive, 1);
      expect(t.h.money).toBe(expected);
      expect(t.h.props[i].state).toBe("removed");
    });
    expect(run(t.script, t.host, 6)).toBe("passed");
  });

  it("hands the next parcel over from the same person who received the last one", () => {
    const t = start();
    collect(t, 0);
    t.go(kerbside(graph, DELIVERIES[0].to));
    run(t.script, t.host, 0.3);
    expect(t.h.actors).toHaveLength(2); // sender 1, then customer 1 = sender 2
    expect(t.h.props[1].state).toBe("ground"); // and it isn't picked up until you walk over to it
  });

  it("pays less for damage, ignores old dents, and fails when it breaks", () => {
    const t = start();
    t.h.own.health = 500;
    collect(t, 0);
    t.go(far, t.h.own, 40);
    run(t.script, t.host, 0.5);
    expect(t.h.gauge![1]).toBe(1);
    t.h.own.health -= DELIVERIES[0].toughness / 2;
    run(t.script, t.host, 0.5);
    expect(t.h.gauge![1]).toBeCloseTo(0.5);
    t.h.own.health -= DELIVERIES[0].toughness;
    expect(run(t.script, t.host, 0.5)).toEqual({ fail: DELIVERIES[0].ruined });
  });

  it("won't deliver from a vehicle, with the police about, or by bus", () => {
    const t = start();
    collect(t, 0);
    t.go(kerbside(graph, DELIVERIES[0].to), t.h.own);
    run(t.script, t.host, 1);
    expect(t.h.money).toBe(0);
    t.go(kerbside(graph, DELIVERIES[0].to));
    t.h.wanted = 1;
    run(t.script, t.host, 1);
    expect(t.h.money).toBe(0);
    const b = start("bus");
    collect(b, 0);
    b.go(far, b.h.own);
    run(b.script, b.host, 1);
    expect(b.h.objective).toMatch(/won't do/);
  });

  it("fails on time, or if you knock out the customer", () => {
    const t = start();
    collect(t, 0);
    t.go(far, t.h.own);
    expect(run(t.script, t.host, deliveryLimit(DELIVERIES[0].drive) + 2)).toHaveProperty("fail");
    const k = start();
    run(k.script, k.host, 0.2);
    k.h.actors[0].down = true;
    expect(run(k.script, k.host, 0.3)).toEqual({ fail: "You knocked out your own customer." });
  });

  it("has limits a cycle rickshaw can make and pay that rewards care", () => {
    for (const d of DELIVERIES) {
      expect(deliveryLimit(d.drive)).toBeGreaterThan((d.drive / (26 / 3.6)) * 1.1);
      expect(deliveryPay(d.drive, 1)).toBeGreaterThan(deliveryPay(d.drive, 0.94) + 1000);
      expect(deliveryPay(d.drive, 0.9)).toBeGreaterThan(deliveryPay(d.drive, 0.5));
    }
  });
});

describe("Gate Lock Service", () => {
  const start = () => {
    const t = makeHost();
    const script = mission("gatelock").create();
    t.go(far);
    run(script, t.host, 0.3);
    const bus = t.h.parked!;
    t.go(bus.position, bus);
    run(script, t.host, 0.2);
    return { ...t, script, bus };
  };
  const pullIn = (t: ReturnType<typeof start>, i: number, secs = 12) => {
    t.go(kerbLane(graph, BUS_ROUTE[i].at, 1.25), t.bus, 0);
    return run(t.script, t.host, secs);
  };

  it("has as many people getting off as getting on, and never more off than are aboard", () => {
    let aboard = 0;
    for (const s of BUS_ROUTE) {
      expect(s.off).toBeLessThanOrEqual(aboard);
      aboard += s.on - s.off;
    }
    expect(aboard).toBe(0);
  });

  it("runs the whole route, collects every fare and pays the bonus", () => {
    const t = start();
    expect(t.h.companions).toBe(1);
    let expected = 0;
    let r: MissionResult = "running";
    BUS_ROUTE.forEach((s, i) => {
      r = pullIn(t, i);
      expected += busTakings(s.off, 1, false);
      if (i < BUS_ROUTE.length - 1) expect(t.h.money).toBe(expected);
    });
    if (r === "running") r = run(t.script, t.host, 8);
    expect(r).toBe("passed");
    expect(t.h.money).toBe(expected + BUS_BONUS);
    t.script.dispose(t.host);
    expect(t.h.companions).toBe(0);
  });

  it("needs a full stop in the bay, and resumes boarding if you roll away", () => {
    const t = start();
    pullIn(t, 0);
    const boarded = () => t.h.actors.filter((a) => a.state === "removed").length - BUS_ROUTE[0].on;
    t.go(kerbLane(graph, BUS_ROUTE[1].at, 1.25), t.bus, 10);
    run(t.script, t.host, 3);
    expect(boarded()).toBe(0);
    t.bus.physics.speedKmh = 0;
    run(t.script, t.host, 1.4); // one off, then the queue starts getting on
    const some = boarded();
    expect(some).toBeGreaterThan(0);
    expect(some).toBeLessThan(BUS_ROUTE[1].on);
    t.bus.physics.speedKmh = 20;
    run(t.script, t.host, 2);
    expect(boarded()).toBe(some);
    expect(t.h.objective).toMatch(/still/);
    pullIn(t, 1, 5);
    expect(boarded()).toBe(BUS_ROUTE[1].on);
  });

  it("charges half when late and loses the bonus", () => {
    const t = start();
    pullIn(t, 0);
    t.go(far, t.bus, 30);
    run(t.script, t.host, busLimit(BUS_ROUTE[1].drive) + 1);
    expect(t.h.helps.some((s) => /half fare/.test(s))).toBe(true);
    pullIn(t, 1);
    let expected = busTakings(BUS_ROUTE[1].off, 1, true);
    expect(t.h.money).toBe(expected);
    for (let i = 2; i < BUS_ROUTE.length; i++) {
      pullIn(t, i);
      expected += busTakings(BUS_ROUTE[i].off, 1, false);
    }
    run(t.script, t.host, 8);
    expect(t.h.money).toBe(expected);
  });

  it("fails if the passengers have had enough or the bus is wrecked", () => {
    const t = start();
    pullIn(t, 0);
    t.bus.health -= 850;
    expect(run(t.script, t.host, 0.3)).toHaveProperty("fail", "The passengers have thrown you off your own bus.");
    const w = start();
    w.bus.health = 0;
    expect(run(w.script, w.host, 0.3)).toHaveProperty("fail");
  });
});

describe("Whose Turf?", () => {
  const start = () => {
    const t = makeHost();
    const script = mission("turf").create();
    t.go(far);
    run(script, t.host, 2);
    return { ...t, script };
  };
  const toAmbush = () => {
    const t = start();
    for (const s of TURF_SHOPS) {
      t.go(kerbside(graph, s.at));
      run(t.script, t.host, 1.5);
    }
    t.go(far);
    run(t.script, t.host, 0.2);
    return t;
  };
  const gangOf = (t: ReturnType<typeof start>) => t.h.actors.filter((a) => (a.o.hp ?? 0) > 1);

  it("collects, finds the gang, wins the fight, gets the bag and delivers it", () => {
    const t = toAmbush();
    const paid = TURF_SHOPS.reduce((n, s) => n + s.pays, 0);
    expect(t.h.money).toBe(paid);
    const gang = gangOf(t);
    expect(gang).toHaveLength(GANG.goons + 1);
    expect(gang[0].o.hp).toBe(GANG.bossHp);
    const ground = kerbside(graph, TURF_AMBUSH.at);
    t.go(ground);
    run(t.script, t.host, 0.3);
    expect(gang.every((g) => g.state === "fight")).toBe(true);
    expect(t.h.gauge).toEqual(["Kana Babu's gang", 1]);
    gang.forEach((g) => { g.down = true; });
    gang[0].pos.set(ground.x + 3, 0, ground.z + 4);
    t.go(far); // too far to fail once they're all down
    run(t.script, t.host, 0.2);
    expect(t.h.props[0]).toEqual({ kind: "cashbag", state: "ground" });
    t.go(gang[0].pos);
    run(t.script, t.host, 0.5);
    expect(t.h.money).toBe(paid); // long enough to see the bag, even when you are standing on it
    run(t.script, t.host, 1.5);
    expect(t.h.money).toBe(paid + GANG.bag);
    // a head start to get back to a ride before the police arrive
    expect(t.h.wanted).toBe(0);
    expect(t.h.gauge?.[0]).toBe("Police on the way");
    t.go(kerbside(graph, SPOTS.sadarghat));
    expect(run(t.script, t.host, TIPOFF_WARNING - 2)).toBe("running"); // no handing over the bag before they come
    expect(t.h.wanted).toBe(0);
    run(t.script, t.host, 2.5);
    expect(t.h.wanted).toBe(2);
    expect(t.h.gauge).toBeNull();
    expect(run(t.script, t.host, 3)).toBe("running"); // not while wanted
    t.h.wanted = 0;
    expect(run(t.script, t.host, 6)).toBe("passed");
    expect(t.h.props[0].state).toBe("removed");
  });

  it("fails if you run from the fight", () => {
    const t = toAmbush();
    const ground = kerbside(graph, TURF_AMBUSH.at);
    t.go(ground);
    run(t.script, t.host, 0.3);
    t.go({ x: ground.x + GANG.fleeRange + 5, z: ground.z });
    expect(run(t.script, t.host, 0.3)).toHaveProperty("fail");
  });

  it("needs you on foot to talk, and the shopkeeper conscious", () => {
    const t = start();
    t.go(kerbside(graph, TURF_SHOPS[0].at), t.h.own);
    run(t.script, t.host, 3);
    expect(t.h.money).toBe(0);
    t.h.actors[0].down = true;
    expect(run(t.script, t.host, 0.2)).toHaveProperty("fail");
  });
});

describe("Night Shift", () => {
  const start = () => {
    const t = makeHost();
    const script = mission("night").create();
    t.go(far);
    run(script, t.host, 0.3);
    const van = t.h.parked!;
    const guards = t.h.actors;
    // near enough for the job to begin, but out of both guards' sight
    t.go({ x: van.position.x + 40, z: van.position.z });
    run(script, t.host, 0.3);
    return { ...t, script, van, guards };
  };
  /** A point `m` metres in front of a guard. */
  const ahead = (g: FakeActor, m: number): Spot => ({ x: g.pos.x - Math.sin(g.yaw) * m, z: g.pos.z - Math.cos(g.yaw) * m });
  const hide = (t: ReturnType<typeof start>) => t.guards.forEach((g) => { g.yaw = Math.atan2(g.pos.x - t.van.position.x, g.pos.z - t.van.position.z) + Math.PI; });

  it("sets the clock to night and guards the van with a patrol and a lookout", () => {
    const t = start();
    expect(t.h.hour).toBe(NIGHT.hour);
    expect(t.guards).toHaveLength(2);
    expect(t.guards[0].o.patrol).toHaveLength(2);
    expect(t.guards.every((g) => g.o.sight!.range === NIGHT.sight.range)).toBe(true);
  });

  it("pays the ghost and clean bonuses for a perfect job", () => {
    const t = start();
    hide(t);
    t.go(t.van.position, t.van);
    run(t.script, t.host, 0.3);
    expect(t.h.wanted).toBe(0);
    t.go(NIGHT.garage, t.van, 5);
    expect(run(t.script, t.host, 6)).toBe("passed");
    expect(t.h.money).toBe(NIGHT.ghostBonus + NIGHT.cleanBonus);
  });

  it("raises the alarm when a guard gets a good look, but the job goes on without the ghost bonus", () => {
    const t = start();
    t.go(ahead(t.guards[0], 4));
    run(t.script, t.host, 0.2);
    expect(t.h.wanted).toBe(0); // a glimpse isn't enough
    expect(t.h.gauge![0]).toBe("Suspicion");
    run(t.script, t.host, 3);
    expect(t.h.wanted).toBe(3);
    expect(t.guards.every((g) => g.state === "fight")).toBe(true);
    t.go(t.van.position, t.van);
    run(t.script, t.host, 0.3);
    t.go(NIGHT.garage, t.van, 5);
    expect(run(t.script, t.host, 2)).toBe("running"); // not with police behind you
    t.h.wanted = 0;
    expect(run(t.script, t.host, 6)).toBe("passed");
    expect(t.h.money).toBe(NIGHT.cleanBonus);
  });

  it("suspicion fades when you get out of sight, and walls block their view", () => {
    const t = start();
    t.go(ahead(t.guards[0], 4));
    run(t.script, t.host, 0.3);
    const seen = t.h.gauge![1];
    expect(seen).toBeGreaterThan(0);
    t.h.wall = true;
    run(t.script, t.host, 0.5);
    expect(t.h.gauge![1]).toBeLessThan(seen);
    run(t.script, t.host, 10);
    expect(t.h.wanted).toBe(0);
  });

  it("notices a guard on the ground, and a theft right in front of them", () => {
    const t = start();
    t.guards[0].down = true;
    t.guards[0].pos.copy(new THREE.Vector3(ahead(t.guards[1], 3).x, 0, ahead(t.guards[1], 3).z));
    run(t.script, t.host, 3);
    expect(t.h.wanted).toBe(3);

    const s = start();
    const g = s.guards[1];
    g.yaw = Math.atan2(-(s.van.position.x - g.pos.x), -(s.van.position.z - g.pos.z)); // looking at the van
    s.go(s.van.position, s.van);
    run(s.script, s.host, 0.1);
    expect(s.h.wanted).toBe(3);
  });

  it("ignores an ordinary car going past", () => {
    const t = start();
    t.go(ahead(t.guards[0], 4), t.h.own, 20);
    run(t.script, t.host, 5);
    expect(t.h.wanted).toBe(0);
  });

  it("fails if the van is destroyed or too damaged, and leaves time to drive it home", () => {
    const t = start();
    hide(t);
    t.go(t.van.position, t.van);
    run(t.script, t.host, 0.3);
    t.van.health -= 850;
    expect(run(t.script, t.host, 0.3)).toHaveProperty("fail", "The van is too wrecked for the job.");
    expect(NIGHT.timeLimit).toBeGreaterThan(NIGHT.drive / 9);
  });
});

describe("Protection Money", () => {
  it("gives a head start to get back to a ride once someone calls the police, then wants them lost", () => {
    const t = makeHost();
    const script = mission("chanda").create();
    run(script, t.host, 1);
    for (const s of CHANDA_SHOPS) {
      t.go(kerbside(graph, s, s.along));
      run(script, t.host, 2);
    }
    expect(t.h.money).toBe(15000);
    run(script, t.host, 0.2);
    expect(t.h.wanted).toBe(0);
    expect(t.h.gauge?.[0]).toBe("Police on the way");
    expect(t.h.objective).toMatch(/ride/);
    t.go(SPOTS.hatirpool, t.h.own, 30);
    expect(run(script, t.host, TIPOFF_WARNING - 1)).toBe("running");
    expect(t.h.wanted).toBe(0);
    expect(t.h.objective).toMatch(/Drive/);
    run(script, t.host, 1.5);
    expect(t.h.wanted).toBe(2);
    expect(t.h.gauge).toBeNull();
    expect(t.h.objective).toMatch(/Lose the/);
    t.h.wanted = 0;
    run(script, t.host, 0.3);
    t.go(SPOTS.hideout, t.h.own);
    expect(run(script, t.host, 5)).toBe("passed");
  });
});
