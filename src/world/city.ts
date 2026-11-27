import * as THREE from "three";
import type { PhysicsWorld } from "../physics/world";
import { GeoBuilder, ribbon, flatPoly, upTri, rng, pointInPoly, polyArea, centroid } from "./geo";
import * as T from "./textures";
import { RoadGraph, MAJOR_TYPES, type RoadIn } from "./roadgraph";
import { SPOTS } from "./places";

export interface BuildingData {
  h: number;
  p: number[];
  n?: string;
  k?: string;
}
export interface MapData {
  origin: { lat: number; lon: number };
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  attribution: string;
  roads: RoadIn[];
  buildings: BuildingData[];
  water: { p: number[]; n: string }[];
  canals: { p: number[]; w: number }[];
  parks: { p: number[]; n: string }[];
  mosques: number[][];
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

const PALETTE = [
  [0.91, 0.89, 0.84], [0.85, 0.81, 0.75], [0.79, 0.77, 0.72], [0.9, 0.83, 0.7],
  [0.94, 0.85, 0.85], [0.85, 0.89, 0.82], [0.91, 0.86, 0.68], [0.73, 0.7, 0.66],
  [0.81, 0.85, 0.86], [0.66, 0.62, 0.57], [0.95, 0.93, 0.9], [0.86, 0.78, 0.66],
];

const ROAD_Y: Record<string, number> = {
  motorway: 0.08, trunk: 0.075, primary: 0.072, secondary: 0.066, tertiary: 0.06,
  residential: 0.052, living_street: 0.05, service: 0.046, unclassified: 0.055,
};

const CHUNK = 300;
const yieldFrame = () => new Promise<void>((r) => setTimeout(r, 0));

export class City {
  readonly group = new THREE.Group();
  readonly graph: RoadGraph;
  readonly potholes: Pothole[] = [];
  readonly signals: Signal[] = [];
  readonly lamps: THREE.Vector3[] = [];
  private readonly potGrid = new Map<string, Pothole[]>();
  private nightMats: { m: THREE.MeshStandardMaterial; k: number }[] = [];
  private asphalt!: THREE.MeshStandardMaterial;
  private paver!: THREE.MeshStandardMaterial;
  private pools!: THREE.MeshBasicMaterial;
  private signalHeads!: THREE.InstancedMesh;
  private signalTime = 0;
  private readonly rnd = rng(1234);
  private readonly col = new THREE.Color();

  private constructor(readonly data: MapData, private readonly quality: Quality) {
    this.graph = new RoadGraph(data.roads);
  }

  static async load(
    url: string,
    scene: THREE.Scene,
    phys: PhysicsWorld,
    quality: Quality,
    progress: (f: number, label: string) => void,
  ): Promise<City> {
    progress(0.02, "Loading Dhaka map data");
    const data = (await (await fetch(url)).json()) as MapData;
    progress(0.1, "Building road network");
    await yieldFrame();
    const city = new City(data, quality);
    scene.add(city.group);
    city.buildGround(phys);
    progress(0.15, "Laying roads");
    await yieldFrame();
    city.buildRoads();
    progress(0.25, "Filling lakes and parks");
    await yieldFrame();
    city.buildWaterAndParks();
    await city.buildBuildings(phys, (f) => progress(0.3 + f * 0.45, "Raising 13,000 buildings"));
    progress(0.78, "Hanging wires, posters and lights");
    await yieldFrame();
    city.buildStreetLife();
    progress(0.9, "Planting krishnachura trees");
    await yieldFrame();
    city.buildTrees();
    city.buildLandmarks();
    progress(1, "Ready");
    return city;
  }

  // ---------------------------------------------------------------- ground
  private buildGround(phys: PhysicsWorld): void {
    const { minX, maxX, minZ, maxZ } = this.data.bounds;
    const w = maxX - minX + 1600, h = maxZ - minZ + 1600;
    const tex = T.groundTexture();
    tex.repeat.set(w / 40, h / 40);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 1, color: 0xb9ad98 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set((minX + maxX) / 2, 0, (minZ + maxZ) / 2);
    ground.receiveShadow = true;
    this.group.add(ground);
    const { rapier, world } = phys;
    const body = world.createRigidBody(rapier.RigidBodyDesc.fixed().setTranslation((minX + maxX) / 2, -0.5, (minZ + maxZ) / 2));
    world.createCollider(rapier.ColliderDesc.cuboid(w / 2, 0.5, h / 2).setFriction(1.2), body);
  }

