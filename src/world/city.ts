import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type RAPIER from "@dimforge/rapier3d-compat";
import type { PhysicsWorld } from "../physics/world";
import { GeoBuilder, ribbon, flatPoly, upTri, rng, pointInPoly, polyArea, centroid } from "./geo";
import * as T from "./textures";
import { RoadGraph, MAJOR_TYPES, type GEdge, type GNode, type RoadIn } from "./roadgraph";
import { registerPlaces } from "./places";
import { clearLandmarkGrounds, landmarkOfFootprint, PLACED } from "./landmarks";
import { tidyRoadNames } from "./roadnames";
import { propParts, PROP_RULES, type PropKind } from "./props";
import { fillerFor, type Filler } from "./filler";
import { bbox, ringDist, splitRuns, tileKey, tileOf, tileSeed, tilesAround, type Box } from "./tiles";

export interface BuildingData {
  h: number;
  p: number[];
  n?: string;
  k?: string;
}
export interface Area {
  p: number[];
  n: string;
}
export interface PointOfInterest {
  x: number;
  z: number;
  n: string;
  bn: string;
  k: string;
}

/** world/dhaka/index.json: everything that spans the whole city. Buildings live in the tiles. */
export interface MapIndex {
  origin: { lat: number; lon: number };
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  tile: number;
  attribution: string;
  roads: RoadIn[];
  rails: { t: string; p: number[]; b?: number; n?: string; e?: number[] }[];
  canals: { p: number[]; w?: number; n?: string }[];
  water: Area[];
  parks: Area[];
  places: PointOfInterest[];
  landmarks: PointOfInterest[];
  /** Metro Line 6 stations from OpenStreetMap (older bakes have none) */
  stations?: { x: number; z: number; n: string; bn: string }[];
  /** real traffic signal locations [x, z] from OpenStreetMap (older bakes have none) */
  signals?: number[][];
  /** tile key "i_j" -> building count; tiles with a file under t/ */
  tiles: Record<string, number>;
}

/** world/dhaka/t/<i>_<j>.json */
export interface TileData {
  buildings: BuildingData[];
  water: Area[];
  parks: Area[];
  mosques: number[][];
  /** named shops and services: [x, z, English name, Bangla name, kind] (older bakes have none) */
  shops?: [number, number, string, string, string][];
  /** bus stops [x, z, English name, Bangla name] */
  stops?: [number, number, string, string][];
  /** petrol pumps [x, z, brand or name] */
  fuel?: [number, number, string][];
}

export interface Pothole {
  x: number;
  z: number;
  r: number;
}

export interface Signal {
  node: number;
  x: number;
  z: number;
  offset: number;
  heads: number[]; // instance ids of light heads
}

export type Quality = "low" | "medium" | "high" | "ultra";

interface Tile {
  i: number;
  j: number;
  key: string;
  state: "idle" | "fetching" | "ready" | "built";
  data: TileData | null;
  group: THREE.Group | null;
  geos: THREE.BufferGeometry[];
  inst: THREE.InstancedMesh[];
  wallPos: Float32Array | null;
  wallIdx: Uint32Array | null;
  collider: RAPIER.Collider | null;
  potholes: Pothole[];
  /** per-tile materials (real-name sign sheets) to dispose with the tile */
  mats: THREE.MeshStandardMaterial[];
}

type MeshFn = (geo: THREE.BufferGeometry, mat: THREE.Material, cast?: boolean) => THREE.Mesh;
type InstFn = (geo: THREE.BufferGeometry, mat: THREE.Material, ms: THREE.Matrix4[], cast?: boolean) => THREE.InstancedMesh | null;

const PALETTE = [
  // Dhaka walk-ups are painted: cream and whitewash, but plenty of ochre, pink, mint and sky-blue washes
  [0.97, 0.95, 0.90], // off-white
  [0.95, 0.89, 0.76], // cream
  [0.95, 0.83, 0.56], // ochre yellow
  [0.96, 0.80, 0.68], // peach
  [0.92, 0.72, 0.70], // dusty pink
  [0.78, 0.88, 0.80], // mint wash
  [0.74, 0.84, 0.92], // sky-blue wash
  [0.84, 0.82, 0.78], // weathered grey
  [0.86, 0.60, 0.46], // terracotta
  [0.76, 0.50, 0.40], // brick red
  [0.90, 0.86, 0.66], // lemon wash
  [0.96, 0.93, 0.86], // whitewash
];
const GLASS_PALETTE = [
  [0.84, 0.92, 0.98],
  [0.86, 0.94, 0.92],
  [0.92, 0.94, 0.98],
  [0.94, 0.90, 0.84],
];

const ROAD_Y: Record<string, number> = {
  motorway: 0.08, trunk: 0.075, primary: 0.072, secondary: 0.066, tertiary: 0.06,
  residential: 0.052, living_street: 0.05, service: 0.046, unclassified: 0.055,
};

/** Tile rings kept built around the player (1 ring = 400 m), per quality. */
const RINGS: Record<Quality, number> = { low: 2, medium: 2, high: 2, ultra: 3 };
const TREES_PER_TILE: Record<Quality, number> = { low: 120, medium: 260, high: 420, ultra: 640 };
const EMPTY: TileData = { buildings: [], water: [], parks: [], mosques: [] };
const yieldFrame = () => new Promise<void>((r) => setTimeout(r, 0));

/**
 * The whole of Dhaka, streamed. Roads, the graph, rivers and landmarks are global; buildings, road
 * meshes and street furniture are built per 400 m tile around the player and dropped behind them.
 */
export class City {
  readonly group = new THREE.Group();
  readonly graph: RoadGraph;
  readonly signals: Signal[] = [];
  private tileWatch: ((b: BuildingData[]) => void) | null = null;
  private readonly tiles = new Map<string, Tile>();
  private readonly roadRuns = new Map<string, Run[]>();
  private readonly railRuns = new Map<string, { t: string; p: number[]; e?: number[] }[]>();
  private readonly bigAreas: { a: Area; box: Box; park: boolean }[] = [];
  private readonly filler: Filler;
  private readonly potGrid = new Map<string, Pothole[]>();
  private readonly fixed: RAPIER.RigidBody;
  private readonly base: string;
  private readonly size: number;
  private readonly rings: number;
  private focus: [number, number] = [0, 0];
  private inflight = 0;
  private readonly nightMats: { m: THREE.MeshStandardMaterial; k: number }[] = [];
  /** sign materials owned by built tiles, lit up at night with the rest */
  private readonly tileMats = new Set<THREE.MeshStandardMaterial>();
  private nightNow = 0;
  private signalHeads!: THREE.InstancedMesh;
  private signalTime = 0;
  private readonly col = new THREE.Color();
  private readonly M: ReturnType<typeof makeMaterials>;
  private readonly G: ReturnType<typeof makeSharedGeometry>;

  private constructor(readonly data: MapIndex, url: string, private readonly phys: PhysicsWorld, private readonly quality: Quality) {
    this.base = url.slice(0, url.lastIndexOf("/") + 1);
    this.filler = fillerFor(data);
    this.size = data.tile;
    this.rings = RINGS[quality];
    this.graph = new RoadGraph(data.roads);
    this.fixed = phys.world.createRigidBody(phys.rapier.RigidBodyDesc.fixed());
    this.M = makeMaterials();
    if (quality !== "low") {
      // the albedo doubles as a height map: cracks, patches and grout read as relief under the sun
      for (const [m, k] of [[this.M.asphalt, 1.4], [this.M.lane, 1.4], [this.M.paver, 3.2]] as const) {
        m.bumpMap = m.map;
        m.bumpScale = k;
      }
    }
    this.G = makeSharedGeometry();
    this.nightMats.push(...this.M.night);
    data.roads.forEach((r, road) => {
      for (const run of splitRuns(r.p, this.size)) push(this.roadRuns, run.key, { road, p: run.p, e: sliceLift(r.e, run.i0, run.p) });
    });
    for (const r of data.rails)
      for (const run of splitRuns(r.p, this.size)) push(this.railRuns, run.key, { t: r.t, p: run.p, e: sliceLift(r.e, run.i0, run.p) });
    for (const a of data.parks) this.bigAreas.push({ a, box: bbox(a.p), park: true });
    for (const a of data.water) this.bigAreas.push({ a, box: bbox(a.p), park: false });
    registerPlaces(data.places);
    this.ensureJunctions(); // once, at load, not inside the first tile's frame budget
  }

  static async load(
    url: string,
    scene: THREE.Scene,
    phys: PhysicsWorld,
    quality: Quality,
    start: { x: number; z: number },
    progress: (f: number, label: string) => void,
  ): Promise<City> {
    progress(0.02, "Loading the map of Dhaka");
    const data = clearLandmarkGrounds((await (await fetch(url)).json()) as MapIndex);
    tidyRoadNames(data.roads);
    progress(0.12, `Linking ${data.roads.length.toLocaleString()} roads`);
    await yieldFrame();
    const city = new City(data, url, phys, quality);
    scene.add(city.group);
    city.buildGround();
    progress(0.2, "Filling rivers, jheels and parks");
    await yieldFrame();
    city.buildWaterAndParks();
    city.buildSignals();
    await city.prime(start.x, start.z, (f) => progress(0.25 + f * 0.75, "Raising the buildings"));
    progress(1, "Ready");
    return city;
  }

  /** Total OSM buildings across every tile. */
  get buildingCount(): number {
    let n = 0;
    for (const k in this.data.tiles) n += this.data.tiles[k];
    return n;
  }

  /** Tiles currently built (for debugging and tests). */
  get builtTiles(): number {
    let n = 0;
    for (const t of this.tiles.values()) if (t.state === "built") n++;
    return n;
  }

  /** Get each built tile's buildings now, and every later one as it streams in (the map draws footprints from these). */
  watchTiles(cb: (b: BuildingData[]) => void): void {
    this.tileWatch = cb;
    for (const t of this.tiles.values()) if (t.state === "built" && t.data) cb(t.data.buildings);
  }

  // ---------------------------------------------------------------- streaming
  private tile(i: number, j: number): Tile {
    const key = tileKey(i, j);
    let t = this.tiles.get(key);
    if (!t) {
      t = { i, j, key, state: "idle", data: null, group: null, geos: [], inst: [], wallPos: null, wallIdx: null, collider: null, potholes: [], mats: [] };
      this.tiles.set(key, t);
    }
    return t;
  }

  private inBounds(i: number, j: number): boolean {
    const b = this.data.bounds, s = this.size;
    return (i + 1) * s > b.minX - s && i * s < b.maxX + s && (j + 1) * s > b.minZ - s && j * s < b.maxZ + s;
  }

