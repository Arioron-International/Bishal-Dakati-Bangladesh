import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { pointInPoly } from "./geo";
import SITES from "./landmark-sites.json";

/**
 * Hand-modelled Dhaka landmarks (tools/blender/<id>.py -> public/models/landmarks/<id>.glb),
 * each registered by a file src/world/landmark-defs/<id>.ts that default-exports its LandmarkDef.
 * Each model's origin is the centroid of the landmark's OSM footprint; the city stops drawing
 * that plain extruded footprint (it still collides) so the model stands in its place.
 */
export interface LandmarkDef {
  id: string;
  en: string;
  bn: string;
  x: number;
  z: number;
  yaw: number;
  /** OSM building names replaced by the model (matched within `radius`, default 80 m, of x,z). */
  hide: string[];
  radius?: number;
  /** Centroids of unnamed OSM footprints the model also replaces (matched within 8 m). */
  hideAt?: [number, number][];
  /** Metres of open ground kept around the model's box, free of infill (default 6): forecourts, plazas. */
  clear?: number;
  /** Uniform scale of the model (default 1), for a model built a little larger than the site it stands on. */
  scale?: number;
}

/**
 * Where a model stands, from tools/landmark-sites.mjs: its box in the model's frame, its height, and a
 * 2 m grid of the cells where it blocks the way at street level (1.5-4.5 m up).
 */
export interface Site {
  x0: number; z0: number; x1: number; z1: number; top: number;
  gx0: number; gz0: number; cell: number; cols: number; rows: number; solid: string;
}

/** A landmark placed in the world: its def, its site, and the box as a world quad. */
export interface Placed {
  def: LandmarkDef;
  site: Site;
  bits: Uint8Array;
  cos: number;
  sin: number;
  scale: number;
  /** world quad [x,z] x4 of the model's box grown by `clear` */
  quad: number[];
  /** world-axis bounds of `quad` */
  minX: number; maxX: number; minZ: number; maxZ: number;
}

/** One file per landmark in ./landmark-defs/, so landmarks can be added independently. */
const defs = import.meta.glob<{ default: LandmarkDef }>("./landmark-defs/*.ts", { eager: true });
export const LANDMARKS: LandmarkDef[] = Object.values(defs)
  .map((m) => m.default)
  .sort((a, b) => a.id.localeCompare(b.id));

/** The landmark whose model replaces this OSM building, if any. */
export function landmarkOfFootprint(name: string | undefined, x: number, z: number): LandmarkDef | undefined {
  return LANDMARKS.find(
    (l) =>
      (!!name && l.hide.includes(name) && Math.hypot(l.x - x, l.z - z) < (l.radius ?? 80)) ||
      !!l.hideAt?.some(([hx, hz]) => Math.hypot(hx - x, hz - z) < 8),
  );
}

/** True when an OSM building is the footprint of a modelled landmark. */
export function isLandmarkFootprint(name: string | undefined, x: number, z: number): boolean {
  return !!landmarkOfFootprint(name, x, z);
}

const sites = SITES as Record<string, Site>;

/** Model frame -> world: the model is scaled, turned by `yaw` about +y (three.js), then moved to x,z. */
function toWorld(l: LandmarkDef, c: number, s: number, lx: number, lz: number): [number, number] {
  const k = l.scale ?? 1;
  return [l.x + (lx * c + lz * s) * k, l.z + (-lx * s + lz * c) * k];
}

