import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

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
}

/** One file per landmark in ./landmark-defs/, so landmarks can be added independently. */
const defs = import.meta.glob<{ default: LandmarkDef }>("./landmark-defs/*.ts", { eager: true });
export const LANDMARKS: LandmarkDef[] = Object.values(defs)
  .map((m) => m.default)
  .sort((a, b) => a.id.localeCompare(b.id));

/** True when an OSM building is the footprint of a modelled landmark. */
export function isLandmarkFootprint(name: string | undefined, x: number, z: number): boolean {
  return LANDMARKS.some(
    (l) =>
      (!!name && l.hide.includes(name) && Math.hypot(l.x - x, l.z - z) < (l.radius ?? 80)) ||
      !!l.hideAt?.some(([hx, hz]) => Math.hypot(hx - x, hz - z) < 8),
  );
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
