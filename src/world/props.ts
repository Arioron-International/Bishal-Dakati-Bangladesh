import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/**
 * Street props authored in Blender (tools/blender/<name>.py -> public/models/props/<name>.glb).
 * Each is loaded once; the city draws every placement through instanced meshes that share these
 * geometries and materials (tiles never dispose them). A missing GLB simply places nothing.
 */
export type PropKind = "motorbike" | "tea_stall" | "dumpster" | "bench";
export const PROP_KINDS: PropKind[] = ["motorbike", "tea_stall", "dumpster", "bench"];

export interface PropPart { geo: THREE.BufferGeometry; mat: THREE.Material }
const parts = new Map<PropKind, PropPart[]>();

export async function loadPropModels(base: string): Promise<void> {
  const loader = new GLTFLoader();
  await Promise.all(
    PROP_KINDS.map(async (kind) => {
      try {
        const gltf = await loader.loadAsync(`${base}models/props/${kind}.glb`);
        gltf.scene.updateMatrixWorld(true);
        const out: PropPart[] = [];
        gltf.scene.traverse((o) => {
          const m = o as THREE.Mesh;
          if (!m.isMesh) return;
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          const geo = m.geometry.clone().applyMatrix4(m.matrixWorld);
          if (mats.length === 1) out.push({ geo, mat: mats[0] });
          else geo.groups.forEach((g) => {
            const sub = geo.clone();
            sub.clearGroups();
            if (geo.index) sub.setIndex(Array.from(geo.index.array).slice(g.start, g.start + g.count));
            out.push({ geo: sub, mat: mats[g.materialIndex ?? 0] });
          });
        });
        parts.set(kind, out);
      } catch (err) {
        console.warn(`[props] ${kind}: not placed`, err);
      }
    }),
  );
}

export function propParts(kind: PropKind): PropPart[] {
  return parts.get(kind) ?? [];
}