  private fetchTile(t: Tile): void {
    if (t.state !== "idle") return;
    if (this.data.tiles[t.key] === undefined) {
      t.data = EMPTY;
      t.state = "ready";
      return;
    }
    t.state = "fetching";
    this.inflight++;
    fetch(`${this.base}t/${t.key}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<TileData>) : EMPTY))
      .catch(() => EMPTY)
      .then((d) => {
        this.inflight--;
        if (t.state !== "fetching") return;
        t.data = this.filler.extend(t.i, t.j, saneHeights(d));
        t.state = "ready";
      });
  }

  /** Fetch and build every tile around (x,z) before play starts. */
  private async prime(x: number, z: number, progress: (f: number) => void): Promise<void> {
    const [ci, cj] = tileOf(x, z, this.size);
    this.focus = [ci, cj];
    const want = tilesAround(ci, cj, this.rings).filter(([i, j]) => this.inBounds(i, j)).map(([i, j]) => this.tile(i, j));
    want.forEach((t) => this.fetchTile(t));
    let done = 0;
    for (const t of want) {
      while (t.state === "fetching") await yieldFrame();
      this.buildTile(t);
      progress(++done / want.length);
      await yieldFrame();
    }
    this.updateColliders();
  }

  /** Call every frame with the player's position: loads tiles ahead, drops tiles behind. */
  stream(x: number, z: number): void {
    const [ci, cj] = tileOf(x, z, this.size);
    const moved = ci !== this.focus[0] || cj !== this.focus[1];
    this.focus = [ci, cj];
    const around = tilesAround(ci, cj, this.rings);
    for (const [i, j] of around) {
      if (this.inflight >= 6) break;
      if (this.inBounds(i, j)) this.fetchTile(this.tile(i, j));
    }
    // build the nearest ready tiles within a small time budget
    const t0 = performance.now();
    for (const [i, j] of around) {
      const t = this.tiles.get(tileKey(i, j));
      if (t?.state !== "ready") continue;
      this.buildTile(t);
      if (performance.now() - t0 > 6) break;
    }
    if (moved) {
      for (const t of [...this.tiles.values()]) if (ringDist(t.i, t.j, ci, cj) > this.rings + 1) this.dropTile(t);
    }
    this.updateColliders();
  }

  private updateColliders(): void {
    const [ci, cj] = this.focus;
    const { world, rapier } = this.phys;
    for (const t of this.tiles.values()) {
      if (t.state !== "built" || !t.wallPos || !t.wallIdx) continue;
      const d = ringDist(t.i, t.j, ci, cj);
      if (d <= 1 && !t.collider) {
        t.collider = world.createCollider(rapier.ColliderDesc.trimesh(t.wallPos, t.wallIdx), this.fixed);
      } else if (d > 2 && t.collider) {
        world.removeCollider(t.collider, false);
        t.collider = null;
      }
    }
  }

  private dropTile(t: Tile): void {
    if (t.collider) this.phys.world.removeCollider(t.collider, false);
    if (t.group) this.group.remove(t.group);
    for (const g of t.geos) g.dispose();
    for (const m of t.inst) m.dispose();
    for (const m of t.mats) {
      m.map?.dispose();
      m.emissiveMap?.dispose();
      m.dispose();
      this.tileMats.delete(m);
    }
    t.mats = [];
    for (const p of t.potholes) {
      const k = potKey(p.x, p.z);
      const l = this.potGrid.get(k);
      if (!l) continue;
      const i = l.indexOf(p);
      if (i >= 0) l.splice(i, 1);
      if (!l.length) this.potGrid.delete(k);
    }
    t.state = "idle"; // a fetch still in flight sees this and discards its result
    this.tiles.delete(t.key);
  }

  // ---------------------------------------------------------------- global layers
  private buildGround(): void {
    const { minX, maxX, minZ, maxZ } = this.data.bounds;
    const w = maxX - minX + 1600, h = maxZ - minZ + 1600;
    const tex = T.groundTexture();
    tex.repeat.set(w / 64, h / 64);
    const ground = new THREE.Mesh(
      // subdivided: a single 18 km quad interpolates depth too coarsely near the camera, and the
      // ground would show through roads a few centimetres above it
      new THREE.PlaneGeometry(w, h, Math.ceil(w / 250), Math.ceil(h / 250)),
      // pushed back in depth so roads, pavements and parks a few cm above never lose a depth tie to it
      new THREE.MeshStandardMaterial({ map: tex, roughness: 1, color: 0xbcc0c2, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 }),
    );
    if (this.quality !== "low") {
      const gm = ground.material as THREE.MeshStandardMaterial;
      gm.bumpMap = tex;
      gm.bumpScale = 1.8;
    }
    ground.rotation.x = -Math.PI / 2;
    ground.position.set((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
    ground.receiveShadow = true;
    this.group.add(ground);
    const { rapier, world } = this.phys;
    const body = world.createRigidBody(rapier.RigidBodyDesc.fixed().setTranslation((minX + maxX) / 2, -0.5, (minZ + maxZ) / 2));
    world.createCollider(rapier.ColliderDesc.cuboid(w / 2, 0.5, h / 2).setFriction(1.2), body);
  }

  /** Rivers, jheels, canals and the big parks: few enough to draw city-wide. */
  private buildWaterAndParks(): void {
    const park = new GeoBuilder();
    for (const p of this.data.parks) flatPoly(park, p.p, 0.02, 8);
    const grass = new THREE.Mesh(park.build(false), this.M.grass);
    grass.receiveShadow = true;
    this.group.add(grass);
    const water = new GeoBuilder();
    for (const w of this.data.water) flatPoly(water, w.p, 0.04, 20);
    for (const c of this.data.canals) ribbon(water, c.p, c.w ?? 6, 0.035, 20);
    this.group.add(new THREE.Mesh(water.build(false), this.M.water));
  }

  private buildSignals(): void {
    const g = this.graph;
    const picked: { x: number; z: number; node: number }[] = [];
    const near = new Map<string, { x: number; z: number }[]>();
    if (this.data.signals?.length) {
      // where Dhaka actually has signals: the junction nearest each mapped signal
      const deg = new Uint16Array(g.nodes.length);
      for (const e of g.edges) { deg[e.a]++; deg[e.b]++; }
      const cell = new Map<string, number[]>();
      for (const n of g.nodes) if (deg[n.id] >= 3 && n.y <= 0.5) push(cell, `${Math.floor(n.x / 40)},${Math.floor(n.z / 40)}`, n.id);
      for (const [sx, sz] of this.data.signals) {
        let best = 40, bi = -1;
        for (let dz = -1; dz <= 1; dz++)
          for (let dx = -1; dx <= 1; dx++)
            for (const id of cell.get(`${Math.floor(sx / 40) + dx},${Math.floor(sz / 40) + dz}`) ?? []) {
              const d = Math.hypot(g.nodes[id].x - sx, g.nodes[id].z - sz);
              if (d < best) { best = d; bi = id; }
            }
        if (bi < 0 || picked.some((p) => Math.hypot(p.x - g.nodes[bi].x, p.z - g.nodes[bi].z) < 60)) continue;
        picked.push({ x: g.nodes[bi].x, z: g.nodes[bi].z, node: bi });
      }
    } else for (const n of g.nodes) {
      if (!n.major || n.out.length < 3) continue;
      const majorOut = n.out.filter((e) => MAJOR_TYPES.has(this.data.roads[g.edges[e].road].t)).length;
      if (majorOut < 3) continue;
      const cx = Math.floor(n.x / 180), cz = Math.floor(n.z / 180);
      let clash = false;
      for (let dz = -1; dz <= 1 && !clash; dz++)
        for (let dx = -1; dx <= 1 && !clash; dx++)
          clash = !!near.get(`${cx + dx},${cz + dz}`)?.some((p) => Math.hypot(p.x - n.x, p.z - n.z) < 180);
      if (clash) continue;
      push(near, `${cx},${cz}`, { x: n.x, z: n.z });
      picked.push({ x: n.x, z: n.z, node: n.id });
    }
    const poleGeo = new GeoBuilder();
    box(poleGeo, 0, 2.2, 0, 0.14, 4.4, 0.14);
    box(poleGeo, 0, 4.2, 0, 0.35, 1.0, 0.3);
    const poles = new THREE.InstancedMesh(poleGeo.build(false), new THREE.MeshStandardMaterial({ color: 0x2b2b2b }), picked.length * 4);
    const headGeo = new THREE.SphereGeometry(0.13, 8, 6);
    const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 2.2, toneMapped: false });
    this.signalHeads = new THREE.InstancedMesh(headGeo, headMat, picked.length * 4);
    const m = new THREE.Matrix4();
    let pi = 0;
    picked.forEach((p, si) => {
      const sig: Signal = { node: p.node, x: p.x, z: p.z, offset: (si * 7.3) % 30, heads: [] };
      for (let c = 0; c < 4; c++) {
        const a = (c / 4) * Math.PI * 2 + Math.PI / 4;
        const px = p.x + Math.cos(a) * 9, pz = p.z + Math.sin(a) * 9;
        m.makeTranslation(px, 0, pz);
        poles.setMatrixAt(pi, m);
        m.makeTranslation(px, 4.45, pz + 0.16);
        this.signalHeads.setMatrixAt(pi, m);
        sig.heads.push(pi);
        pi++;
      }
      this.signals.push(sig);
    });
    this.group.add(poles, this.signalHeads);
  }

  /** Signal phase: true = green for roads running mostly east-west. Cycles every 30s. */
  signalGreenEW(sig: Signal, t = this.signalTime): boolean {
    return Math.floor((t + sig.offset) / 15) % 2 === 0;
  }

  // ---------------------------------------------------------------- one tile
  private buildTile(t: Tile): void {
    if (t.state !== "ready" || !t.data) return;
    const d = t.data;
    const r = rng(tileSeed(t.i, t.j));
    const g = new THREE.Group();
    const mesh: MeshFn = (geo, mat, cast = false) => {
      t.geos.push(geo);
      const m = new THREE.Mesh(geo, mat);
      m.receiveShadow = true;
      m.castShadow = cast && this.quality !== "low";
      g.add(m);
      return m;
    };
    const inst: InstFn = (geo, mat, ms, cast = false) => {
      if (!ms.length) return null;
      const im = new THREE.InstancedMesh(geo, mat, ms.length);
      ms.forEach((mm, k) => im.setMatrixAt(k, mm));
      im.castShadow = cast && this.quality !== "low";
      im.computeBoundingSphere();
      t.inst.push(im);
      g.add(im);
      return im;
    };

    // roads, pavements, railway; flyovers, ramps and the metro viaduct on concrete decks and piers
    const runs = this.roadRuns.get(t.key) ?? [];
    const road = new GeoBuilder();
    const lane = new GeoBuilder(); // narrow lanes and gullies: unmarked
    const walk = new GeoBuilder();
    const kerb = new GeoBuilder();
    const median = new GeoBuilder();
    const medianKerb = new GeoBuilder();
    const roadTrees: [number, number, number][] = [];
    const fence: Fence = { wall: new GeoBuilder(), rail: new GeoBuilder(), col: new GeoBuilder(), built: buildingLookup(d.buildings) };
    const ev: Elevated = { deck: new GeoBuilder(), col: new GeoBuilder(), piers: [], caps: [] };
    for (const run of runs) {
      const rd = this.data.roads[run.road];
      const unmarked = !run.e && (rd.w < 6.5 || rd.t === "service" || rd.t === "living_street" || rd.t === "track");
      ribbon(unmarked ? lane : road, run.p, rd.w, (ROAD_Y[rd.t] ?? 0.05) + (run.road % 7) * 0.0008, 16, undefined, run.e);
      if (run.e) elevatedDeck(ev, run.p, run.e, rd.w, 1.1, r);
      else if (MAJOR_TYPES.has(rd.t) && !rd.t.endsWith("_link")) {
        ribbon(walk, run.p, rd.w + 8, 0.03, 4);
        ribbon(kerb, run.p, rd.w + 0.9, 0.04, 2); // the road covers all but a painted edge each side
        this.dressRoad(run.road, run.p, r, median, medianKerb, roadTrees, fence);
      }
    }
    if (road.count) mesh(road.build(false), this.M.asphalt);
    if (lane.count) mesh(lane.build(false), this.M.lane);
    const zebra = this.zebras(t);
    if (zebra.count) mesh(zebra.build(false), this.M.zebra).receiveShadow = true;
    if (walk.count) mesh(walk.build(false), this.M.paver);
    if (kerb.count) mesh(kerb.build(false), this.M.kerb);
    if (medianKerb.count) mesh(medianKerb.build(false), this.M.kerb);
    if (median.count) mesh(median.build(false), this.M.grass);
    if (fence.wall.count) mesh(fence.wall.build(true), this.M.compound, true);
    if (fence.rail.count) mesh(fence.rail.build(false), this.M.railing, true);
    const rails = this.railRuns.get(t.key);
    if (rails) {
      const bed = new GeoBuilder();
      const slab = new GeoBuilder(); // elevated metro runs on a concrete slab track, not ballast
      const steel = new GeoBuilder();
      const masts: THREE.Matrix4[] = [];
      for (const { t: kind, p, e } of rails) {
        ribbon(e ? slab : bed, p, e ? 3.2 : 4.2, 0.04, 3, undefined, e);
        if (e && (kind === "subway" || kind === "light_rail")) {
          // overhead-line masts with their cantilever over the track, every ~50 m
          let next = 25, run = 0;
          for (let i = 0; i + 1 < p.length / 2; i++) {
            const ax = p[i * 2], az = p[i * 2 + 1], bx = p[i * 2 + 2], bz = p[i * 2 + 3];
            const L = Math.hypot(bx - ax, bz - az);
            if (L < 0.01) continue;
            const dx = (bx - ax) / L, dz = (bz - az) / L;
            for (; next < run + L; next += 50) {
              const d = next - run, y = e[i] + (e[i + 1] - e[i]) * (d / L);
              masts.push(new THREE.Matrix4().compose(
                new THREE.Vector3(ax + dx * d + dz * 2.5, y, az + dz * d - dx * 2.5),
                new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(dx, dz)),
                new THREE.Vector3(1, 1, 1),
              ));
            }
            run += L;
          }
        }
        ribbon(steel, offsetLine(p, 0.72), 0.12, 0.2, 4, undefined, e);
        ribbon(steel, offsetLine(p, -0.72), 0.12, 0.2, 4, undefined, e);
        if (e) elevatedDeck(ev, p, e, kind === "subway" || kind === "light_rail" ? 5.6 : 5, 1.6, r);
      }
      if (bed.count) mesh(bed.build(false), this.M.ballast);
      if (slab.count) mesh(slab.build(false), this.M.concrete);
      mesh(steel.build(false), this.M.rail);
      inst(this.G.mast, this.M.mast, masts, true);
    }
    if (ev.deck.count) mesh(ev.deck.build(false), this.M.concrete, true);
    inst(this.G.unit, this.M.concrete, ev.piers, true);
    inst(this.G.unit, this.M.concrete, ev.caps, true);

    // small lakes, ponds and parks
    if (d.parks.length) {
      const park = new GeoBuilder();
      for (const p of d.parks) flatPoly(park, p.p, 0.021, 8);
      mesh(park.build(false), this.M.grass);
    }
    if (d.water.length) {
      const water = new GeoBuilder();
      for (const w of d.water) flatPoly(water, w.p, 0.041, 20);
      mesh(water.build(false), this.M.water);
    }

    const names = new NameSigns();
    this.buildStations(t, names, mesh);
    this.buildStreetSigns(t, names, mesh);
    names.reserved = Math.min(16, d.buildings.filter((b) => b.n && b.h >= 6).length);
    this.buildStopsAndPumps(d, names, mesh);
    this.buildBuildings(t, d, r, mesh, inst, names);
    const signs = names.build();
    if (signs) {
      signs.mat.emissiveIntensity = this.nightNow * 1.1;
      t.mats.push(signs.mat);
      this.tileMats.add(signs.mat);
      mesh(signs.geo, signs.mat).receiveShadow = false;
    }
    for (const col of [ev.col, fence.col]) {
      if (!col.count) continue;
      const n = t.wallPos ? t.wallPos.length / 3 : 0;
      t.wallPos = new Float32Array([...(t.wallPos ?? []), ...col.pos]);
      t.wallIdx = new Uint32Array([...(t.wallIdx ?? []), ...col.idx.map((i) => i + n)]);
    }
    this.buildStreetLife(t, runs.filter((run) => !run.e), r, g, mesh, inst);
    this.buildProps(t, runs.filter((run) => !run.e), inst);
    this.buildTrees(t, d, r, inst, roadTrees);

    this.group.add(g);
    t.group = g;
    t.state = "built";
    this.tileWatch?.(d.buildings);
  }

  private ensureJunctions(): void {
    if (this.incoming && this.junctionsByTile) return;
    const G = this.graph, S = this.size;
    this.incoming = new Map();
    for (const e of G.edges) push(this.incoming, e.b, e);
    this.junctionsByTile = new Map();
    for (const n of G.nodes) if (n.major && n.y <= 0.5) push(this.junctionsByTile, tileKey(...tileOf(n.x, n.z, S)), n);
  }

  /**
   * What people keep on a Dhaka roof: a washing line strung between two posts with saris, lungis and
   * shirts drying on it, and potted plants (tulsi, chilli, bougainvillea) lined along the parapet.
   */
  private roofLife(b: GeoBuilder, p: number[], cx: number, cz: number, h: number, ang: number, r: () => number, area: number): void {
    const tx = Math.cos(ang), tz = -Math.sin(ang), nx = -tz, nz = tx;
    const inside = (x: number, z: number) => pointInPoly(x, z, p);
    // big roofs (offices, markets, garment floors) collect plant: AC condensers, vent boxes, solar panels
    const bb = area > 400 ? bbox(p) : null;
    for (let k = bb ? Math.min(10, Math.floor(area / 220)) : 0; bb && k > 0; k--) {
      const x = bb.minX + r() * (bb.maxX - bb.minX), z = bb.minZ + r() * (bb.maxZ - bb.minZ);
      if (!inside(x, z) || !inside(x + 1.5, z + 1.5) || !inside(x - 1.5, z - 1.5)) continue;
      const kind = r();
      if (kind < 0.5) rbox(b, x, z, h + 0.35, tx, tz, 0.45, 0.35, 0.3, 0.78, 0.79, 0.78); // AC condenser
      else if (kind < 0.75) rbox(b, x, z, h + 0.6, tx, tz, 0.6, 0.6, 0.6, 0.55, 0.56, 0.55); // vent / lift motor box
      else {
        // a tilted solar panel on a frame
        rbox(b, x, z, h + 0.45, tx, tz, 1.0, 0.04, 0.55, 0.1, 0.14, 0.24);
        rbox(b, x, z, h + 0.2, tx, tz, 0.9, 0.2, 0.05, 0.4, 0.4, 0.4);
      }
    }
    if (r() < 0.3) {
      // washing line across the roof, off the stair hut
      const off = (r() < 0.5 ? -1 : 1) * (3 + r() * 2), len = 4 + r() * 4;
      const ax = cx + nx * off - tx * len / 2, az = cz + nz * off - tz * len / 2;
      const bx = ax + tx * len, bz = az + tz * len;
      if (inside(ax, az) && inside(bx, bz)) {
        for (const [x, z] of [[ax, az], [bx, bz]]) rbox(b, x, z, h + 1, tx, tz, 0.04, 1, 0.04, 0.3, 0.3, 0.3);
        rbox(b, (ax + bx) / 2, (az + bz) / 2, h + 1.95, tx, tz, len / 2, 0.01, 0.01, 0.15, 0.15, 0.15);
        const cloth: [number, number, number][] = [
          [0.75, 0.1, 0.15], [0.1, 0.3, 0.65], [0.95, 0.75, 0.15], [0.1, 0.5, 0.3], [0.9, 0.9, 0.88], [0.6, 0.15, 0.5], [0.95, 0.45, 0.1], [0.2, 0.2, 0.25],
        ];
        for (let d = 0.4; d < len - 0.5; ) {
          const w = 0.4 + r() * 0.6, hang = 0.5 + r() * 0.7, [cr, cg, cb] = cloth[(r() * cloth.length) | 0];
          // one cloth: a card hung from the line, coloured on both faces
          const x1 = ax + tx * d, z1 = az + tz * d, x2 = x1 + tx * w, z2 = z1 + tz * w;
          wallQuad(b, x1, z1, x2, z2, h + 1.95 - hang, h + 1.95, nx, nz, 0, 0, 0, 0, cr, cg, cb);
          wallQuad(b, x2, z2, x1, z1, h + 1.95 - hang, h + 1.95, -nx, -nz, 0, 0, 0, 0, cr * 0.8, cg * 0.8, cb * 0.8);
          d += w + 0.1 + r() * 0.4;
        }
      }
    }
    if (r() < 0.2) {
      // a row of pots along one roof edge, set just inside it
      const off = (r() < 0.5 ? -1 : 1), n = 2 + ((r() * 4) | 0);
      for (let k = 0; k < n; k++) {
        const along = (k - n / 2) * 0.9 + (r() - 0.5) * 0.3;
        // out toward one roof edge, kept only where it is still on the roof
        const out = off * (2.5 + r() * 2.5);
        const x = cx + tx * along + nx * out, z = cz + tz * along + nz * out;
        if (!inside(x, z)) continue;
        rbox(b, x, z, h + 0.18, tx, tz, 0.2, 0.18, 0.2, 0.55, 0.27, 0.16);
        const g = 0.25 + r() * 0.2, ph = 0.25 + r() * 0.45;
        const flower = r() < 0.2;
        rbox(b, x, z, h + 0.36 + ph / 2, tx, tz, 0.26, ph / 2, 0.26, flower ? 0.75 : g * 0.5, flower ? 0.2 : g, flower ? 0.45 : g * 0.35);
      }
    }
  }

  /** Green street-name blades on a post at junctions of two named roads, in Bangla and English. */
  private buildStreetSigns(t: Tile, names: NameSigns, mesh: MeshFn): void {
    this.ensureJunctions();
    const S = this.size, x0 = t.i * S, z0 = t.j * S;
    const G = this.graph, R = this.data.roads;
    const b = new GeoBuilder();
    const done: { x: number; z: number }[] = [];
    for (const n of this.junctionsByTile!.get(t.key) ?? []) {
      if (done.length >= 10) break;
      if (n.x < x0 || n.x >= x0 + S || n.z < z0 || n.z >= z0 + S) continue;
      if (done.some((p) => Math.hypot(p.x - n.x, p.z - n.z) < 60)) continue; // one per junction, not per carriageway
      const arms: { dx: number; dz: number; e: GEdge }[] = [];
      const add = (e: GEdge, sgn: number) => {
        if (e.elev || !R[e.road].n || R[e.road].t === "service") return;
        const dx = e.dx * sgn, dz = e.dz * sgn;
        if (!arms.some((a) => a.dx * dx + a.dz * dz > 0.95)) arms.push({ dx, dz, e });
      };
      for (const id of n.out) add(G.edges[id], 1);
      for (const e of this.incoming!.get(n.id) ?? []) add(e, -1);
      const A = arms[0];
      const B = arms.find((a) => R[a.e.road].n !== R[A?.e.road ?? 0].n && Math.abs(a.dx * A.dz - a.dz * A.dx) > 0.5);
      if (!A || !B) continue;
      done.push({ x: n.x, z: n.z });
      // on the corner between the two roads, clear of both carriageways
      let cx = A.dx + B.dx, cz = A.dz + B.dz;
      const cl = Math.hypot(cx, cz) || 1;
      cx /= cl; cz /= cl;
      const off = Math.max(A.e.width, B.e.width) / 2 + 4;
      const px = n.x + cx * off * 1.2, pz = n.z + cz * off * 1.2;
      obox(b, px, pz, 2.0, 1, 0, 0.06, 2.0, 0.06, 0.25, 0.27, 0.27);
      [A, B].forEach((arm, k) => {
        const rd = R[arm.e.road];
        const idx = names.add(rd.n, rd.bn ?? "", "street", true);
        if (idx < 0) return;
        // the blade runs along the road it names, readable from both sides
        const hw = 1.5, y0 = 3.05 + k * 0.5, y1 = y0 + 0.4;
        const ax = px - arm.dx * hw, az = pz - arm.dz * hw, bx = px + arm.dx * hw, bz = pz + arm.dz * hw;
        const nx = -arm.dz, nz = arm.dx;
        names.quad(idx, ax, az, bx, bz, y0, y1, nx, nz, 0.02);
        names.quad(idx, bx, bz, ax, az, y0, y1, -nx, -nz, 0.02);
      });
    }
    if (b.count) mesh(b.build(true), this.M.compound, true);
  }

  /** Bus shelters and petrol-pump forecourts where OpenStreetMap has them, squared to the nearest road. */
  private buildStopsAndPumps(d: TileData, names: NameSigns, mesh: MeshFn): void {
    const b = new GeoBuilder();
    // a forecourt or bay is often mapped as its own service lane; stand on the street it opens onto
    const street = (e: GEdge) => !e.elev && e.width >= 5;
    const atRoad = (x: number, z: number, out: number) => {
      const hit = this.graph.nearestEdge(x, z, street, 2);
      if (!hit || hit.dist > 60) return null;
      const ux = hit.edge.dx, uz = hit.edge.dz, ul = Math.hypot(ux, uz) || 1;
      const tx = ux / ul, tz = uz / ul;
      // which side of the road the mapped point is on; stand just beyond the kerb on that side
      let nx = -tz, nz = tx;
      if ((x - hit.x) * nx + (z - hit.z) * nz < 0) { nx = -nx; nz = -nz; }
      const off = hit.edge.width / 2 + out;
      return { x: hit.x + nx * off, z: hit.z + nz * off, tx, tz, nx, nz };
    };
    for (const [x, z, en, bn] of d.stops ?? []) {
      const a = atRoad(x, z, 2.4);
      if (!a) continue;
      // steel shelter: two posts, a back panel and a sloped roof whose front fascia carries the stop name
      const { tx, tz, nx, nz } = a;
      const at = (s: number, o: number): [number, number] => [a.x + tx * s + nx * o, a.z + tz * s + nz * o];
      const steel = [0.32, 0.34, 0.36], roof: [number, number, number] = [0.12, 0.42, 0.40];
      for (const s of [-1.9, 1.9]) obox(b, ...at(s, 0.6), 1.25, tx, tz, 0.06, 1.25, 0.06, steel[0], steel[1], steel[2]);
      obox(b, ...at(0, 0.62), 1.3, tx, tz, 2.0, 0.85, 0.03, 0.55, 0.62, 0.64); // back panel
      obox(b, ...at(0, -0.1), 2.55, tx, tz, 2.2, 0.06, 0.95, roof[0], roof[1], roof[2]);
      obox(b, ...at(0, -0.4), 1.0, tx, tz, 1.6, 0.04, 0.2, 0.5, 0.42, 0.3); // bench
      const idx = names.add(en || "Bus Stop", bn || "বাস স্টপ", "bus");
      if (idx >= 0) {
        const [x1, z1] = at(-2.2, -1.06), [x2, z2] = at(2.2, -1.06);
        names.quad(idx, x1, z1, x2, z2, 2.5, 3.05, -nx, -nz, 0.01);
      }
    }
    for (const [x, z, brand] of d.fuel ?? []) {
      const a = atRoad(x, z, 10);
      if (!a) continue;
      const { tx, tz, nx, nz } = a;
      const at = (s: number, o: number): [number, number] => [a.x + tx * s + nx * o, a.z + tz * s + nz * o];
      // forecourt canopy on four columns, two pump islands underneath
      for (const s of [-5, 5]) for (const o of [-3, 3]) obox(b, ...at(s, o), 2.6, tx, tz, 0.22, 2.6, 0.22, 0.9, 0.9, 0.88);
      obox(b, ...at(0, 0), 5.65, tx, tz, 8, 0.45, 5, 0.96, 0.96, 0.95);
      for (const s of [-3, 3]) {
        obox(b, ...at(s, 0), 0.15, tx, tz, 1.6, 0.15, 0.6, 0.6, 0.6, 0.58);
        obox(b, ...at(s, 0), 1.0, tx, tz, 0.35, 0.85, 0.25, 0.85, 0.15, 0.12);
      }
      const idx = names.add(brand || "Filling Station", "", "fuel");
      if (idx >= 0) {
        const [x1, z1] = at(-6, -5.02), [x2, z2] = at(6, -5.02);
        names.quad(idx, x1, z1, x2, z2, 5.25, 6.05, -nx, -nz, 0.01);
      }
    }
    if (b.count) mesh(b.build(true), this.M.compound, true);
  }

  /** Metro Line 6 stations: an elevated concourse and glazed platform hall around the viaduct, named. */
  private buildStations(t: Tile, names: NameSigns, mesh: MeshFn): void {
    const S = this.data.tile;
    const body = new GeoBuilder(), glass = new GeoBuilder();
    for (const st of this.data.stations ?? []) {
      if (Math.floor(st.x / S) !== t.i || Math.floor(st.z / S) !== t.j) continue;
      // the nearest point on an elevated metro line, and its direction there
      let best = Infinity, px = 0, pz = 0, ux = 1, uz = 0, deck = 12;
      for (const rl of this.data.rails) {
        if (rl.t !== "subway" || !rl.e) continue;
        const p = rl.p;
        for (let k = 0; k + 3 < p.length; k += 2) {
          const dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], l2 = dx * dx + dz * dz;
          if (l2 < 1) continue;
          const f = Math.max(0, Math.min(1, ((st.x - p[k]) * dx + (st.z - p[k + 1]) * dz) / l2));
          const qx = p[k] + dx * f, qz = p[k + 1] + dz * f, dd = Math.hypot(st.x - qx, st.z - qz);
          if (dd < best) {
            best = dd; px = qx; pz = qz;
            const l = Math.sqrt(l2);
            ux = dx / l; uz = dz / l;
            deck = rl.e[k / 2] + (rl.e[k / 2 + 1] - rl.e[k / 2]) * f;
          }
        }
      }
      if (best > 120 || deck < 6) continue;
      const L = 85, W = 11; // half length and half width
      const vx = -uz, vz = ux;
      const corner = (a: number, b: number, w = W, l = L): [number, number] => [px + ux * l * a + vx * w * b, pz + uz * l * a + vz * w * b];
      const lo = deck - 5.5, mid = deck - 0.4, top = deck + 5.8;
      const sides: [number, number, number, number][] = [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]];
      for (const [a1, b1, a2, b2] of sides) {
        const [x1, z1] = corner(a1, b1), [x2, z2] = corner(a2, b2);
        const ex = x2 - x1, ez = z2 - z1, el = Math.hypot(ex, ez);
        // outward normal: away from the station centre
        let nx = ez / el, nz = -ex / el;
        if (((x1 + x2) / 2 - px) * nx + ((z1 + z2) / 2 - pz) * nz < 0) { nx = -nx; nz = -nz; }
        wallQuad(body, x1, z1, x2, z2, lo, mid, nx, nz, 0, 0, 0, 0, 0.86, 0.85, 0.81);
        wallQuad(glass, x1, z1, x2, z2, mid, top, nx, nz, 0, el / 12, 0, (top - mid) / 12.8, 0.85, 0.93, 0.97);
        if (el > 100) {
          // station name on both long sides, above the concourse
          const idx = names.add(st.n, st.bn, "metro", true);
          if (idx >= 0) {
            const c = 0.5 - 24 / el, c2 = 0.5 + 24 / el;
            names.quad(idx, x1 + ex * c, z1 + ez * c, x1 + ex * c2, z1 + ez * c2, mid - 3.4, mid - 0.4, nx, nz, 0.05);
          }
        }
      }
      // concourse soffit and roof slab
      const soffit = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
      const sv = soffit.map(([x, z]) => body.vert(x, lo, z, 0, -1, 0, 0, 0, 0.7, 0.69, 0.66));
      downTri(body, sv[0], sv[1], sv[2]);
      downTri(body, sv[0], sv[2], sv[3]);
      const roof = [corner(-1, -1, W + 2, L + 4), corner(1, -1, W + 2, L + 4), corner(1, 1, W + 2, L + 4), corner(-1, 1, W + 2, L + 4)];
      const rt = roof.map(([x, z]) => body.vert(x, top + 0.9, z, 0, 1, 0, 0, 0, 0.8, 0.8, 0.78));
      upTri(body, rt[0], rt[1], rt[2]);
      upTri(body, rt[0], rt[2], rt[3]);
      const rb = roof.map(([x, z]) => body.vert(x, top, z, 0, -1, 0, 0, 0, 0.6, 0.6, 0.58));
      downTri(body, rb[0], rb[1], rb[2]);
      downTri(body, rb[0], rb[2], rb[3]);
      for (let k = 0; k < 4; k++) {
        const [x1, z1] = roof[k], [x2, z2] = roof[(k + 1) % 4];
        const ex = x2 - x1, ez = z2 - z1, el = Math.hypot(ex, ez);
        let nx = ez / el, nz = -ex / el;
        if (((x1 + x2) / 2 - px) * nx + ((z1 + z2) / 2 - pz) * nz < 0) { nx = -nx; nz = -nz; }
        wallQuad(body, x1, z1, x2, z2, top, top + 0.9, nx, nz, 0, 0, 0, 0, 0.9, 0.9, 0.88);
      }
    }
    if (body.count) mesh(body.build(true), this.M.compound, true);
    if (glass.count) mesh(glass.build(true), this.M.glassWall, true);
  }

  private buildBuildings(t: Tile, d: TileData, r: () => number, mesh: MeshFn, inst: InstFn, names: NameSigns): void {
    if (!d.buildings.length) return;
    // real businesses in this tile, each used for at most one shop sign
    const shops = (d.shops ?? []).map(([x, z, en, bn, kind]) => ({ x, z, en, bn, kind, used: false }));
    const atlas = this.M.atlas;
    const walls = new GeoBuilder();
    const glassWalls = new GeoBuilder();
    const brickWalls = new GeoBuilder(); // exposed brick infill, common on older low and mid-rise blocks
    const roofs = new GeoBuilder();
    const street = new GeoBuilder();
    const solid = new GeoBuilder(); // collision-only walls under hand-modelled landmarks
    const boards = new GeoBuilder(); // rooftop hoardings facing the main roads
    const frames = new GeoBuilder();
    const tanks: THREE.Matrix4[] = [];
    const blueTanks: THREE.Matrix4[] = [];
    const domes: THREE.Matrix4[] = [];
    const minarets: THREE.Matrix4[] = [];
    const caps: THREE.Matrix4[] = [];
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const s = new THREE.Vector3();

    for (const b of d.buildings) {
      const p = b.p;
      const n = p.length / 2;
      if (n < 3) continue;
      const [cx, cz] = centroid(p);
      const owner = landmarkOfFootprint(b.n, cx, cz);
      const hidden = !!owner;
      const isGlass = b.k === "c" && b.h >= 40 && !hidden; // real curtain walls are rare outside the towers
      const isBrick = !hidden && !isGlass && b.k !== "m" && b.k !== "c" && b.h <= 24 && r() < 0.32;
      const pal = b.k === "m" || isBrick
        ? [0.97, 0.97, 0.95]
        : isGlass
          ? GLASS_PALETTE[(r() * GLASS_PALETTE.length) | 0]
          : PALETTE[(r() * PALETTE.length) | 0];
      const shade = 0.90 + r() * 0.10;
      const cr = pal[0] * shade, cg = pal[1] * shade, cb = pal[2] * shade;
      // a hidden footprint is only the landmark's collider, so it stands no taller than the model does
      const pl = owner && PLACED.find((q) => q.def === owner);
      const h = pl ? Math.min(b.h, pl.site.top * pl.scale) : b.h;

      // outward normal sign from the longest edge
      let sign = 1, mainAng = 0;
      {
        let best = 0, bi2 = 0;
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          const l = Math.hypot(p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1]);
          if (l > best) { best = l; bi2 = i; }
        }
        if (best < 0.05) continue;
        const j = (bi2 + 1) % n;
        const ex = (p[j * 2] - p[bi2 * 2]) / best, ez = (p[j * 2 + 1] - p[bi2 * 2 + 1]) / best;
        mainAng = Math.atan2(-ez, ex);
        const mx = (p[j * 2] + p[bi2 * 2]) / 2, mz = (p[j * 2 + 1] + p[bi2 * 2 + 1]) / 2;
        if (pointInPoly(mx + ez * 0.3, mz - ex * 0.3, p)) sign = -1;
      }

      const parapet = !hidden && !isGlass && b.k !== "m" && h > 4.5;
      const wallTarget = hidden ? solid : isGlass ? glassWalls : isBrick ? brickWalls : walls;
      let u = Math.floor(r() * 8) / 8;
      let hoarded = false, named = false;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const x1 = p[i * 2], z1 = p[i * 2 + 1], x2 = p[j * 2], z2 = p[j * 2 + 1];
        const len = Math.hypot(x2 - x1, z2 - z1);
        if (len < 0.05) continue;
        const ex = (x2 - x1) / len, ez = (z2 - z1) / len;
        const nx = ez * sign, nz = -ex * sign;
        const u2 = u + len / (isGlass ? 12 : 24);
        wallQuad(wallTarget, x1, z1, x2, z2, 0, h, nx, nz, u, u2, 0, h / 12.8, cr, cg, cb);
        u = u2;
        if (parapet) {
          // roof parapet: outer face in the wall colour, inner face in shade, and a coping on top
          const PH = 0.9, T = 0.22;
          wallQuad(roofs, x1, z1, x2, z2, h, h + PH, nx, nz, 0, len / 8, 0, PH / 8, cr * 0.96, cg * 0.96, cb * 0.96);
          const ix1 = x1 - nx * T, iz1 = z1 - nz * T, ix2 = x2 - nx * T, iz2 = z2 - nz * T;
          wallQuad(roofs, ix1, iz1, ix2, iz2, h, h + PH, -nx, -nz, 0, len / 8, 0, PH / 8, cr * 0.78, cg * 0.78, cb * 0.78);
          const c0 = roofs.vert(x1, h + PH, z1, 0, 1, 0, 0, 0, cr, cg, cb), c1 = roofs.vert(x2, h + PH, z2, 0, 1, 0, 1, 0, cr, cg, cb);
          const c2 = roofs.vert(ix2, h + PH, iz2, 0, 1, 0, 1, 0.03, cr, cg, cb), c3 = roofs.vert(ix1, h + PH, iz1, 0, 1, 0, 0, 0.03, cr, cg, cb);
          upTri(roofs, c0, c1, c2);
          upTri(roofs, c0, c2, c3);
        }
        if (hidden) continue;

        // street-facing walls get shopfronts, signboards and posters
        if (len > 4 && h > 4) {
          const mx = (x1 + x2) / 2 + nx * 4, mz = (z1 + z2) / 2 + nz * 4;
          const hit = this.graph.nearestEdge(mx, mz, undefined, 0);
          if (hit && hit.dist < hit.edge.width / 2 + 7) {
            // the building's real name, high on its street front, the way hospitals, colleges and
            // markets announce themselves
            if (b.n && !named && len > 6 && h >= 6 && !hidden) {
              const idx = names.add(b.n, "", b.k === "m" ? "mosque" : "building", true);
              if (idx >= 0) {
                named = true;
                const bw = Math.min(len - 1, Math.max(6, Math.min(h > 30 ? 26 : 18, b.n.length * 0.45 + h * 0.12))), s0 = (len - bw) / 2;
                const top = h - 0.5, bh = bw / 8;
                names.quad(idx, x1 + ex * s0, z1 + ez * s0, x1 + ex * (s0 + bw), z1 + ez * (s0 + bw), top - bh, top, nx, nz, 0.62);
              }
            }
            // chajjas: concrete sunshade bands that stick out over each floor's windows, lined up with
            // the ones painted in the facade texture, so street fronts have real relief and shadow
            if (!isGlass && b.k !== "m") {
              const lc = Math.min(1, cr * 1.04), lg = Math.min(1, cg * 1.04), lb = Math.min(1, cb * 1.04);
              for (let y = 2 * 3.2 - 0.4; y < h - 0.6; y += 3.2) ledge(roofs, x1, z1, x2, z2, nx, nz, y, 0.55, 0.12, lc, lg, lb);
              // window AC units hung on the street face here and there
              if (len > 5)
                for (let y = 3.2 + 1.1; y < h - 1.6; y += 3.2) {
                  if (r() > 0.16) continue;
                  const d = 1 + r() * (len - 2);
                  const ax = x1 + ex * d + nx * 0.3, az = z1 + ez * d + nz * 0.3;
                  rbox(frames, ax, az, y, ex, ez, 0.42, 0.28, 0.3, 0.86, 0.86, 0.84);
                }
            }
            // a row of shops along the whole street side, each with its own signboard
            let s0 = 0.25;
            while (s0 < len - 2.5) {
              const w = Math.min(len - 0.25 - s0, 3.5 + r() * 2.5);
              if (w < 2.2) break;
              const ax = x1 + ex * s0, az = z1 + ez * s0;
              const bx = ax + ex * w, bz = az + ez * w;
              const sf = atlas.shopfronts[(r() * atlas.shopfronts.length) | 0];
              wallQuad(street, ax, az, bx, bz, 0, 2.8, nx, nz, sf.u0, sf.u1, sf.v0, sf.v1, 1, 1, 1, 0.06, true);
              // the real business standing here, if OpenStreetMap knows one within reach
              let real = -1;
              if (shops.length) {
                const sx = (ax + bx) / 2 + nx * 3, sz = (az + bz) / 2 + nz * 3;
                let bd = 30 * 30, bi = -1;
                for (let k = 0; k < shops.length; k++) {
                  const sp = shops[k];
                  if (sp.used) continue;
                  const dd = (sp.x - sx) ** 2 + (sp.z - sz) ** 2;
                  if (dd < bd) { bd = dd; bi = k; }
                }
                if (bi >= 0) {
                  real = names.add(shops[bi].en, shops[bi].bn, shops[bi].kind);
                  if (real >= 0) shops[bi].used = true;
                }
              }
              if (real >= 0) {
                const top = 2.95 + Math.min(1.1, Math.max(0.6, w / 7));
                names.quad(real, ax + ex * 0.1, az + ez * 0.1, bx - ex * 0.1, bz - ez * 0.1, 2.95, top, nx, nz, 0.12);
              } else if (r() < 0.85) {
                const sg = atlas.signs[(r() * atlas.signs.length) | 0];
                const top = 3.6 + r() * 0.5;
                wallQuad(street, ax + ex * 0.1, az + ez * 0.1, bx - ex * 0.1, bz - ez * 0.1, 2.95, top, nx, nz, sg.u0, sg.u0 + (sg.u1 - sg.u0) * (w / 9), sg.v0, sg.v1, 1, 1, 1, 0.12, true);
              }
              s0 += w + 0.25;
            }
            const posters = (r() * 4) | 0;
            for (let k = 0; k < posters; k++) {
              const ps = atlas.posters[(r() * atlas.posters.length) | 0];
              const pw = 0.7 + r() * 0.3;
              const at = 0.2 + r() * Math.max(0.1, len - pw - 0.4);
              const py = 1.1 + r() * 1.2;
              const px = x1 + ex * at, pz = z1 + ez * at;
              wallQuad(street, px, pz, px + ex * pw, pz + ez * pw, py, py + pw * 1.0, nx, nz, ps.u0, ps.u1, ps.v0, ps.v1, 1, 1, 1, 0.09 + k * 0.004, true);
            }
            // a billboard on the roof, angled at main-road traffic
            if (!hoarded && h >= 6 && h <= 28 && len > 6.5 && MAJOR_TYPES.has(this.data.roads[hit.edge.road].t) && r() < 0.5) {
              hoarded = true;
              hoarding(boards, frames, x1, z1, ex, ez, len, nx, nz, h + (parapet ? 0.9 : 0), (r() * 8) | 0, r);
            }
          }
        }
      }

      if (hidden) continue;
      // roof
      const pts: THREE.Vector2[] = [];
      for (let i = 0; i < n; i++) pts.push(new THREE.Vector2(p[i * 2], p[i * 2 + 1]));
      const faces = THREE.ShapeUtils.triangulateShape(pts, []);
      const base = roofs.count;
      // whitewashed, plain cement or long-weathered dark slabs
      const rs = 0.72 + r() * 0.3;
      const shedRoof = h <= 4.5 && r() < 0.5;
      const rr = shedRoof ? 0.68 + r() * 0.22 : rs;
      const rg = shedRoof ? 0.36 + r() * 0.22 : rs * 0.99;
      const rb = shedRoof ? 0.30 + r() * 0.15 : rs * 0.98;
      for (const pt of pts) roofs.vert(pt.x, h, pt.y, 0, 1, 0, pt.x / 32, pt.y / 32, rr, rg, rb);
      for (const [a, c, e] of faces) upTri(roofs, base + a, base + c, base + e);

      const area = polyArea(p);
      if (b.k === "m") {
        // mosque: green dome on the roof and a white minaret beside it
        const dr = Math.max(2.5, Math.min(8, Math.sqrt(area) * 0.3));
        domes.push(m4.compose(v.set(cx, h, cz), q.identity(), s.set(dr, dr, dr)).clone());
        const mh = h + 10;
        minarets.push(m4.compose(v.set(cx + dr + 2, mh / 2, cz), q, s.set(1, mh, 1)).clone());
        caps.push(m4.compose(v.set(cx + dr + 2, mh + 1, cz), q, s.set(1, 1, 1)).clone());
      } else if (parapet && h > 8 && area > 70 && r() < 0.55 && hutFits(p, cx, cz, mainAng)) {
        // chilekotha: the stair hut on the roof, with its door and a water tank on top
        const k = 0.9 + r() * 0.08;
        hut(roofs, cx, h, cz, mainAng, cr * k, cg * k, cb * k);
        (r() < 0.5 ? blueTanks : tanks).push(new THREE.Matrix4().makeTranslation(cx, h + 3.47, cz));
      } else if (h > 6 && area > 50 && r() < 0.45 && pointInPoly(cx, cz, p)) {
        const tm = new THREE.Matrix4().makeTranslation(cx + (r() - 0.5) * 2, h + 0.75, cz + (r() - 0.5) * 2);
        if (r() < 0.45) blueTanks.push(tm);
        else tanks.push(tm);
      }
      if (b.k !== "m" && parapet && h > 6 && area > 60) this.roofLife(frames, p, cx, cz, h, mainAng, r, area);
    }

    if (walls.count) mesh(walls.build(true), this.M.wall, true);
    if (glassWalls.count) mesh(glassWalls.build(true), this.M.glassWall, true);
    if (brickWalls.count) mesh(brickWalls.build(true), this.M.brickWall, true);
    if (walls.count || glassWalls.count || brickWalls.count || solid.count) {
      const nw = walls.count, ng = glassWalls.count, nb = brickWalls.count;
      t.wallPos = new Float32Array([...walls.pos, ...glassWalls.pos, ...brickWalls.pos, ...solid.pos]);
      t.wallIdx = new Uint32Array([
        ...walls.idx,
        ...glassWalls.idx.map((i) => i + nw),
        ...brickWalls.idx.map((i) => i + nw + ng),
        ...solid.idx.map((i) => i + nw + ng + nb),
      ]);
    }
    if (roofs.count) mesh(roofs.build(true), this.M.roof);
    if (street.count) mesh(street.build(true), this.M.street).receiveShadow = false;
    if (boards.count) mesh(boards.build(true), this.M.hoarding, true);
    if (frames.count) mesh(frames.build(true), this.M.compound, true);
    inst(this.G.tank, this.M.tank, tanks, true);
    inst(this.G.tank, this.M.blueTank, blueTanks, true);
    inst(this.G.dome, this.M.dome, domes, true);
    inst(this.G.minaret, this.M.white, minarets, true);
    inst(this.G.cap, this.M.dome, caps);
  }

  /**
   * Parked motorbikes and bicycles, tea stalls, skips, benches, bus shelters, hand pumps, cargo vans and
   * transformers along the footpaths of every road, minor lanes included (rules in PROP_RULES). Uses its
   * own seeded generator so the rest of the tile's layout (potholes, carts) is unchanged. The bulky ones
   * add a box to the tile's collision mesh.
   */
  private buildProps(t: Tile, runs: Run[], inst: InstFn): void {
    if (!runs.length) return;
    const r = rng(tileSeed(t.i, t.j) ^ 0x5bd1e995);
    const low = this.quality === "low";
    const kinds = (Object.keys(PROP_RULES) as PropKind[]).filter((k) => !(low && PROP_RULES[k].skipLow) && propParts(k).length);
    const mats = new Map<PropKind, THREE.Matrix4[]>(kinds.map((k) => [k, []]));
    const solid: number[] = [], solidIdx: number[] = [];
    const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
    for (const run of runs) {
      const rd = this.data.roads[run.road];
      if (rd.t === "motorway" || rd.t.endsWith("_link")) continue;
      const major = MAJOR_TYPES.has(rd.t);
      const half = rd.w / 2;
      const gaps = kinds.map((k) => (major ? PROP_RULES[k].major : PROP_RULES[k].minor) * (low && k === "motorbike" ? 2.2 : 1));
      const acc = gaps.map((g) => g * r());
      const p = run.p;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const x1 = p[i], z1 = p[i + 1], x2 = p[i + 2], z2 = p[i + 3];
        const len = Math.hypot(x2 - x1, z2 - z1);
        if (len < 0.01) continue;
        const dx = (x2 - x1) / len, dz = (z2 - z1) / len;
        const lx = dz, lz = -dx;
        for (let dd = 0; dd < len; dd += 3) {
          const x = x1 + dx * dd, z = z1 + dz * dd;
          for (let k = 0; k < kinds.length; k++) {
            if (!gaps[k]) continue;
            acc[k] -= 3;
            if (acc[k] > 0) continue;
            acc[k] = gaps[k] * (0.5 + r());
            const kind = kinds[k], rule = PROP_RULES[kind];
            const side = r() < 0.5 ? 1 : -1;
            const off = half + rule.off + (kind === "motorbike" ? r() * 0.4 : 0);
            const px = x + lx * side * off, pz = z + lz * side * off;
            const near = this.graph.nearestEdge(px, pz, (e) => e.road !== run.road && !e.elev, 1);
            if (near && near.dist < near.edge.width / 2 + (rule.box ? 3 : 1.8)) continue;
            const yaw = rule.face === "along"
              ? Math.atan2(-dx, -dz) + (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.4
              : Math.atan2(lx * side, lz * side);
            q.setFromAxisAngle(up, yaw);
            const n = kind === "motorbike" || kind === "bicycle" ? 1 + ((r() * 3) | 0) : 1; // parked in clusters
            for (let c = 0; c < n; c++) {
              const o = c * 0.75;
              mats.get(kind)!.push(new THREE.Matrix4().compose(v.set(px + dx * o, 0, pz + dz * o), q, s));
            }
            if (rule.box) {
              const [hx, hy, hz] = rule.box, c = Math.cos(yaw), sn = Math.sin(yaw), base = solid.length / 3;
              for (const [ox, oy, oz] of [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1], [-1, 2, -1], [1, 2, -1], [1, 2, 1], [-1, 2, 1]]) {
                const lxp = ox * hx, lzp = oz * hz;
                solid.push(px + lxp * c + lzp * sn, oy * hy / 2, pz - lxp * sn + lzp * c);
              }
              for (const [a, b, d] of [[0, 1, 2], [0, 2, 3], [4, 6, 5], [4, 7, 6], [0, 4, 5], [0, 5, 1], [1, 5, 6], [1, 6, 2], [2, 6, 7], [2, 7, 3], [3, 7, 4], [3, 4, 0]]) solidIdx.push(base + a, base + b, base + d);
            }
          }
        }
      }
    }
    for (const [kind, ms] of mats) {
      if (!ms.length) continue;
      for (const part of propParts(kind)) inst(part.geo, part.mat, ms, true);
    }
    if (solid.length) {
      const n = t.wallPos ? t.wallPos.length / 3 : 0;
      t.wallPos = new Float32Array([...(t.wallPos ?? []), ...solid]);
      t.wallIdx = new Uint32Array([...(t.wallIdx ?? []), ...solidIdx.map((i) => i + n)]);
    }
  }

  private buildStreetLife(t: Tile, runs: Run[], r: () => number, g: THREE.Group, mesh: MeshFn, inst: InstFn): void {
    if (!runs.length) return;
    const lampSpacing = this.quality === "low" ? 60 : 38;
    const lampM: THREE.Matrix4[] = [];
    const poolM: THREE.Matrix4[] = [];
    const poleM: THREE.Matrix4[] = [];
    const potM: THREE.Matrix4[] = [];
    const cartM: THREE.Matrix4[] = [], umbM: THREE.Matrix4[] = [], goodsM: THREE.Matrix4[] = [], sandM: THREE.Matrix4[] = [];
    const umbC: number[] = [], goodsC: number[] = [];
    const wire: number[] = [];
    const banner = new GeoBuilder();
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const s = new THREE.Vector3(1, 1, 1);
    const v = new THREE.Vector3();
    const banners = this.M.atlas.banners;

    for (const run of runs) {
      const rd = this.data.roads[run.road];
      const p = run.p;
      const major = MAJOR_TYPES.has(rd.t);
      const half = rd.w / 2;
      let acc = r() * lampSpacing;
      let poleAcc = r() * 28;
      let bannerAcc = 60 + r() * 120;
      let potAcc = r() * 30;
      let vendAcc = 10 + r() * 30;
      let prevPole: [number, number] | null = null;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const x1 = p[i], z1 = p[i + 1], x2 = p[i + 2], z2 = p[i + 3];
        const len = Math.hypot(x2 - x1, z2 - z1);
        if (len < 0.01) continue;
        const dx = (x2 - x1) / len, dz = (z2 - z1) / len;
        const lx = dz, lz = -dx; // left of travel
        for (let dd = 0; dd < len; dd += 2) {
          const x = x1 + dx * dd, z = z1 + dz * dd;
          if (major) {
            acc += 2;
            if (acc >= lampSpacing) {
              acc = 0;
              const px = x + lx * (half + 1.2), pz = z + lz * (half + 1.2);
              q.setFromAxisAngle(up, Math.atan2(-lx, -lz));
              lampM.push(m.compose(v.set(px, 0, pz), q, s).clone());
              poolM.push(new THREE.Matrix4().makeTranslation(px - lx * 1.6, 0.12, pz - lz * 1.6));
            }
            // hawkers' carts under umbrellas and the odd builder's sand pile on the outer footpath
            vendAcc -= 2;
            if (vendAcc <= 0 && !rd.t.endsWith("_link")) {
              vendAcc = 10 + r() * 24;
              const off = half + 2.2, vx = x + lx * off, vz = z + lz * off;
              const near = this.graph.nearestEdge(vx, vz, (e) => e.road !== run.road && !e.elev, 1);
              if (!(near && near.dist < near.edge.width / 2 + 1.5)) {
                const yaw = Math.atan2(dx, dz) + (r() - 0.5) * 0.3;
                q.setFromAxisAngle(up, yaw);
                if (r() < 0.75) {
                  cartM.push(m.compose(v.set(vx, 0, vz), q, s).clone());
                  goodsM.push(m.compose(v.set(vx, 0.98, vz), q, s).clone());
                  goodsC.push(GOODS[(r() * GOODS.length) | 0]);
                  if (r() < 0.8) {
                    umbM.push(m.compose(v.set(vx + (r() - 0.5) * 0.4, 0, vz + (r() - 0.5) * 0.4), q, s).clone());
                    umbC.push(UMBRELLAS[(r() * UMBRELLAS.length) | 0]);
                  }
                } else {
                  const k = 0.7 + r() * 0.6;
                  sandM.push(m.compose(v.set(vx, 0, vz), q.setFromAxisAngle(up, r() * 6), s.set(k, 0.8 + r() * 0.5, k * (0.8 + r() * 0.4))).clone());
                  s.set(1, 1, 1);
                }
              }
            }
            // the outer footpath (the lamp side) carries utility poles and their sagging cable bundles
            poleAcc += 2;
            const px = x + lx * (half + 3.3), pz = z + lz * (half + 3.3);
            // never on another road's asphalt, nor in a median beside the other carriageway; try 2 m on
            const other = poleAcc >= 30 && this.graph.nearestEdge(px, pz, (e) => e.road !== run.road && !e.elev, 1);
            const blocked = !!other && (other.dist < other.edge.width / 2 + 0.6 || (MAJOR_TYPES.has(this.data.roads[other.edge.road].t) && other.dist < other.edge.width / 2 + 2.5));
            if (poleAcc >= 30 && !blocked && !rd.t.endsWith("_link")) {
              poleAcc = 0;
              poleM.push(m.compose(v.set(px, 0, pz), q.identity(), s).clone());
              if (prevPole) sagCables(wire, prevPole[0], prevPole[1], px, pz, 5 + ((r() * 4) | 0), r);
              if (r() < 0.22) {
                // service drop across the road
                const ox = x - lx * (half + 1), oz = z - lz * (half + 1);
                sagCables(wire, px, pz, ox, oz, 1 + ((r() * 2) | 0), r, 6.9);
              }
              if (r() < 0.4) {
                // a coiled tangle and a hanging loose end
                for (let k = 0; k < 6; k++) wire.push(px, 6.8 - k * 0.12, pz, px + (r() - 0.5) * 1.2, 6.6 - k * 0.12 - r() * 0.4, pz + (r() - 0.5) * 1.2);
                wire.push(px, 6.5, pz, px + (r() - 0.5) * 0.6, 3 + r() * 2, pz + (r() - 0.5) * 0.6);
              }
              if (r() < 0.35 && banners.length) {
                // a vertical festoon banner hung off the pole, facing the traffic
                const rect = banners[(r() * banners.length) | 0];
                wallQuad(banner, px, pz, px - lx * 0.95, pz - lz * 0.95, 3.4, 5.6, dx, dz, rect.u0, rect.u1, rect.v0, rect.v1, 1, 1, 1, 0, false);
              }
              prevPole = [px, pz];
            }
            bannerAcc -= 2;
            if (bannerAcc <= 0 && (rd.t === "primary" || rd.t === "trunk" || rd.t === "secondary")) {
              bannerAcc = 160 + r() * 200;
              const rect = banners[(r() * banners.length) | 0];
              const ax = x + lx * (half + 1), az = z + lz * (half + 1);
              const bx = x - lx * (half + 1), bz = z - lz * (half + 1);
              wallQuad(banner, ax, az, bx, bz, 5.2, 6.2, dx, dz, rect.u0, rect.u1, rect.v0, rect.v1, 1, 1, 1, 0, false);
              wire.push(ax, 6.3, az, bx, 6.3, bz);
            }
          } else {
            poleAcc += 2;
            if (poleAcc >= 28) {
              poleAcc = 0;
              const px = x - lx * (half + 0.6), pz = z - lz * (half + 0.6);
              poleM.push(m.compose(v.set(px, 0, pz), q.identity(), s).clone());
              if (prevPole) {
                // sagging cables + random extra tangle
                sagCables(wire, prevPole[0], prevPole[1], px, pz, 3 + ((r() * 4) | 0), r);
                if (r() < 0.4) wire.push(px, 7, pz, px + (r() - 0.5), 4 + r() * 2, pz + (r() - 0.5));
              }
              prevPole = [px, pz];
            }
          }
          potAcc -= 2;
          if (potAcc <= 0) {
            potAcc = (major ? 45 : 22) + r() * 40;
            const off = (r() - 0.5) * (rd.w - 1.5);
            const ph: Pothole = { x: x + lx * off, z: z + lz * off, r: 0.4 + r() * 0.5 };
            push(this.potGrid, potKey(ph.x, ph.z), ph);
            t.potholes.push(ph);
            potM.push(m.compose(v.set(ph.x, 0.095, ph.z), q.setFromAxisAngle(up, r() * 3), s.set(ph.r, 1, ph.r * (0.6 + r() * 0.5))).clone());
            s.set(1, 1, 1);
          }
        }
      }
    }

    inst(this.G.lamp, this.M.lamp, lampM, true);
    inst(this.G.lampHead, this.M.lampHead, lampM);
    inst(this.G.pool, this.M.pool, poolM);
    inst(this.G.pole, this.M.pole, poleM, true);
    inst(this.G.cart, this.M.cart, cartM, true);
    inst(this.G.sand, this.M.sand, sandM, true);
    const colour = (im: THREE.InstancedMesh | null, cs: number[]) => {
      if (!im) return;
      cs.forEach((c, k) => im.setColorAt(k, this.col.setHex(c)));
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    };
    colour(inst(this.G.goods, this.M.goods, goodsM), goodsC);
    colour(inst(this.G.umbrella, this.M.umbrella, umbM, true), umbC);
    const pot = inst(this.G.pothole, this.M.pothole, potM);
    if (pot) pot.receiveShadow = true;
    if (wire.length) {
      const wg = new THREE.BufferGeometry();
      wg.setAttribute("position", new THREE.Float32BufferAttribute(wire, 3));
      t.geos.push(wg);
      g.add(new THREE.LineSegments(wg, this.M.wire));
    }
    if (banner.count) mesh(banner.build(true), this.M.banner).receiveShadow = false;
  }

  /**
   * Main-road dressing. Dual carriageways are two one-way ways side by side: where this one has its
   * opposite number alongside, fill the gap with a raised, planted median (built once, by the lower road
   * index) with trees down it. Pavement sides without a partner get a street tree every ~15 m.
   */
  private dressRoad(ri: number, p: number[], r: () => number, median: GeoBuilder, medianKerb: GeoBuilder, trees: [number, number, number][], fence: Fence): void {
    const R = this.data.roads, rd = R[ri];
    const n = p.length / 2;
    if (n < 2) return;
    const nrm: [number, number][] = [];
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      const dx = p[b * 2] - p[a * 2], dz = p[b * 2 + 1] - p[a * 2 + 1];
      const l = Math.hypot(dx, dz) || 1;
      nrm.push([dz / l, -dx / l]); // left normal, as ribbon() uses
    }
    // which side, if any, has the other carriageway, and how wide the gap is at each point
    const partner = (x: number, z: number, side: number, i: number) => {
      const [nx, nz] = nrm[i];
      const probe = rd.w / 2 + 5;
      const hit = this.graph.nearestEdge(x + nx * side * probe, z + nz * side * probe, (e) => {
        const o = R[e.road];
        return e.road !== ri && !e.elev && MAJOR_TYPES.has(o.t) && Math.abs(e.dx * nz - e.dz * nx) > 0.94;
      }, 1);
      if (!hit) return null;
      const across = (hit.x - x) * nx * side + (hit.z - z) * nz * side;
      const gap = across - rd.w / 2 - hit.edge.width / 2;
      return gap > 0.6 && gap < 22 ? { gap, road: hit.edge.road } : null;
    };
    for (const side of [1, -1]) {
      const pieces: { x: number; z: number; w: number; i: number }[][] = [];
      let cur: { x: number; z: number; w: number; i: number }[] | null = null;
      for (let i = 0; i < n; i++) {
        const x = p[i * 2], z = p[i * 2 + 1];
        const hit = partner(x, z, side, i);
        const off = hit ? rd.w / 2 + hit.gap / 2 : 0;
        // medians open at junctions: stop where any crossing road runs close to the strip
        const cross = hit && this.graph.nearestEdge(x + nrm[i][0] * side * off, z + nrm[i][1] * side * off, (e) => !e.elev && Math.abs(e.dx * nrm[i][1] - e.dz * nrm[i][0]) < 0.8, 1);
        if (hit && hit.road > ri && !(cross && cross.dist < cross.edge.width / 2 + 3)) {
          (cur ??= []).push({ x: x + nrm[i][0] * side * off, z: z + nrm[i][1] * side * off, w: hit.gap, i });
          if (cur.length === 1) pieces.push(cur);
        } else {
          cur = null;
          if (!hit && i < n - 1) this.compoundWall(ri, p, i, side, nrm[i], r, fence);
          // a pavement side: street trees, set back from the kerb
          if (!hit && i < n - 1 && r() < 0.55) {
            const len = Math.hypot(p[i * 2 + 2] - x, p[i * 2 + 3] - z);
            for (let s0 = 6 + r() * 6; s0 < len - 4; s0 += 13 + r() * 8) {
              const f = s0 / len, off = rd.w / 2 + 2.3;
              trees.push([x + (p[i * 2 + 2] - x) * f + nrm[i][0] * side * off, z + (p[i * 2 + 3] - z) * f + nrm[i][1] * side * off, 0.55 + r() * 0.35]);
            }
          }
        }
      }
      for (const pc of pieces) {
        if (pc.length < 2) continue;
        strip(median, pc, -0.5, 0.17);
        strip(medianKerb, pc, 0, 0.15);
        let acc = 4 + r() * 4;
        for (let k = 0; k + 1 < pc.length; k++) {
          const a = pc[k], b = pc[k + 1];
          const len = Math.hypot(b.x - a.x, b.z - a.z);
          for (; acc < len; acc += 9 + r() * 5) {
            const f = acc / len;
            if (Math.min(a.w, b.w) >= 1.4) trees.push([a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f, 0.5 + r() * 0.3]);
          }
          acc -= len;
        }
      }
    }
  }

  /**
   * Boundary wall with an iron railing along the back of a main-road footpath, the way Dhaka's
   * compounds, schools and offices meet the street. Left open where a building fronts the
   * footpath, where a side road or lane joins, and at the odd gate.
   */
  private compoundWall(ri: number, p: number[], i: number, side: number, nm: [number, number], r: () => number, f: Fence): void {
    const rd = this.data.roads[ri];
    const ax = p[i * 2], az = p[i * 2 + 1], bx = p[i * 2 + 2], bz = p[i * 2 + 3];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 4) return;
    const off = rd.w / 2 + 4.15, nx = nm[0] * side, nz = nm[1] * side;
    const STEP = 3;
    const steps = Math.floor(len / STEP);
    const open = (k: number) => {
      const fm = ((k + 0.5) * STEP) / len;
      const x = ax + (bx - ax) * fm + nx * off, z = az + (bz - az) * fm + nz * off;
      if (f.built(x + nx * 0.8, z + nz * 0.8) || f.built(x + nx * 3, z + nz * 3) || f.built(x, z)) return true;
      const e = this.graph.nearestEdge(x, z, (g) => g.road !== ri && !g.elev, 1);
      return !!e && e.dist < e.edge.width / 2 + 2.5;
    };
    const color = WALL_TINTS[(r() * WALL_TINTS.length) | 0];
    let run0 = -1;
    const flush = (k1: number) => {
      if (run0 >= 0 && k1 - run0 >= 2) {
        const f0 = (run0 * STEP) / len, f1 = (k1 * STEP) / len;
        wallRun(f, ax + (bx - ax) * f0 + nx * off, az + (bz - az) * f0 + nz * off, ax + (bx - ax) * f1 + nx * off, az + (bz - az) * f1 + nz * off, color);
      }
      run0 = -1;
    };
    for (let k = 0; k < steps; k++) {
      if (open(k) || r() < 0.06) flush(k);
      else if (run0 < 0) run0 = k;
    }
    flush(steps);
  }

  private incoming: Map<number, GEdge[]> | null = null;
  private junctionsByTile: Map<string, GNode[]> | null = null;

  /** Zebra crossings on each main-road arm of the big junctions in a tile, set back past the cross street. */
  private zebras(t: Tile): GeoBuilder {
    const b = new GeoBuilder();
    const S = this.size, x0 = t.i * S, z0 = t.j * S;
    const G = this.graph, R = this.data.roads;
    this.ensureJunctions();
    for (const n of this.junctionsByTile!.get(t.key) ?? []) {
      if (n.x < x0 || n.x >= x0 + S || n.z < z0 || n.z >= z0 + S) continue;
      // every road leaving the junction, whichever way it runs, as a direction away from the node
      const arms: { dx: number; dz: number; e: GEdge }[] = [];
      const add = (e: GEdge, sgn: number) => {
        if (e.elev || R[e.road].t === "service") return; // driveways and yards don't get a crossing
        const dx = e.dx * sgn, dz = e.dz * sgn;
        if (!arms.some((a) => a.dx * dx + a.dz * dz > 0.95)) arms.push({ dx, dz, e });
      };
      for (const id of n.out) add(G.edges[id], 1);
      for (const e of this.incoming!.get(n.id) ?? []) add(e, -1);
      if (arms.length < 3) continue;
      for (const { dx, dz, e } of arms) {
        const rd = R[e.road];
        if (!MAJOR_TYPES.has(rd.t) || rd.t.endsWith("_link")) continue;
        // clear of every other arm's carriageway
        let d = 3;
        for (const o of arms) if (o.e !== e) d = Math.max(d, o.e.width / 2 / Math.max(0.35, Math.abs(o.dx * dz - o.dz * dx)) + 1.5);
        if (e.len < d + 5 || d > 30) continue;
        const cx = n.x + dx * d, cz = n.z + dz * d, ax = dz, az = -dx, hw = e.width / 2 - 0.2, hl = 1.6;
        const y = 0.092;
        const v0 = b.vert(cx + ax * hw - dx * hl, y, cz + az * hw - dz * hl, 0, 1, 0, 0, 0);
        const v1 = b.vert(cx - ax * hw - dx * hl, y, cz - az * hw - dz * hl, 0, 1, 0, hw * 2, 0);
        const v2 = b.vert(cx - ax * hw + dx * hl, y, cz - az * hw + dz * hl, 0, 1, 0, hw * 2, 1);
        const v3 = b.vert(cx + ax * hw + dx * hl, y, cz + az * hw + dz * hl, 0, 1, 0, 0, 1);
        upTri(b, v0, v1, v2);
        upTri(b, v0, v2, v3);
      }
    }
    return b;
  }

  private buildTrees(t: Tile, d: TileData, r: () => number, inst: InstFn, extra: [number, number, number][] = []): void {
    const S = this.size, x0 = t.i * S, z0 = t.j * S;
    const max = TREES_PER_TILE[this.quality];
    const pts: [number, number, number][] = extra.slice(0, max);
    const scatter = (p: number[], bb: Box, per: number) => {
      const ax = Math.max(bb.minX, x0), bx = Math.min(bb.maxX, x0 + S);
      const az = Math.max(bb.minZ, z0), bz = Math.min(bb.maxZ, z0 + S);
      if (ax >= bx || az >= bz) return;
      const count = Math.min(max, Math.floor(((bx - ax) * (bz - az)) / per));
      for (let k = 0; k < count && pts.length < max; k++) {
        const x = ax + r() * (bx - ax), z = az + r() * (bz - az);
        if (pointInPoly(x, z, p)) pts.push([x, z, 0.8 + r() * 0.8]);
      }
    };
    const bank = (p: number[], clip: boolean) => {
      for (let i = 0; i < p.length && pts.length < max; i += 6) {
        const x = p[i], z = p[i + 1];
        if (clip && (x < x0 || x >= x0 + S || z < z0 || z >= z0 + S)) continue;
        if (r() < 0.5) pts.push([x + (r() - 0.5) * 6, z + (r() - 0.5) * 6, 0.9 + r() * 0.6]);
      }
    };
    for (const p of d.parks) scatter(p.p, bbox(p.p), 140);
    for (const { a, box: bb, park } of this.bigAreas) {
      if (bb.maxX < x0 || bb.minX > x0 + S || bb.maxZ < z0 || bb.minZ > z0 + S) continue;
      if (park) scatter(a.p, bb, 140);
      else bank(a.p, true); // trees along the banks of rivers and jheels
    }
    for (const w of d.water) bank(w.p, false);
    if (!pts.length) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const s = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);
    const ms = pts.map(([x, z, sc]) => m.compose(v.set(x, 0, z), q.setFromAxisAngle(up, r() * 6), s.set(sc, sc * (0.9 + r() * 0.4), sc)).clone());
    inst(this.G.trunk, this.M.trunk, ms, true);
    const crown = inst(this.G.crown, this.M.crown, ms, true)!;
    // leaf cards around the solid core break its outline into foliage; no shadow (the core casts it)
    const leaves = inst(this.G.leaves, this.M.leaves, ms, false)!;
    for (let k = 0; k < ms.length; k++) {
      const kind = r();
      // mostly deep tropical greens (mango, rain tree, mahogany), the odd flowering krishnachura
      if (kind < 0.04) this.col.setRGB(0.72, 0.2, 0.1);
      else {
        const g = 0.26 + r() * 0.12;
        this.col.setRGB(g * (0.42 + r() * 0.2), g, g * (0.28 + r() * 0.12));
      }
      crown.setColorAt(k, this.col);
      leaves.setColorAt(k, this.col.multiplyScalar(1.25));
    }
  }

  // ---------------------------------------------------------------- runtime
  /** Pothole under a point, if any (only on built tiles). */
  potholeAt(x: number, z: number): Pothole | null {
    const l = this.potGrid.get(potKey(x, z));
    if (!l) return null;
    for (const p of l) if ((p.x - x) ** 2 + (p.z - z) ** 2 < p.r * p.r) return p;
    return null;
  }

  /** night 0..1, wet 0..1, dt seconds. */
  update(dt: number, night: number, wet: number): void {
    this.signalTime += dt;
    for (const { m, k } of this.nightMats) m.emissiveIntensity = night * k;
    this.nightNow = night;
    (this.M.water.userData.sky as { value: THREE.Color }).value.setRGB(0.77, 0.79, 0.76).multiplyScalar(1 - night * 0.9);
    for (const m of this.tileMats) m.emissiveIntensity = night * 1.1;
    // Pools sell the reach of lamps without the frame cost of a PointLight for every streetlight.
    this.M.pool.opacity = night * 0.82;
    this.M.asphalt.roughness = 0.92 - wet * 0.7;
    this.M.asphalt.metalness = wet * 0.25;
    this.M.asphalt.color.setScalar(1 - wet * 0.35);
    this.M.lane.roughness = this.M.asphalt.roughness;
    this.M.lane.metalness = this.M.asphalt.metalness;
    this.M.lane.color.setScalar(0.95 * (1 - wet * 0.35));
    this.M.paver.roughness = 0.95 - wet * 0.5;
    // signal colours
    const red = new THREE.Color(3, 0.15, 0.1), green = new THREE.Color(0.1, 3, 0.4), amber = new THREE.Color(3, 1.6, 0.1);
    for (const s of this.signals) {
      const ph = (this.signalTime + s.offset) % 15;
      const ew = this.signalGreenEW(s);
      s.heads.forEach((h, i) => {
        const facesEW = i % 2 === 0;
        this.signalHeads.setColorAt(h, facesEW === ew ? (ph > 12 ? amber : green) : red);
      });
    }
    if (this.signalHeads.instanceColor) this.signalHeads.instanceColor.needsUpdate = true;
  }
}

/** Tallest unnamed building kept in the Old Dhaka core (Lalbagh to Sadarghat): twelve floors. */
const OLD_DHAKA_MAX = 38.4;

/** Buildings whose satellite height is known to be wrong, by OSM name: corrected height in metres. */
const HEIGHT_FIX: Record<string, number> = {
  // a low DMC staff building beside the Central Shaheed Minar; the 2.5D raster gives it 51 m
  "3rd class Workers associatioon of DMC, and medical store": 9,
};

/**
 * Repair satellite heights that no real building has. The 2.5D raster sometimes hands a tall neighbour's
 * (or a tree's) height to a sliver of a footprint, which then stands as a 90 m needle on a 25 m² plot. No
 * Dhaka building is much more than four times as tall as it is wide, so cap the height at that, and apply
 * the hand corrections above.
 */
export function saneHeights(d: TileData): TileData {
  for (const b of d.buildings) {
    const fix = b.n ? HEIGHT_FIX[b.n] : undefined;
    if (fix !== undefined) {
      b.h = fix;
      continue;
    }
    if (b.h < 16) continue;
    const p = b.p, n = p.length / 2;
    if (!b.n && b.h > OLD_DHAKA_MAX) {
      // the old city is narrow plots of five to twelve storeys; an unnamed 20-storey glass tower there is raster noise
      let cx = 0, cz = 0;
      for (let i = 0; i < n; i++) { cx += p[i * 2]; cz += p[i * 2 + 1]; }
      cx /= n; cz /= n;
      if (cx > -900 && cx < 2300 && cz > 2700) b.h = OLD_DHAKA_MAX;
    }
    let a = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      a += p[i * 2] * p[j * 2 + 1] - p[j * 2] * p[i * 2 + 1];
    }
    const cap = Math.max(16, 4 * Math.sqrt(Math.abs(a) / 2));
    if (b.h > cap) b.h = Math.round(cap / 3.2) * 3.2;
  }
  return d;
}

const potKey = (x: number, z: number) => `${Math.floor(x / 20)},${Math.floor(z / 20)}`;

function push<K, V>(m: Map<K, V[]>, k: K, v: V): void {
  const l = m.get(k);
  if (l) l.push(v);
  else m.set(k, [v]);
}

/** Materials shared by every tile (created once, never disposed). */
function makeMaterials() {
  const facades = T.facadeTextures();
  const wall = new THREE.MeshStandardMaterial({
    map: facades.map, emissiveMap: facades.emissive, emissive: 0xffffff, emissiveIntensity: 0,
    roughnessMap: facades.rough, roughness: 0.8, vertexColors: true,
  });
  weathered(wall);
  const bricks = T.facadeTextures(true);
  const brickWall = new THREE.MeshStandardMaterial({
    map: bricks.map, emissiveMap: bricks.emissive, emissive: 0xffffff, emissiveIntensity: 0,
    roughnessMap: bricks.rough, roughness: 0.9, vertexColors: true,
  });
  weathered(brickWall);
  const glass = T.glassFacadeTextures();
  const glassWall = new THREE.MeshStandardMaterial({
    map: glass.map, emissiveMap: glass.emissive, emissive: 0xffffff, emissiveIntensity: 0,
    roughnessMap: glass.rough, roughness: 0.25, metalness: 0.35, vertexColors: true,
  });
  const atlas = T.streetAtlas();
  const street = new THREE.MeshStandardMaterial({
    map: atlas.texture, emissiveMap: atlas.emissive, emissive: 0xffffff, emissiveIntensity: 0,
    roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2,
  });
  const banner = street.clone();
  banner.side = THREE.DoubleSide;
  banner.polygonOffset = false;
  const hoardMap = T.hoardingTexture();
  const hoarding = new THREE.MeshStandardMaterial({ map: hoardMap, emissiveMap: hoardMap, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.55 });
  const lampHead = new THREE.MeshStandardMaterial({ color: 0x3b3429, emissive: 0xffb347, emissiveIntensity: 0, toneMapped: false });
  return {
    atlas, wall, brickWall, glassWall, street, banner, lampHead,
    roof: new THREE.MeshStandardMaterial({ map: T.roofTexture(), roughness: 0.9, vertexColors: true }),
    asphalt: new THREE.MeshStandardMaterial({ map: T.asphaltTexture(), roughness: 0.92, metalness: 0, color: 0xffffff }),
    lane: new THREE.MeshStandardMaterial({ map: T.asphaltTexture(false), roughness: 0.92, metalness: 0, color: 0xf2f0ec }),
    paver: new THREE.MeshStandardMaterial({ map: T.paverTexture(), roughness: 0.95, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }),
    kerb: new THREE.MeshStandardMaterial({ map: T.kerbTexture(), roughness: 0.85, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
    grass: new THREE.MeshStandardMaterial({ map: T.grassTexture(), roughness: 1, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 }),
    water: waterMaterial(),
    ballast: new THREE.MeshStandardMaterial({ color: 0x5d564e, roughness: 1 }),
    concrete: new THREE.MeshStandardMaterial({ map: T.concreteTexture(), color: 0xd6d2ca, emissive: 0x1e1c19, roughness: 0.95, side: THREE.DoubleSide }),
    rail: new THREE.MeshStandardMaterial({ color: 0x8a8580, roughness: 0.35, metalness: 0.8 }),
    mast: new THREE.MeshStandardMaterial({ color: 0xa4a8aa, roughness: 0.6, metalness: 0.1 }),
    tank: new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: 0.6 }),
    blueTank: new THREE.MeshStandardMaterial({ color: 0x1e6bb8, roughness: 0.45 }),
    dome: new THREE.MeshStandardMaterial({ color: 0x2e7d4f, roughness: 0.45, metalness: 0.2 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.7 }),
    lamp: new THREE.MeshStandardMaterial({ color: 0x6d6f70, roughness: 0.6, metalness: 0.6 }),
    pole: new THREE.MeshStandardMaterial({ color: 0x9d9890, roughness: 0.9 }),
    cart: new THREE.MeshStandardMaterial({ color: 0x7a5434, roughness: 0.9, flatShading: true }),
    goods: new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true }),
    umbrella: new THREE.MeshStandardMaterial({ roughness: 0.7, flatShading: true, side: THREE.DoubleSide }),
    sand: new THREE.MeshStandardMaterial({ color: 0xc9a56e, roughness: 1, flatShading: true }),
    hoarding,
    zebra: new THREE.MeshStandardMaterial({ map: T.zebraTexture(), roughness: 0.7, alphaTest: 0.5, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    compound: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
    railing: new THREE.MeshStandardMaterial({ map: T.railingTexture(), color: 0x2a2c2a, roughness: 0.6, metalness: 0.4, alphaTest: 0.5 }),
    pothole: new THREE.MeshStandardMaterial({ color: 0x3d3f43, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -4 }),
    pool: new THREE.MeshBasicMaterial({ map: radialTexture("rgba(255,185,92,1)"), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
    wire: new THREE.LineBasicMaterial({ color: 0x151515 }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x4e3b2a, roughness: 1 }),
    crown: new THREE.MeshStandardMaterial({ map: T.leafTexture(true), roughness: 1, emissive: 0x0e1508 }),
    leaves: foliageMaterial(),
    night: [{ m: wall, k: 1.0 }, { m: brickWall, k: 1.0 }, { m: glassWall, k: 1.1 }, { m: street, k: 1.1 }, { m: banner, k: 0.45 }, { m: hoarding, k: 0.5 }, { m: lampHead, k: 8 }],
  };
}

/** Instanced geometry shared by every tile. */
function makeSharedGeometry() {
  const lamp = new GeoBuilder();
  box(lamp, 0, 3.9, 0, 0.18, 7.8, 0.18);
  box(lamp, 0, 7.75, 0.8, 0.1, 0.1, 1.7);
  const pole = new GeoBuilder();
  box(pole, 0, 4, 0, 0.26, 8, 0.26);
  box(pole, 0, 7.3, 0, 1.6, 0.12, 0.12);
  box(pole, 0.5, 6.4, 0, 0.5, 0.6, 0.4); // transformer box
  const pool = new THREE.PlaneGeometry(14, 14);
  pool.rotateX(-Math.PI / 2);
  const pothole = new THREE.CircleGeometry(1, 14);
  pothole.rotateX(-Math.PI / 2);
  return {
    lamp: lamp.build(false),
    lampHead: new THREE.BoxGeometry(0.5, 0.18, 0.9).translate(0, 7.6, 1.6),
    pool,
    pole: pole.build(false),
    pothole,
    tank: new THREE.CylinderGeometry(0.7, 0.75, 1.5, 10),
    dome: new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    minaret: new THREE.CylinderGeometry(0.6, 0.8, 1, 10),
    cap: new THREE.ConeGeometry(0.9, 2, 10),
    trunk: new THREE.CylinderGeometry(0.18, 0.28, 4, 6).translate(0, 2, 0),
    mast: overheadMast(),
    crown: canopy(),
    leaves: leafCards(),
    cart: hawkerCart(),
    goods: goodsHeap(),
    umbrella: umbrella(),
    sand: new THREE.ConeGeometry(0.9, 0.55, 7).translate(0, 0.27, 0),
    unit: new THREE.BoxGeometry(1, 1, 1),
  };
}

/** A road or rail run inside one tile; `e` is the height per point when it is up on a deck. */
interface Run {
  road: number;
  p: number[];
  e?: number[];
}

/** The slice of a way's per-point heights that a tile run covers (undefined when the run is at grade). */
function sliceLift(e: number[] | undefined, i0: number, p: number[]): number[] | undefined {
  if (!e) return undefined;
  const s = e.slice(i0, i0 + p.length / 2);
  return Math.max(...s) > 0.3 ? s : undefined;
}

interface Elevated {
  deck: GeoBuilder;
  col: GeoBuilder;
  piers: THREE.Matrix4[];
  caps: THREE.Matrix4[];
}

const PARAPET = 1.0;
const PIER_SPACING = 32;

/**
 * Concrete box-girder deck under an elevated road or track: fascia and parapets on both edges,
 * a soffit underneath, and a pier with a cap every ~32 m where the deck is high enough to stand on one.
 * The driving surface and parapets also go into `col` for the tile's trimesh collider.
 */
function elevatedDeck(ev: Elevated, p: number[], lift: number[], width: number, thick: number, r: () => number): void {
  const half = width / 2;
  const below = lift.map((y) => y - thick);
  const top = lift.map((y) => y + PARAPET);
  const inner = lift.map((y) => y + 0.02);
  ribbon(ev.deck, p, width + 0.6, -thick, 8, undefined, lift); // soffit
  for (const side of [1, -1]) {
    const outer = offsetLine(p, side * (half + 0.3));
    const face = offsetLine(p, side * half);
    vstrip(ev.deck, outer, below, top);
    vstrip(ev.deck, face, inner, top);
    ribbon(ev.deck, offsetLine(p, side * (half + 0.15)), 0.3, PARAPET, 8, undefined, lift);
    vstrip(ev.col, face, inner, top);
  }
  ribbon(ev.col, p, width, 0, 8, undefined, lift);

  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  let acc = r() * PIER_SPACING;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const x0 = p[i], z0 = p[i + 1], x1 = p[i + 2], z1 = p[i + 3];
    const len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.01) continue;
    q.setFromAxisAngle(up, Math.atan2(-(x1 - x0), -(z1 - z0)));
    while (acc < len) {
      const f = acc / len;
      const h = lift[i / 2] + (lift[i / 2 + 1] - lift[i / 2]) * f - thick;
      if (h > 2.6) {
        const x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f;
        const pw = Math.min(2.2, 1 + width * 0.06);
        ev.piers.push(new THREE.Matrix4().compose(new THREE.Vector3(x, h / 2, z), q, new THREE.Vector3(pw, h, pw)));
        ev.caps.push(new THREE.Matrix4().compose(new THREE.Vector3(x, h - 0.5, z), q, new THREE.Vector3(width * 0.85, 1, pw + 0.4)));
        box(ev.col, x, h / 2, z, pw, h, pw);
      }
      acc += PIER_SPACING;
    }
    acc -= len;
  }
}

/** Vertical strip hanging along a polyline between per-point heights y0 and y1 (render double-sided). */
function vstrip(b: GeoBuilder, line: number[], y0: number[], y1: number[]): void {
  const n = line.length / 2;
  let pb = -1, pt = -1;
  let dist = 0;
  for (let i = 0; i < n; i++) {
    const x = line[i * 2], z = line[i * 2 + 1];
    const a = Math.max(0, i - 1), c = Math.min(n - 1, i + 1);
    const dx = line[c * 2] - line[a * 2], dz = line[c * 2 + 1] - line[a * 2 + 1];
    const l = Math.hypot(dx, dz) || 1;
    if (i > 0) dist += Math.hypot(x - line[i * 2 - 2], z - line[i * 2 - 1]);
    const B = b.vert(x, y0[i], z, dz / l, 0, -dx / l, dist / 8, 0);
    const T = b.vert(x, y1[i], z, dz / l, 0, -dx / l, dist / 8, 1);
    if (pb >= 0) b.quad(pb, B, T, pt);
    pb = B;
    pt = T;
  }
}

/** A polyline shifted sideways by d metres. */
function offsetLine(p: number[], d: number): number[] {
  const out: number[] = [];
  const n = p.length / 2;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
    const dx = p[b * 2] - p[a * 2], dz = p[b * 2 + 1] - p[a * 2 + 1];
    const l = Math.hypot(dx, dz) || 1;
    out.push(p[i * 2] + (dz / l) * d, p[i * 2 + 1] - (dx / l) * d);
  }
  return out;
}

/** Vertical wall quad, front face toward (nx,nz). */
/**
 * Rooftop hoarding: a 2:1 board on two steel legs, set back from the roof edge over a wall that faces
 * a main road. `slot` picks one of the eight faces in the hoarding texture.
 */
function hoarding(
  boards: GeoBuilder, frames: GeoBuilder, x1: number, z1: number, ex: number, ez: number, len: number,
  nx: number, nz: number, roof: number, slot: number, r: () => number,
): void {
  const bw = Math.min(len - 1, 7 + r() * 3), bh = bw / 2;
  const s0 = (len - bw) / 2, set = 0.9;
  const ax = x1 + ex * s0 - nx * set, az = z1 + ez * s0 - nz * set;
  const bx = ax + ex * bw, bz = az + ez * bw;
  const y0 = roof + 1.4 + r() * 0.8, y1 = y0 + bh;
  const u0 = (slot % 2) * 0.5, v1 = 1 - Math.floor(slot / 2) * 0.25;
  wallQuad(boards, ax, az, bx, bz, y0, y1, nx, nz, u0, u0 + 0.5, v1 - 0.25, v1, 1, 1, 1, 0, true);
  const dk = 0.2, st = 0.62; // painted backing sheet, galvanised steel frame
  wallQuad(frames, ax, az, bx, bz, y0, y1, -nx, -nz, 0, 1, 0, 1, 0.46, 0.46, 0.47, 0.08); // back of the board
  // the framing seen from behind: rails and studs standing proud of the sheet, each catching light and shadow
  const bkx = -nx * 0.32, bkz = -nz * 0.32;
  for (const f of [0.06, 0.5, 0.94]) {
    const y = y0 + bh * f;
    wallQuad(frames, ax + bkx, az + bkz, bx + bkx, bz + bkz, y - 0.07, y + 0.07, -nx, -nz, 0, 1, 0, 1, st, st, st, 0.06);
  }
  const studs = Math.max(3, Math.round(bw / 1.6));
  for (let k = 0; k <= studs; k++) {
    const t = k / studs, cx = ax + ex * bw * t + bkx, cz = az + ez * bw * t + bkz;
    wallQuad(frames, cx - ex * 0.06, cz - ez * 0.06, cx + ex * 0.06, cz + ez * 0.06, y0, y1, -nx, -nz, 0, 1, 0, 1, st, st, st, 0);
  }
  wallQuad(frames, ax, az, bx, bz, y0 - 0.2, y0, nx, nz, 0, 1, 0, 1, dk, dk, dk, 0.05); // service ledge
  for (const t of [0.22, 0.78]) {
    const px = ax + ex * bw * t - nx * 0.25, pz = az + ez * bw * t - nz * 0.25, w = 0.12;
    for (const [dx, dz, qx, qz] of [[ex, ez, nx, nz], [nx, nz, ex, ez]])
      for (const sgn of [1, -1])
        wallQuad(frames, px - dx * w, pz - dz * w, px + dx * w, pz + dz * w, roof, y0 + bh * 0.7, qx * sgn, qz * sgn, 0, 1, 0, 1, dk, dk, dk, w);
  }
}

/**
 * Real names for one tile's signs, gathered while the tile is built and drawn onto one sign sheet at the
 * end (the sheet's layout is only known once every name is in).
 */
export class NameSigns {
  static readonly MAX = 64;
  /** cells kept back for building and street names, so a busy bazaar's shops cannot crowd them out */
  reserved = 0;
  /** the sign cells in sheet order (read by tests) */
  readonly names: { en: string; bn: string; kind: string }[] = [];
  private readonly quads: { i: number; c: number[]; nx: number; nz: number; off: number }[] = [];

  private readonly seen = new Map<string, number>();

  /** Index of the sign cell for this name (shared when the same name is signed twice), or -1 when the sheet is full. */
  add(en: string, bn: string, kind: string, priority = false): number {
    // names mapped only in Bangla go on the Bangla line, in a Bangla face
    if (!bn && /[\u0980-\u09FF]/.test(en)) [en, bn] = ["", en];
    const key = `${en}|${bn}|${kind}`;
    const had = this.seen.get(key);
    if (had !== undefined) return had;
    if (this.names.length >= NameSigns.MAX - (priority ? 0 : this.reserved)) return -1;
    if (priority && this.reserved > 0) this.reserved--;
    this.names.push({ en, bn, kind });
    this.seen.set(key, this.names.length - 1);
    return this.names.length - 1;
  }

  quad(i: number, x1: number, z1: number, x2: number, z2: number, y0: number, y1: number, nx: number, nz: number, off: number): void {
    this.quads.push({ i, c: [x1, z1, x2, z2, y0, y1], nx, nz, off });
  }

  build(): { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial } | null {
    if (!this.quads.length) return null;
    const sheet = T.nameSignSheet(this.names);
    const b = new GeoBuilder();
    for (const { i, c, nx, nz, off } of this.quads) {
      const cell = sheet.cells[i];
      if (!cell) continue;
      wallQuad(b, c[0], c[1], c[2], c[3], c[4], c[5], nx, nz, cell.u0, cell.u1, cell.v0, cell.v1, 1, 1, 1, off, true);
    }
    const mat = new THREE.MeshStandardMaterial({
      map: sheet.map, emissiveMap: sheet.glow, emissive: 0xffffff, emissiveIntensity: 0,
      roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2,
    });
    return { geo: b.build(false), mat };
  }
}

/** An oriented box: centre (cx, cy, cz), long axis (tx, tz), half sizes along it, up, and across. */
/** `obox` without its underside, for things that sit on a roof or the ground and are never seen from below. */
function rbox(
  b: GeoBuilder, cx: number, cz: number, cy: number, tx: number, tz: number,
  ha: number, hh: number, hc: number, r: number, g: number, bl: number,
): void {
  const nx = -tz, nz = tx;
  const P = (sa: number, sc: number): [number, number] => [cx + tx * ha * sa + nx * hc * sc, cz + tz * ha * sa + nz * hc * sc];
  const y0 = cy - hh, y1 = cy + hh;
  const c = [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)];
  const sides: [number, number, number, number][] = [[0, 1, -nx, -nz], [1, 2, tx, tz], [2, 3, nx, nz], [3, 0, -tx, -tz]];
  for (const [i, j, ox, oz] of sides) wallQuad(b, c[i][0], c[i][1], c[j][0], c[j][1], y0, y1, ox, oz, 0, 0, 0, 0, r, g, bl);
  const top = c.map(([x, z]) => b.vert(x, y1, z, 0, 1, 0, 0, 0, r, g, bl));
  upTri(b, top[0], top[1], top[2]);
  upTri(b, top[0], top[2], top[3]);
}

function obox(
  b: GeoBuilder, cx: number, cz: number, cy: number, tx: number, tz: number,
  ha: number, hh: number, hc: number, r: number, g: number, bl: number,
): void {
  const nx = -tz, nz = tx;
  const P = (sa: number, sc: number): [number, number] => [cx + tx * ha * sa + nx * hc * sc, cz + tz * ha * sa + nz * hc * sc];
  const y0 = cy - hh, y1 = cy + hh;
  const c = [P(-1, -1), P(1, -1), P(1, 1), P(-1, 1)];
  const sides: [number, number, number, number][] = [[0, 1, -nx, -nz], [1, 2, tx, tz], [2, 3, nx, nz], [3, 0, -tx, -tz]];
  for (const [i, j, ox, oz] of sides) wallQuad(b, c[i][0], c[i][1], c[j][0], c[j][1], y0, y1, ox, oz, 0, 0, 0, 0, r, g, bl);
  const top = c.map(([x, z]) => b.vert(x, y1, z, 0, 1, 0, 0, 0, r, g, bl));
  upTri(b, top[0], top[1], top[2]);
  upTri(b, top[0], top[2], top[3]);
  const bot = c.map(([x, z]) => b.vert(x, y0, z, 0, -1, 0, 0, 0, r * 0.7, g * 0.7, bl * 0.7));
  downTri(b, bot[0], bot[1], bot[2]);
  downTri(b, bot[0], bot[2], bot[3]);
}

/** A thin horizontal slab along a wall, sticking out `depth` along its outward normal. */
function ledge(
  b: GeoBuilder, x1: number, z1: number, x2: number, z2: number, nx: number, nz: number,
  y: number, depth: number, thick: number, r: number, g: number, bl: number,
): void {
  const ox = nx * depth, oz = nz * depth;
  wallQuad(b, x1 + ox, z1 + oz, x2 + ox, z2 + oz, y - thick, y, nx, nz, 0, 0, 0, 0, r, g, bl);
  const t0 = b.vert(x1, y, z1, 0, 1, 0, 0, 0, r, g, bl), t1 = b.vert(x2, y, z2, 0, 1, 0, 0, 0, r, g, bl);
  const t2 = b.vert(x2 + ox, y, z2 + oz, 0, 1, 0, 0, 0, r, g, bl), t3 = b.vert(x1 + ox, y, z1 + oz, 0, 1, 0, 0, 0, r, g, bl);
  upTri(b, t0, t1, t2);
  upTri(b, t0, t2, t3);
  // underside, in shade, wound to face down
  const k = 0.7, yb = y - thick;
  const d0 = b.vert(x1, yb, z1, 0, -1, 0, 0, 0, r * k, g * k, bl * k), d1 = b.vert(x2, yb, z2, 0, -1, 0, 0, 0, r * k, g * k, bl * k);
  const d2 = b.vert(x2 + ox, yb, z2 + oz, 0, -1, 0, 0, 0, r * k, g * k, bl * k), d3 = b.vert(x1 + ox, yb, z1 + oz, 0, -1, 0, 0, 0, r * k, g * k, bl * k);
  downTri(b, d0, d1, d2);
  downTri(b, d0, d2, d3);
}

function downTri(b: GeoBuilder, a: number, c: number, d: number): void {
  const P = b.pos;
  const ny = (P[c * 3 + 2] - P[a * 3 + 2]) * (P[d * 3] - P[a * 3]) - (P[c * 3] - P[a * 3]) * (P[d * 3 + 2] - P[a * 3 + 2]);
  if (ny >= 0) b.tri(a, d, c);
  else b.tri(a, c, d);
}

function wallQuad(
  b: GeoBuilder, x1: number, z1: number, x2: number, z2: number, y0: number, y1: number,
  nx: number, nz: number, u0: number, u1: number, v0: number, v1: number,
  r: number, g: number, bl: number, offset = 0, atlas = false,
): void {
  // right-hand direction when looking at the wall from outside
  const rx = nz, rz = -nx;
  let ax = x1, az = z1, bx = x2, bz = z2;
  let ua = u0, ub = u1;
  if ((x2 - x1) * rx + (z2 - z1) * rz < 0) {
    ax = x2; az = z2; bx = x1; bz = z1;
    if (!atlas) { ua = u1; ub = u0; }
  }
  ax += nx * offset; az += nz * offset; bx += nx * offset; bz += nz * offset;
  const BL = b.vert(ax, y0, az, nx, 0, nz, ua, v0, r, g, bl);
  const BR = b.vert(bx, y0, bz, nx, 0, nz, ub, v0, r, g, bl);
  const TR = b.vert(bx, y1, bz, nx, 0, nz, ub, v1, r, g, bl);
  const TL = b.vert(ax, y1, az, nx, 0, nz, ua, v1, r, g, bl);
  b.quad(BL, BR, TR, TL);
}

/**
 * Flat strip through centre points with a per-point width (plus `grow` metres), at height y.
 * Used for medians, whose width follows the gap between the two carriageways.
 */
function strip(b: GeoBuilder, pc: { x: number; z: number; w: number }[], grow: number, y: number): void {
  let prevL = -1, prevR = -1, v = 0;
  for (let i = 0; i < pc.length; i++) {
    const a = pc[Math.max(0, i - 1)], c = pc[Math.min(pc.length - 1, i + 1)];
    const dx = c.x - a.x, dz = c.z - a.z, l = Math.hypot(dx, dz) || 1;
    const nx = dz / l, nz = -dx / l, h = Math.max(0.2, pc[i].w / 2 + grow / 2);
    if (i > 0) v += Math.hypot(pc[i].x - pc[i - 1].x, pc[i].z - pc[i - 1].z) / 2;
    const L = b.vert(pc[i].x + nx * h, y, pc[i].z + nz * h, 0, 1, 0, 0, v);
    const Rr = b.vert(pc[i].x - nx * h, y, pc[i].z - nz * h, 0, 1, 0, 1, v);
    if (prevL >= 0) {
      b.tri(prevL, prevR, Rr);
      b.tri(prevL, Rr, L);
    }
    prevL = L;
    prevR = Rr;
  }
}

interface Fence {
  wall: GeoBuilder;
  rail: GeoBuilder;
  col: GeoBuilder;
  built: (x: number, z: number) => boolean;
}

const WALL_TINTS: [number, number, number][] = [
  [0.86, 0.82, 0.72], [0.9, 0.86, 0.74], [0.8, 0.8, 0.77], [0.88, 0.78, 0.7], [0.76, 0.8, 0.74],
];

/** Point-in-any-building test over a tile's footprints, bucketed on a 16 m grid. */
function buildingLookup(bs: { p: number[] }[]): (x: number, z: number) => boolean {
  const C = 16, grid = new Map<string, number[][]>();
  for (const b of bs) {
    const bb = bbox(b.p);
    for (let gx = Math.floor(bb.minX / C); gx <= Math.floor(bb.maxX / C); gx++)
      for (let gz = Math.floor(bb.minZ / C); gz <= Math.floor(bb.maxZ / C); gz++) {
        const k = gx + "," + gz;
        let l = grid.get(k);
        if (!l) grid.set(k, (l = []));
        l.push(b.p);
      }
  }
  return (x, z) => {
    const l = grid.get(Math.floor(x / C) + "," + Math.floor(z / C));
    return !!l && l.some((p) => pointInPoly(x, z, p));
  };
}

/** A plastered wall 0.9 m high with pillars and an iron railing on top, from (ax,az) to (bx,bz). */
function wallRun(f: Fence, ax: number, az: number, bx: number, bz: number, [cr, cg, cb]: [number, number, number]): void {
  const len = Math.hypot(bx - ax, bz - az);
  const dx = (bx - ax) / len, dz = (bz - az) / len, nx = dz, nz = -dx;
  const prism = (b: GeoBuilder, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, th: number, colors: boolean) => {
    const hx = nx * th / 2, hz = nz * th / 2;
    const c = [[x0 + hx, z0 + hz], [x1 + hx, z1 + hz], [x1 - hx, z1 - hz], [x0 - hx, z0 - hz]];
    const l = Math.hypot(x1 - x0, z1 - z0);
    const shade = (y: number) => (colors ? (y < 0.2 ? 0.62 : 1) : 1);
    for (let s = 0; s < 4; s++) {
      const [p0, p1] = [c[s], c[(s + 1) % 4]];
      const ex = p1[0] - p0[0], ez = p1[1] - p0[1], el = Math.hypot(ex, ez) || 1;
      const fnx = ez / el, fnz = -ex / el;
      const ul = s % 2 === 0 ? l : th;
      const a = b.vert(p0[0], y0, p0[1], fnx, 0, fnz, 0, 0, cr * shade(y0), cg * shade(y0), cb * shade(y0));
      const q = b.vert(p1[0], y0, p1[1], fnx, 0, fnz, ul, 0, cr * shade(y0), cg * shade(y0), cb * shade(y0));
      const w = b.vert(p1[0], y1, p1[1], fnx, 0, fnz, ul, y1 - y0, cr, cg, cb);
      const e = b.vert(p0[0], y1, p0[1], fnx, 0, fnz, 0, y1 - y0, cr, cg, cb);
      b.tri(a, q, w);
      b.tri(a, w, e);
    }
    const t = c.map(([x, z]) => b.vert(x, y1, z, 0, 1, 0, 0, 0, cr * 0.92, cg * 0.92, cb * 0.92));
    b.tri(t[0], t[2], t[1]);
    b.tri(t[0], t[3], t[2]);
  };
  prism(f.wall, ax, az, bx, bz, 0, 0.9, 0.22, true);
  prism(f.col, ax, az, bx, bz, 0, 1.8, 0.22, false);
  // pillars every ~3 m
  const np = Math.max(1, Math.round(len / 3));
  for (let k = 0; k <= np; k++) {
    const x = ax + dx * (len * k / np), z = az + dz * (len * k / np);
    prism(f.wall, x - dx * 0.18, z - dz * 0.18, x + dx * 0.18, z + dz * 0.18, 0, 1.95, 0.36, true);
  }
  // railing panel (alpha-tested bars), both faces
  const r = f.rail;
  for (const s of [1, -1]) {
    const a = r.vert(ax, 0.9, az, nx * s, 0, nz * s, 0, 0);
    const b = r.vert(bx, 0.9, bz, nx * s, 0, nz * s, len, 0);
    const c = r.vert(bx, 1.8, bz, nx * s, 0, nz * s, len, 1);
    const d = r.vert(ax, 1.8, az, nx * s, 0, nz * s, 0, 1);
    if (s === 1) { r.tri(a, b, c); r.tri(a, c, d); } else { r.tri(a, c, b); r.tri(a, d, c); }
  }
}

/** `count` cables sagging between two pole tops, stacked downward from `top`, as line segments. */
function sagCables(wire: number[], ax: number, az: number, bx: number, bz: number, count: number, r: () => number, top = 7.2): void {
  const len = Math.hypot(bx - ax, bz - az);
  if (len < 1 || len > 60) return;
  const segs = 8;
  for (let c = 0; c < count; c++) {
    const y0 = top - c * 0.28, sag = 0.5 + r() * 1.3;
    for (let k = 0; k < segs; k++) {
      const t0 = k / segs, t1 = (k + 1) / segs;
      wire.push(
        ax + (bx - ax) * t0, y0 - Math.sin(t0 * Math.PI) * sag, az + (bz - az) * t0,
        ax + (bx - ax) * t1, y0 - Math.sin(t1 * Math.PI) * sag, az + (bz - az) * t1,
      );
    }
  }
}

const UMBRELLAS = [0x2f6fd0, 0x2f6fd0, 0xd23b2c, 0xe8a21b, 0x2b8a4b, 0xf2f2ee];
const GOODS = [0xe08a1e, 0x8fbf3a, 0xd23b2c, 0xe6c93a, 0x5e8f2f, 0xb5651d];

const merged = (parts: THREE.BufferGeometry[]): THREE.BufferGeometry => mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;

/** A wooden push cart: a tray on legs with two bicycle wheels, about 1.8 x 0.9 m, long axis along z. */
function hawkerCart(): THREE.BufferGeometry {
  const wheel = (x: number) => new THREE.CylinderGeometry(0.32, 0.32, 0.06, 10).rotateZ(Math.PI / 2).translate(x, 0.32, 0.35);
  return merged([
    new THREE.BoxGeometry(0.9, 0.1, 1.8).translate(0, 0.85, 0),
    new THREE.BoxGeometry(0.92, 0.14, 0.05).translate(0, 0.95, 0.88),
    new THREE.BoxGeometry(0.92, 0.14, 0.05).translate(0, 0.95, -0.88),
    new THREE.BoxGeometry(0.06, 0.8, 0.06).translate(0.38, 0.4, -0.8),
    new THREE.BoxGeometry(0.06, 0.8, 0.06).translate(-0.38, 0.4, -0.8),
    new THREE.BoxGeometry(0.04, 0.04, 0.7).translate(0.3, 0.9, 1.2),
    new THREE.BoxGeometry(0.04, 0.04, 0.7).translate(-0.3, 0.9, 1.2),
    wheel(0.48),
    wheel(-0.48),
  ]);
}

/** Fruit or vegetables heaped on the cart tray (coloured per instance). */
function goodsHeap(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) parts.push(new THREE.IcosahedronGeometry(0.2 + (i % 3) * 0.04, 0).translate(((i % 2) - 0.5) * 0.4, 0.08 + (i % 3) * 0.05, -0.6 + i * 0.24));
  return merged(parts);
}

/** A big market umbrella on a pole beside the cart (canopy coloured per instance). */
function umbrella(): THREE.BufferGeometry {
  return merged([
    new THREE.ConeGeometry(1.25, 0.45, 8, 1, true).translate(0, 2.35, 0),
    new THREE.CylinderGeometry(0.025, 0.025, 2.3, 5).translate(0, 1.15, 0),
  ]);
}

/**
 * An overhead-line mast on a metro viaduct, at the deck edge (local +x is away from the track): an
 * H-section post with a cantilever arm and a dropper reaching back over the track's centreline.
 */
function overheadMast(): THREE.BufferGeometry {
  return mergeGeometries([
    new THREE.BoxGeometry(0.25, 6.2, 0.25).translate(0, 3.1, 0),
    new THREE.BoxGeometry(2.9, 0.12, 0.12).translate(-1.35, 5.6, 0),
    new THREE.BoxGeometry(2.7, 0.08, 0.08).translate(-1.3, 4.9, 0).rotateZ(0),
    new THREE.BoxGeometry(0.06, 0.8, 0.06).translate(-2.5, 5.2, 0),
  ])!;
}

/**
 * World-space weathering over the tiling facade texture: broad patches of older and newer paint, monsoon
 * streaks running down the wall, and the splash grime of the street along the base. Being keyed to world
 * position rather than UV, it breaks up the repeat and no two walls weather alike.
 */
function weathered(m: THREE.MeshStandardMaterial): void {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWPos;")
      .replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        {
          vec4 wp = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
          #endif
          vWPos = (modelMatrix * wp).xyz;
        }`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWPos;
        float wHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float wNoise(vec3 x) {
          vec3 i = floor(x), f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(wHash(i), wHash(i + vec3(1, 0, 0)), f.x), mix(wHash(i + vec3(0, 1, 0)), wHash(i + vec3(1, 1, 0)), f.x), f.y),
                     mix(mix(wHash(i + vec3(0, 0, 1)), wHash(i + vec3(1, 0, 1)), f.x), mix(wHash(i + vec3(0, 1, 1)), wHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
        }`,
      )
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        {
          vec3 wp = vWPos;
          float patchy = wNoise(wp * 0.045) * 0.65 + wNoise(wp * 0.13) * 0.35;
          diffuseColor.rgb *= 0.84 + 0.26 * patchy;
          float col = wNoise(wp * vec3(1.6, 0.05, 1.6));
          float streak = smoothstep(0.55, 0.9, col) * smoothstep(0.25, 0.6, wNoise(wp * vec3(0.25, 0.02, 0.25) + 5.0));
          diffuseColor.rgb *= 1.0 - 0.3 * streak;
          float edge = 0.8 + 0.9 * wNoise(wp * vec3(0.9, 0.0, 0.9) + 11.0);
          float base = 1.0 - smoothstep(0.0, edge, wp.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.6, 0.56, 0.5), base * 0.75);
        }`,
      );
  };
}

/**
 * Rivers, lakes and canals. With no environment map a glossy surface reflects nothing and reads as black,
 * so the water takes the hazy sky colour by Fresnel: dark and murky looking straight down, a pale band of
 * reflected sky toward the far bank. `uniforms.sky` is dimmed at night by City.update.
 */
function waterMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: T.waterTexture(), roughness: 0.3, metalness: 0, color: 0xa9bdb4 });
  const sky = { value: new THREE.Color(0xc4c9c2) };
  m.userData.sky = sky;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.waterSky = sky;
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 waterSky;")
      .replace(
        "#include <opaque_fragment>",
        `{
          float fres = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 4.0);
          outgoingLight = mix(outgoingLight, waterSky, 0.04 + 0.42 * fres);
        }
        #include <opaque_fragment>`,
      );
  };
  return m;
}