  // ---------------------------------------------------------------- roads
  private buildRoads(): void {
    const road = new GeoBuilder();
    const walk = new GeoBuilder();
    this.data.roads.forEach((r, i) => {
      const y = (ROAD_Y[r.t] ?? 0.05) + (i % 7) * 0.0008;
      ribbon(road, r.p, r.w, y, 16);
      if (MAJOR_TYPES.has(r.t) && !r.t.endsWith("_link")) ribbon(walk, r.p, r.w + 6, 0.03, 4);
    });
    const at = T.asphaltTexture();
    this.asphalt = new THREE.MeshStandardMaterial({ map: at, roughness: 0.92, metalness: 0, color: 0xffffff });
    const roads = new THREE.Mesh(road.build(false), this.asphalt);
    roads.receiveShadow = true;
    this.group.add(roads);
    const pt = T.paverTexture();
    this.paver = new THREE.MeshStandardMaterial({ map: pt, roughness: 0.95 });
    const walks = new THREE.Mesh(walk.build(false), this.paver);
    walks.receiveShadow = true;
    this.group.add(walks);
  }

  private buildWaterAndParks(): void {
    const park = new GeoBuilder();
    for (const p of this.data.parks) flatPoly(park, p.p, 0.02, 8);
    const grass = new THREE.Mesh(park.build(false), new THREE.MeshStandardMaterial({ map: T.grassTexture(), roughness: 1 }));
    grass.receiveShadow = true;
    this.group.add(grass);

    const water = new GeoBuilder();
    for (const w of this.data.water) flatPoly(water, w.p, 0.04, 20);
    for (const c of this.data.canals) ribbon(water, c.p, c.w, 0.035, 20);
    const wt = T.waterTexture();
    const wm = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.08, metalness: 0.35, color: 0x9fb7ad });
    this.group.add(new THREE.Mesh(water.build(false), wm));
  }

  // ---------------------------------------------------------------- buildings
  private async buildBuildings(phys: PhysicsWorld, progress: (f: number) => void): Promise<void> {
    const facades = T.facadeTextures();
    const wallMat = new THREE.MeshStandardMaterial({
      map: facades.map,
      emissiveMap: facades.emissive,
      emissive: 0xffffff,
      emissiveIntensity: 0,
      roughnessMap: facades.rough,
      roughness: 0.85,
      vertexColors: true,
    });
    this.nightMats.push({ m: wallMat, k: 1.15 });
    const roofMat = new THREE.MeshStandardMaterial({ map: T.roofTexture(), roughness: 0.95, vertexColors: true });

    const atlas = T.streetAtlas();
    const streetMat = new THREE.MeshStandardMaterial({
      map: atlas.texture,
      emissiveMap: atlas.emissive,
      emissive: 0xffffff,
      emissiveIntensity: 0,
      roughness: 0.8,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    this.nightMats.push({ m: streetMat, k: 0.9 });
    this.streetAtlas = atlas;
    this.streetMat = streetMat;

    const chunks = new Map<string, { walls: GeoBuilder; roofs: GeoBuilder }>();
    const street = new GeoBuilder();
    const tanks: THREE.Matrix4[] = [];
    const domes: { x: number; z: number; h: number; r: number }[] = [];
    const B = this.data.buildings;
    const m4 = new THREE.Matrix4();

    for (let bi = 0; bi < B.length; bi++) {
      const b = B[bi];
      const p = b.p;
      const [cx, cz] = centroid(p);
      const key = `${Math.floor(cx / CHUNK)},${Math.floor(cz / CHUNK)}`;
      let ch = chunks.get(key);
      if (!ch) chunks.set(key, (ch = { walls: new GeoBuilder(), roofs: new GeoBuilder() }));
      const r = this.rnd;
      const pal = b.k === "m" ? [0.95, 0.95, 0.92] : PALETTE[(r() * PALETTE.length) | 0];
      const shade = 0.78 + r() * 0.22;
      const cr = pal[0] * shade, cg = pal[1] * shade, cb = pal[2] * shade;
      const h = b.h;
      const n = p.length / 2;

      // outward normal sign from the longest edge
      let sign = 1;
      {
        let best = 0, bi2 = 0;
        for (let i = 0; i < n; i++) {
          const j = (i + 1) % n;
          const l = Math.hypot(p[j * 2] - p[i * 2], p[j * 2 + 1] - p[i * 2 + 1]);
          if (l > best) { best = l; bi2 = i; }
        }
        const j = (bi2 + 1) % n;
        const ex = (p[j * 2] - p[bi2 * 2]) / best, ez = (p[j * 2 + 1] - p[bi2 * 2 + 1]) / best;
        const mx = (p[j * 2] + p[bi2 * 2]) / 2, mz = (p[j * 2 + 1] + p[bi2 * 2 + 1]) / 2;
        if (pointInPoly(mx + ez * 0.3, mz - ex * 0.3, p)) sign = -1;
      }

      let u = r() * 4;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const x1 = p[i * 2], z1 = p[i * 2 + 1], x2 = p[j * 2], z2 = p[j * 2 + 1];
        const len = Math.hypot(x2 - x1, z2 - z1);
        if (len < 0.05) continue;
        const ex = (x2 - x1) / len, ez = (z2 - z1) / len;
        const nx = ez * sign, nz = -ex * sign;
        const u2 = u + len / 12;
        wallQuad(ch.walls, x1, z1, x2, z2, 0, h, nx, nz, u, u2, 0, h / 12.8, cr, cg, cb);
        u = u2;

        // street-facing walls get shopfronts, signboards and posters
        if (len > 4 && h > 4) {
          const mx = (x1 + x2) / 2 + nx * 4, mz = (z1 + z2) / 2 + nz * 4;
          const hit = this.graph.nearestEdge(mx, mz, undefined, 1);
          if (hit && hit.dist < hit.edge.width / 2 + 7) {
            const w = Math.min(len - 0.6, 5 + r() * 3);
            const s0 = 0.3 + r() * (len - w - 0.6);
            const ax = x1 + ex * s0, az = z1 + ez * s0;
            const bx = ax + ex * w, bz = az + ez * w;
            const sf = atlas.shopfronts[(r() * atlas.shopfronts.length) | 0];
            wallQuad(street, ax, az, bx, bz, 0, 2.8, nx, nz, sf.u0, sf.u1, sf.v0, sf.v1, 1, 1, 1, 0.06, true);
            if (r() < 0.8) {
              const sg = atlas.signs[(r() * atlas.signs.length) | 0];
              const sw = Math.min(w, 2 + r() * 4);
              wallQuad(street, ax, az, ax + ex * sw, az + ez * sw, 3.0, 3.9, nx, nz, sg.u0, sg.u0 + (sg.u1 - sg.u0) * (sw / 9), sg.v0, sg.v1, 1, 1, 1, 0.12, true);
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
          }
        }
      }

      // roof
      const pts: THREE.Vector2[] = [];
      for (let i = 0; i < n; i++) pts.push(new THREE.Vector2(p[i * 2], p[i * 2 + 1]));
      const faces = THREE.ShapeUtils.triangulateShape(pts, []);
      const base = ch.roofs.count;
      const rs = 0.75 + r() * 0.25;
      for (const v of pts) ch.roofs.vert(v.x, h, v.y, 0, 1, 0, v.x / 8, v.y / 8, rs, rs, rs);
      for (const [a, c, d] of faces) upTri(ch.roofs, base + a, base + c, base + d);

      const area = polyArea(p);
      if (b.k === "m") domes.push({ x: cx, z: cz, h, r: Math.min(8, Math.sqrt(area) * 0.3) });
      else if (h > 6 && area > 50 && r() < 0.45 && pointInPoly(cx, cz, p)) {
        m4.makeTranslation(cx + (r() - 0.5) * 2, h + 0.75, cz + (r() - 0.5) * 2);
        tanks.push(m4.clone());
      }

      if (bi % 800 === 0) {
        progress(bi / B.length);
        await yieldFrame();
      }
    }

    // meshes + colliders per chunk
    const { rapier, world } = phys;
    const fixed = world.createRigidBody(rapier.RigidBodyDesc.fixed());
    for (const { walls, roofs } of chunks.values()) {
      const wg = walls.build(true);
      const wm = new THREE.Mesh(wg, wallMat);
      wm.castShadow = this.quality !== "low";
      wm.receiveShadow = true;
      this.group.add(wm);
      const rm = new THREE.Mesh(roofs.build(true), roofMat);
      rm.receiveShadow = true;
      this.group.add(rm);
      world.createCollider(
        rapier.ColliderDesc.trimesh(new Float32Array(walls.pos), new Uint32Array(walls.idx)),
        fixed,
      );
    }
    const sm = new THREE.Mesh(street.build(true), streetMat);
    this.group.add(sm);

    // black plastic rooftop water tanks
    const tankMesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.7, 0.75, 1.5, 10),
      new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: 0.6 }),
      tanks.length,
    );
    tanks.forEach((m, i) => tankMesh.setMatrixAt(i, m));
    tankMesh.castShadow = this.quality !== "low";
    this.group.add(tankMesh);

    // mosque domes and minarets
    const domeMat = new THREE.MeshStandardMaterial({ color: 0x2e7d4f, roughness: 0.45, metalness: 0.2 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.7 });
    const domeGeo = new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const minGeo = new THREE.CylinderGeometry(0.6, 0.8, 1, 10);
    const capGeo = new THREE.ConeGeometry(0.9, 2, 10);
    for (const d of domes) {
      const dome = new THREE.Mesh(domeGeo, domeMat);
      dome.position.set(d.x, d.h, d.z);
      dome.scale.setScalar(Math.max(2.5, d.r));
      this.group.add(dome);
      const mh = d.h + 10;
      const mn = new THREE.Mesh(minGeo, whiteMat);
      mn.scale.set(1, mh, 1);
      mn.position.set(d.x + d.r + 2, mh / 2, d.z);
      this.group.add(mn);
      const cap = new THREE.Mesh(capGeo, domeMat);
      cap.position.set(d.x + d.r + 2, mh + 1, d.z);
      this.group.add(cap);
    }
    this.mosques = domes.map((d) => ({ x: d.x, z: d.z }));
  }

  mosques: { x: number; z: number }[] = [];
  private streetAtlas!: T.StreetAtlas;
  private streetMat!: THREE.MeshStandardMaterial;

  // ---------------------------------------------------------------- street life
  private buildStreetLife(): void {
    const r = this.rnd;
    const lampSpacing = this.quality === "low" ? 60 : 38;
    const lampM: THREE.Matrix4[] = [];
    const poleM: THREE.Matrix4[] = [];
    const wire: number[] = [];
    const potM: THREE.Matrix4[] = [];
    const banner = new GeoBuilder();
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const s = new THREE.Vector3(1, 1, 1);
    const v = new THREE.Vector3();

    this.data.roads.forEach((road) => {
      const p = road.p;
      const major = MAJOR_TYPES.has(road.t);
      const half = road.w / 2;
      let acc = r() * lampSpacing;
      let poleAcc = r() * 28;
      let bannerAcc = 60 + r() * 120;
      let potAcc = r() * 30;
      let prevPole: [number, number] | null = null;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const x1 = p[i], z1 = p[i + 1], x2 = p[i + 2], z2 = p[i + 3];
        const len = Math.hypot(x2 - x1, z2 - z1);
        if (len < 0.01) continue;
        const dx = (x2 - x1) / len, dz = (z2 - z1) / len;
        const lx = dz, lz = -dx; // left of travel
        for (let d = 0; d < len; d += 2) {
          const x = x1 + dx * d, z = z1 + dz * d;
          if (major) {
            acc += 2;
            if (acc >= lampSpacing) {
              acc = 0;
              const px = x + lx * (half + 1.2), pz = z + lz * (half + 1.2);
              q.setFromAxisAngle(up, Math.atan2(-lx, -lz));
              m.compose(v.set(px, 0, pz), q, s);
              lampM.push(m.clone());
              this.lamps.push(new THREE.Vector3(px - lx * 1.6, 7.6, pz - lz * 1.6));
            }
            bannerAcc -= 2;
            if (bannerAcc <= 0 && (road.t === "primary" || road.t === "trunk" || road.t === "secondary")) {
              bannerAcc = 160 + r() * 200;
              const rect = this.streetAtlas.banners[(r() * this.streetAtlas.banners.length) | 0];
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
              m.compose(v.set(px, 0, pz), q.identity(), s);
              poleM.push(m.clone());
              if (prevPole) {
                // three sagging cables + random extra tangle
                const cables = 3 + ((r() * 4) | 0);
                for (let c = 0; c < cables; c++) {
                  const y0 = 7.2 - c * 0.35;
                  const sag = 0.6 + r() * 1.4;
                  const segs = 6;
                  for (let k = 0; k < segs; k++) {
                    const t0 = k / segs, t1 = (k + 1) / segs;
                    const ya = y0 - Math.sin(t0 * Math.PI) * sag, yb = y0 - Math.sin(t1 * Math.PI) * sag;
                    wire.push(
                      prevPole[0] + (px - prevPole[0]) * t0, ya, prevPole[1] + (pz - prevPole[1]) * t0,
                      prevPole[0] + (px - prevPole[0]) * t1, yb, prevPole[1] + (pz - prevPole[1]) * t1,
                    );
                  }
                }
                // dangling coil
                if (r() < 0.4) wire.push(px, 7, pz, px + (r() - 0.5), 4 + r() * 2, pz + (r() - 0.5));
              }
              prevPole = [px, pz];
            }
          }
          potAcc -= 2;
          if (potAcc <= 0) {
            potAcc = (major ? 45 : 22) + r() * 40;
            const off = (r() - 0.5) * (road.w - 1.5);
            const ph: Pothole = { x: x + lx * off, z: z + lz * off, r: 0.5 + r() * 0.9 };
            this.addPothole(ph);
            m.compose(v.set(ph.x, 0.095, ph.z), q.setFromAxisAngle(up, r() * 3), s.set(ph.r, 1, ph.r * (0.6 + r() * 0.5)));
            potM.push(m.clone());
            s.set(1, 1, 1);
          }
        }
      }
    });

    // street lamps (pole + arm + head)
    const lampGeo = new GeoBuilder();
    box(lampGeo, 0, 3.9, 0, 0.18, 7.8, 0.18);
    box(lampGeo, 0, 7.75, 0.8, 0.1, 0.1, 1.7);
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x6d6f70, roughness: 0.6, metalness: 0.6 });
    const lampPoles = new THREE.InstancedMesh(lampGeo.build(false), lampMat, lampM.length);
    const headGeo = new THREE.BoxGeometry(0.5, 0.18, 0.9);
    headGeo.translate(0, 7.6, 1.6);
    const headMat = new THREE.MeshStandardMaterial({ color: 0x333333, emissive: 0xffb347, emissiveIntensity: 0 });
    this.nightMats.push({ m: headMat, k: 6 });
    const heads = new THREE.InstancedMesh(headGeo, headMat, lampM.length);
    lampM.forEach((mm, i) => {
      lampPoles.setMatrixAt(i, mm);
      heads.setMatrixAt(i, mm);
    });
    lampPoles.castShadow = this.quality !== "low";
    this.group.add(lampPoles, heads);

    // sodium light pools on the ground
    const poolTex = radialTexture("rgba(255,190,110,0.9)");
    this.pools = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const poolGeo = new THREE.PlaneGeometry(14, 14);
    poolGeo.rotateX(-Math.PI / 2);
    const pools = new THREE.InstancedMesh(poolGeo, this.pools, this.lamps.length);
    this.lamps.forEach((l, i) => {
      m.makeTranslation(l.x, 0.12, l.z);
      pools.setMatrixAt(i, m);
    });
    this.group.add(pools);

    // concrete electric poles
    const poleGeo = new GeoBuilder();
    box(poleGeo, 0, 4, 0, 0.26, 8, 0.26);
    box(poleGeo, 0, 7.3, 0, 1.6, 0.12, 0.12);
    box(poleGeo, 0.5, 6.4, 0, 0.5, 0.6, 0.4); // transformer box
    const poles = new THREE.InstancedMesh(poleGeo.build(false), new THREE.MeshStandardMaterial({ color: 0x9d9890, roughness: 0.9 }), poleM.length);
    poleM.forEach((mm, i) => poles.setMatrixAt(i, mm));
    poles.castShadow = this.quality !== "low";
    this.group.add(poles);

    const wg = new THREE.BufferGeometry();
    wg.setAttribute("position", new THREE.Float32BufferAttribute(wire, 3));
    this.group.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x151515 })));

    // potholes
    const potGeo = new THREE.CircleGeometry(1, 14);
    potGeo.rotateX(-Math.PI / 2);
    const pot = new THREE.InstancedMesh(
      potGeo,
      new THREE.MeshStandardMaterial({ color: 0x1d1a17, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -4 }),
      potM.length,
    );
    potM.forEach((mm, i) => pot.setMatrixAt(i, mm));
    pot.receiveShadow = true;
    this.group.add(pot);

    // banners (double sided)
    const bannerMat = this.streetMat.clone();
    bannerMat.side = THREE.DoubleSide;
    bannerMat.polygonOffset = false;
    this.nightMats.push({ m: bannerMat, k: 0.3 });
    this.group.add(new THREE.Mesh(banner.build(true), bannerMat));

    this.buildSignals();
  }

  private buildSignals(): void {
    const g = this.graph;
    const picked: { x: number; z: number; node: number }[] = [];
    for (const n of g.nodes) {
      if (!n.major || n.out.length < 3) continue;
      const majorOut = n.out.filter((e) => MAJOR_TYPES.has(this.data.roads[g.edges[e].road].t)).length;
      if (majorOut < 3) continue;
      if (picked.some((p) => Math.hypot(p.x - n.x, p.z - n.z) < 180)) continue;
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

  // ---------------------------------------------------------------- trees
  private buildTrees(): void {
    const r = this.rnd;
    const pts: [number, number, number][] = [];
    const maxTrees = { low: 1500, medium: 3500, high: 6000, ultra: 9000 }[this.quality];
    for (const park of this.data.parks) {
      const a = polyArea(park.p);
      const count = Math.min(200, Math.floor(a / 140));
      let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
      for (let i = 0; i < park.p.length; i += 2) {
        minX = Math.min(minX, park.p[i]); maxX = Math.max(maxX, park.p[i]);
        minZ = Math.min(minZ, park.p[i + 1]); maxZ = Math.max(maxZ, park.p[i + 1]);
      }
      for (let k = 0, tries = 0; k < count && tries < count * 4; tries++) {
        const x = minX + r() * (maxX - minX), z = minZ + r() * (maxZ - minZ);
        if (!pointInPoly(x, z, park.p)) continue;
        pts.push([x, z, 0.8 + r() * 0.8]);
        k++;
      }
      if (pts.length > maxTrees) break;
    }
    // trees around lakes
    for (const w of this.data.water) {
      for (let i = 0; i < w.p.length; i += 6) {
        if (r() < 0.5) pts.push([w.p[i] + (r() - 0.5) * 6, w.p[i + 1] + (r() - 0.5) * 6, 0.9 + r() * 0.6]);
      }
    }
    const n = Math.min(pts.length, maxTrees);
    const trunk = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.18, 0.28, 4, 6).translate(0, 2, 0),
      new THREE.MeshStandardMaterial({ color: 0x4e3b2a, roughness: 1 }),
      n,
    );
    const crownGeo = new THREE.IcosahedronGeometry(2.6, 1).translate(0, 5.2, 0);
    const crown = new THREE.InstancedMesh(crownGeo, new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), n);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const s = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const [x, z, sc] = pts[i];
      m.compose(v.set(x, 0, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6), s.set(sc, sc * (0.9 + r() * 0.4), sc));
      trunk.setMatrixAt(i, m);
      crown.setMatrixAt(i, m);
      const kind = r();
      // krishnachura (flame red), radhachura (yellow), or green
      if (kind < 0.12) this.col.setRGB(0.85, 0.22, 0.1);
      else if (kind < 0.18) this.col.setRGB(0.95, 0.75, 0.15);
      else this.col.setRGB(0.18 + r() * 0.1, 0.35 + r() * 0.15, 0.12 + r() * 0.06);
      crown.setColorAt(i, this.col);
    }
    trunk.castShadow = crown.castShadow = this.quality !== "low";
    this.group.add(trunk, crown);
  }

  // ---------------------------------------------------------------- landmarks
  private buildLandmarks(): void {
    // Central Shaheed Minar (simplified): marble platform, five frames, red sun disc
    const g = new THREE.Group();
    const marble = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.35 });
    const plat = new THREE.Mesh(new THREE.BoxGeometry(34, 1.2, 18), marble);
    plat.position.y = 0.6;
    plat.receiveShadow = true;
    g.add(plat);
    const steps = new THREE.Mesh(new THREE.BoxGeometry(38, 0.5, 22), marble);
    steps.position.y = 0.25;
    g.add(steps);
    const frame = (w: number, h: number, bend: number) => {
      const f = new THREE.Group();
      const bar = (x: number, y: number, bw: number, bh: number) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.5), marble);
        m.position.set(x, y, 0);
        m.castShadow = true;
        f.add(m);
      };
      bar(-w / 2, h / 2, 0.6, h);
      bar(w / 2, h / 2, 0.6, h);
      for (let y = 2; y < h; y += 1.4) bar(0, y, w, 0.12); // the iron-grill lattice look
      if (bend) {
        const top = new THREE.Group();
        const tb = (x: number) => {
          const m = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5, 0.5), marble);
          m.position.set(x, 2.5, 0);
          top.add(m);
        };
        tb(-w / 2);
        tb(w / 2);
        const cross = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.6, 0.5), marble);
        cross.position.y = 5;
        top.add(cross);
        top.position.y = h;
        top.rotation.x = bend;
        f.add(top);
      }
      return f;
    };
    const centre = frame(4.6, 14, 0.55);
    centre.position.set(0, 1.2, 0);
    g.add(centre);
    for (const [x, h, z, ry] of [[-6, 11, 1.5, 0.25], [-11, 9, 3.5, 0.4], [6, 11, 1.5, -0.25], [11, 9, 3.5, -0.4]]) {
      const f = frame(3, h, 0);
      f.position.set(x, 1.2, z);
      f.rotation.y = ry;
      g.add(f);
    }
    const sun = new THREE.Mesh(
      new THREE.CircleGeometry(4.2, 40),
      new THREE.MeshStandardMaterial({ color: 0xd32f2f, emissive: 0x8a1010, emissiveIntensity: 0.4, side: THREE.DoubleSide }),
    );
    sun.position.set(0, 10, -2.5);
    g.add(sun);
    const { x, z } = SPOTS.shaheedMinar;
    g.position.set(x, 0, z);
    g.rotation.y = Math.PI;
    this.group.add(g);
  }

  // ---------------------------------------------------------------- runtime
  private addPothole(p: Pothole): void {
    const k = `${Math.floor(p.x / 20)},${Math.floor(p.z / 20)}`;
    let l = this.potGrid.get(k);
    if (!l) this.potGrid.set(k, (l = []));
    l.push(p);
    this.potholes.push(p);
  }

  /** Pothole under a point, if any. */
  potholeAt(x: number, z: number): Pothole | null {
    const l = this.potGrid.get(`${Math.floor(x / 20)},${Math.floor(z / 20)}`);
    if (!l) return null;
    for (const p of l) if ((p.x - x) ** 2 + (p.z - z) ** 2 < p.r * p.r) return p;
    return null;
  }

  /** night 0..1, wet 0..1, dt seconds. */
  update(dt: number, night: number, wet: number): void {
    this.signalTime += dt;
    for (const { m, k } of this.nightMats) m.emissiveIntensity = night * k;
    this.pools.opacity = night * 0.55;
    this.asphalt.roughness = 0.92 - wet * 0.7;
    this.asphalt.metalness = wet * 0.25;
    this.asphalt.color.setScalar(1 - wet * 0.35);
    this.paver.roughness = 0.95 - wet * 0.5;
    // signal colours
    const red = new THREE.Color(3, 0.15, 0.1), green = new THREE.Color(0.1, 3, 0.4), amber = new THREE.Color(3, 1.6, 0.1);
    for (const s of this.signals) {
      const ph = (this.signalTime + s.offset) % 15;
      const ew = this.signalGreenEW(s);
      s.heads.forEach((h, i) => {
        const facesEW = i % 2 === 0;
        const green_ = facesEW === ew;
        this.signalHeads.setColorAt(h, green_ ? (ph > 12 ? amber : green) : red);
      });
    }
    if (this.signalHeads.instanceColor) this.signalHeads.instanceColor.needsUpdate = true;
  }
}

/** Vertical wall quad, front face toward (nx,nz). */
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