/** Every landmark with a model, placed. */
export const PLACED: Placed[] = LANDMARKS.filter((l) => sites[l.id]).map((def) => {
  const site = sites[def.id], c = Math.cos(def.yaw), s = Math.sin(def.yaw), k = def.scale ?? 1, m = (def.clear ?? 6) / k;
  const quad: number[] = [];
  for (const [lx, lz] of [[site.x0 - m, site.z0 - m], [site.x1 + m, site.z0 - m], [site.x1 + m, site.z1 + m], [site.x0 - m, site.z1 + m]])
    quad.push(...toWorld(def, c, s, lx, lz));
  const xs = quad.filter((_, i) => i % 2 === 0), zs = quad.filter((_, i) => i % 2 === 1);
  const bits = Uint8Array.from(atob(site.solid), (ch) => ch.charCodeAt(0));
  return { def, site, bits, cos: c, sin: s, scale: k, quad, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
});

/** World -> the model's own frame. */
function toLocal(p: Placed, x: number, z: number): [number, number] {
  const dx = (x - p.def.x) / p.scale, dz = (z - p.def.z) / p.scale;
  return [dx * p.cos - dz * p.sin, dx * p.sin + dz * p.cos];
}

/** True when the model blocks the way at street level at world (x,z). */
export function solidAt(p: Placed, x: number, z: number): boolean {
  const [lx, lz] = toLocal(p, x, z), s = p.site;
  const ci = Math.floor((lx - s.gx0) / s.cell), ck = Math.floor((lz - s.gz0) / s.cell);
  if (ci < 0 || ck < 0 || ci >= s.cols || ck >= s.rows) return false;
  const bit = ck * s.cols + ci;
  return ((p.bits[bit >> 3] >> (bit & 7)) & 1) === 1;
}

/**
 * True when a footprint polygon [x,z,...] would stand in the solid part of a landmark model: a wall,
 * hall or gate of the model passes through it, or one of its corners stands in one.
 */
export function intrudesLandmark(poly: number[]): boolean {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i < poly.length; i += 2) {
    minX = Math.min(minX, poly[i]); maxX = Math.max(maxX, poly[i]);
    minZ = Math.min(minZ, poly[i + 1]); maxZ = Math.max(maxZ, poly[i + 1]);
  }
  for (const p of PLACED) {
    if (maxX < p.minX || minX > p.maxX || maxZ < p.minZ || minZ > p.maxZ) continue;
    for (let i = 0; i < poly.length; i += 2) if (solidAt(p, poly[i], poly[i + 1])) return true;
    // cells of the model inside the polygon, sampled on a 1 m grid (the model grid is 2 m)
    for (let x = Math.floor(minX) + 0.5; x < maxX; x += 1)
      for (let z = Math.floor(minZ) + 0.5; z < maxZ; z += 1) if (solidAt(p, x, z) && pointInPoly(x, z, poly)) return true;
  }
  return false;
}

/**
 * Drop the service ways OSM maps inside a landmark's grounds (Lalbagh's garden walks, campus drives):
 * the game would pave them as streets, with kerbs, lamp posts and power lines, through the middle of
 * the model. Streets that only pass the site stay.
 */
export function clearLandmarkGrounds<T extends { roads: { t: string; p: number[] }[] }>(data: T): T {
  data.roads = data.roads.filter((r) => {
    if (r.t !== "service") return true;
    for (let i = 0; i < r.p.length; i += 2) if (!landmarkSiteAt(r.p[i], r.p[i + 1])) return true;
    return false;
  });
  return data;
}

/** The landmark whose box (grown by its `clear` margin) contains (x,z), if any. */
export function landmarkSiteAt(x: number, z: number): Placed | undefined {
  return PLACED.find((p) => x >= p.minX && x <= p.maxX && z >= p.minZ && z <= p.maxZ && pointInPoly(x, z, p.quad));
}

export async function loadLandmarks(base: string, parent: THREE.Object3D, onProgress?: (f: number) => void): Promise<void> {
  const loader = new GLTFLoader();
  let done = 0;
  await Promise.all(
    LANDMARKS.map(async (l) => {
      try {
        const gltf = await loader.loadAsync(`${base}models/landmarks/${l.id}.glb`);
        const g = gltf.scene;
        g.name = `landmark:${l.id}`;
        g.position.set(l.x, 0, l.z);
        g.rotation.y = l.yaw;
        g.scale.setScalar(l.scale ?? 1);
        g.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
        });
        parent.add(g);
      } catch (err) {
        console.warn(`[landmarks] ${l.id} missing, showing the OSM footprint`, err);
      }
      onProgress?.(++done / LANDMARKS.length);
    }),
  );
}