/**
 * Alpha-tested leaf cards. Mipmapping averages leaf and gap together, so far trees would fade below the
 * alpha test and go bald; the alpha is scaled up with the mip level so a crown keeps its coverage at range.
 */
function foliageMaterial(): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: T.leafTexture(), roughness: 0.85, alphaTest: 0.42, side: THREE.DoubleSide, emissive: 0x0e1508 });
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      "#include <alphatest_fragment>",
      `{
        vec2 px = vMapUv * 256.0;
        float lod = max(0.0, 0.5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px)))));
        diffuseColor.a *= 1.0 + lod * 0.28;
      }
      #include <alphatest_fragment>`,
    );
  };
  return m;
}

/** Leaf clusters a crown is built from: [x, y, z, radius]. */
const CROWN: [number, number, number, number][] = [
  [0, 5.0, 0, 2.3], [1.3, 5.5, 0.5, 1.7], [-1.1, 5.7, -0.6, 1.8], [0.2, 6.5, -0.2, 1.6], [-0.4, 5.2, 1.3, 1.5], [0.9, 6.0, -1.2, 1.4],
];

/** The dense, shaded core of a crown, a little inside the leaf cards, so the tree never looks hollow. */
function canopy(): THREE.BufferGeometry {
  const geos = CROWN.map(([x, y, z, rad], i) => {
    const g = new THREE.IcosahedronGeometry(rad * 0.7, 1);
    g.rotateY(i * 1.3).rotateX(i * 0.7);
    g.scale(1, 0.8, 1);
    return g.translate(x, y, z);
  });
  return mergeGeometries(geos)!;
}

