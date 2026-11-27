import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/**
 * Hand-modelled Dhaka landmarks (tools/blender/<id>.py -> public/models/landmarks/<id>.glb).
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

export const LANDMARKS: LandmarkDef[] = [
  { id: "sangsad", en: "Jatiya Sangsad Bhaban", bn: "জাতীয় সংসদ ভবন", x: -1477.3, z: -2000, yaw: 0, hide: ["National Parliament House"] },
  // Rangmahal footprint is 54 x 30 m, long axis 13.5 deg off east-west; +z of the model faces the Buriganga
  { id: "ahsan", en: "Ahsan Manzil", bn: "আহসান মঞ্জিল", x: 1329.2, z: 3917.1, yaw: -0.2356, hide: ["Ahsan Manzil"] },
  // centroid of the 76 x 83 m main block plus the qibla wing to the west
  { id: "mukarram", en: "Baitul Mukarram National Mosque", bn: "বায়তুল মোকাররম জাতীয় মসজিদ", x: 2006.3, z: 1604.6, yaw: 0, hide: ["Baitul Mukarram National Mosque"] },
  // Pari Bibi's tomb at the centre; the mosque, Diwan-i-Aam and the unnamed south-wall footprint are part of the model
  {
    id: "lalbagh", en: "Lalbagh Fort", bn: "লালবাগ কেল্লা", x: -549.0, z: 2783.8, yaw: 0, radius: 130,
    hide: ["Poribibir Mazar", "Lalbagh Fort Mosque", "Lalbagh Fort Museum"], hideAt: [[-540.8, 2854.4]],
  },
];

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
