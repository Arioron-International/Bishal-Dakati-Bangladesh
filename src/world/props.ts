import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/**
 * Street props authored in Blender (tools/blender/<name>.py -> public/models/props/<name>.glb).
 * Each is loaded once; the city draws every placement through instanced meshes that share these
 * geometries and materials (tiles never dispose them). A missing GLB simply places nothing.
 */
export type PropKind = "motorbike" | "tea_stall" | "dumpster" | "bench" | "bicycle" | "rickshaw_van" | "bus_shelter" | "hand_pump" | "transformer";
export const PROP_KINDS: PropKind[] = ["motorbike", "tea_stall", "dumpster", "bench", "bicycle", "rickshaw_van", "bus_shelter", "hand_pump", "transformer"];

/** Placement rule: mean spacing along minor / main roads (0 = never), footpath offset, collision half-extents. */
export interface PropRule {
  minor: number; major: number; off: number;
  /** "road": front faces the carriageway; "along": parked parallel to it. */
  face: "road" | "along";
  /** half extents [x, y, z] of a solid box, in the prop's own frame; omitted = walk-through */
  box?: [number, number, number];
  /** skipped on the "low" quality tier */
  skipLow?: boolean;
}
export const PROP_RULES: Record<PropKind, PropRule> = {
  motorbike: { minor: 18, major: 30, off: 1.3, face: "along" },
  bicycle: { minor: 45, major: 80, off: 1.2, face: "along", skipLow: true },
  rickshaw_van: { minor: 70, major: 110, off: 1.7, face: "along", box: [0.5, 1.4, 1.3], skipLow: true },
  tea_stall: { minor: 95, major: 140, off: 2.6, face: "road", box: [1.3, 2.2, 0.95], skipLow: true },
  dumpster: { minor: 80, major: 110, off: 1.8, face: "road", box: [1.0, 1.3, 0.65], skipLow: true },
  bench: { minor: 0, major: 75, off: 2.4, face: "road", skipLow: true },
  bus_shelter: { minor: 0, major: 240, off: 3.0, face: "road", box: [1.7, 2.5, 0.8], skipLow: true },
  hand_pump: { minor: 150, major: 0, off: 1.6, face: "road", skipLow: true },
  transformer: { minor: 190, major: 210, off: 3.4, face: "road", box: [0.75, 2.4, 0.75], skipLow: true },
};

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