/**
 * Crossed leaf cards around each cluster, with normals bent outward from the crown's centre so the
 * whole tree shades like one soft mass (lit on top and sun side, dark underneath) instead of showing flat cards.
 */
function leafCards(): THREE.BufferGeometry {
  const r = rng(77);
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const cx = 0, cy = 5.6, cz = 0;
  const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), n = new THREE.Vector3(), p = new THREE.Vector3();
  for (const [x, y, z, rad] of CROWN)
    for (let k = 0; k < 11; k++) {
      // a random card through a point near the cluster's surface
      n.set(r() * 2 - 1, r() * 1.4 - 0.5, r() * 2 - 1).normalize();
      const c = new THREE.Vector3(x, y, z).addScaledVector(n, rad * (0.35 + r() * 0.45));
      e1.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).cross(n).normalize();
      e2.copy(n).cross(e1).normalize();
      const h = rad * (0.75 + r() * 0.35);
      const base = pos.length / 3;
      for (const [a, b, u, v] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]]) {
        p.copy(c).addScaledVector(e1, a * h).addScaledVector(e2, b * h);
        pos.push(p.x, p.y * 1, p.z);
        // bent toward the sky so the underside still catches skylight instead of going black
        const o = new THREE.Vector3(p.x - cx, (p.y - cy) * 1.3, p.z - cz).normalize().add(new THREE.Vector3(0, 0.8, 0)).normalize();
        nor.push(o.x, o.y, o.z);
        uv.push(u, v);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Whether a 3.2 x 3.6 m stair hut centred at (x,z), turned to `ang`, fits on the roof. */
function hutFits(p: number[], x: number, z: number, ang: number): boolean {
  const c = Math.cos(ang), s = Math.sin(ang);
  for (const [a, b] of [[-2.1, -2.3], [2.1, -2.3], [2.1, 2.3], [-2.1, 2.3]]) if (!pointInPoly(x + a * c + b * s, z - a * s + b * c, p)) return false;
  return true;
}

/** Stair hut parts (body, slab, door) as flat vertex lists, built once. `k` picks the tint. */
let HUT: { pos: number[]; nor: number[]; uv: number[]; idx: number[]; k: number }[] | null = null;
function hutParts() {
  if (HUT) return HUT;
  const parts: [THREE.BufferGeometry, number][] = [
    [new THREE.BoxGeometry(3.2, 2.6, 3.6).translate(0, 1.3, 0), 0],
    [new THREE.BoxGeometry(3.5, 0.12, 3.9).translate(0, 2.66, 0), 1], // slab overhang
    [new THREE.BoxGeometry(0.95, 2.0, 0.06).translate(0, 1.0, 1.82), 2], // door
  ];
  HUT = parts.map(([g, k]) => ({
    pos: [...g.getAttribute("position").array], nor: [...g.getAttribute("normal").array],
    uv: [...g.getAttribute("uv").array], idx: [...g.getIndex()!.array], k,
  }));
  return HUT;
}

/** A plastered roof stair hut (3.2 x 2.6 x 3.6 m) with a dark door, turned to `ang`. */
function hut(b: GeoBuilder, x: number, y: number, z: number, ang: number, cr: number, cg: number, cb: number): void {
  const c = Math.cos(ang), s = Math.sin(ang);
  const tints = [[cr, cg, cb], [cr * 1.04, cg * 1.04, cb * 1.04], [0.22, 0.2, 0.19]];
  for (const part of hutParts()) {
    const [r, g, bl] = tints[part.k];
    const base = b.count, P = part.pos, N = part.nor, U = part.uv;
    for (let i = 0; i < P.length / 3; i++) {
      const px = P[i * 3], pz = P[i * 3 + 2], nx = N[i * 3], nz = N[i * 3 + 2];
      // rotateY(ang): x' = x cos + z sin, z' = -x sin + z cos
      b.vert(x + px * c + pz * s, y + P[i * 3 + 1], z - px * s + pz * c, nx * c + nz * s, N[i * 3 + 1], -nx * s + nz * c, U[i * 2] * 0.4, U[i * 2 + 1] * 0.4, r, g, bl);
    }
    for (let i = 0; i < part.idx.length; i += 3) b.tri(base + part.idx[i], base + part.idx[i + 1], base + part.idx[i + 2]);
  }
}

/** Axis-aligned box appended to a builder (centre x,y,z; size w,h,d). */
function box(b: GeoBuilder, x: number, y: number, z: number, w: number, h: number, d: number): void {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  const pos = g.getAttribute("position"), nor = g.getAttribute("normal"), uv = g.getAttribute("uv");
  const base = b.count;
  for (let i = 0; i < pos.count; i++) b.vert(pos.getX(i), pos.getY(i), pos.getZ(i), nor.getX(i), nor.getY(i), nor.getZ(i), uv.getX(i), uv.getY(i));
  const idx = g.getIndex()!;
  for (let i = 0; i < idx.count; i += 3) b.tri(base + idx.getX(i), base + idx.getX(i + 1), base + idx.getX(i + 2));
}

function radialTexture(color: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, color);
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
