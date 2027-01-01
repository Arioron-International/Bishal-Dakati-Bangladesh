import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { VehicleKind } from "../physics/vehicle";

/**
 * Detailed vehicle models authored in Blender (tools/blender/*.py -> public/models/*.glb).
 *
 * Each GLB holds two objects in chassis-local metres, facing -z:
 *   body  - everything that doesn't spin; extras: seat [x,y,z], exit [x,y,z], pose "sit" | "pedal" | "ride"
 *   wheel - one wheel with its hub at the origin and its axle along x
 * Some materials are swapped per vehicle at runtime (see MaterialSlots).
 * When a GLB is missing, vehicles fall back to the procedural models in entities/vehicles.ts.
 */
export interface VehicleTemplate {
  body: THREE.Object3D;
  wheel: THREE.Object3D;
  seat: THREE.Vector3 | null;
  exit: THREE.Vector3 | null;
  pose: "sit" | "pedal" | "ride" | null;
}

/** Per-vehicle materials that replace the template's placeholder materials by name. */
export interface MaterialSlots {
  headlight: THREE.Material;
  brakelight: THREE.Material;
  plate: THREE.Material;
  rickshaw_art?: THREE.Material;
  /** Template material name -> colour for this vehicle (hood vinyl, seat vinyl, paint). */
  recolour?: Record<string, number>;
}

/** Kinds tried for a GLB; any without one keeps its procedural model. */
export const MODEL_KINDS: VehicleKind[] = ["sedan", "cng", "rickshaw", "rickshaw_van", "bus", "microbus", "truck", "police", "motorbike", "easy_bike"];
const templates = new Map<VehicleKind, VehicleTemplate>();

const vec = (v: unknown): THREE.Vector3 | null =>
  Array.isArray(v) && v.length === 3 && v.every((n) => typeof n === "number") ? new THREE.Vector3(v[0], v[1], v[2]) : null;

export async function loadVehicleModels(base: string, onProgress?: (f: number) => void): Promise<void> {
  const loader = new GLTFLoader();
  let done = 0;
  await Promise.all(
    MODEL_KINDS.map(async (kind) => {
      try {
        const gltf = await loader.loadAsync(`${base}models/${kind}.glb`);
        const body = gltf.scene.getObjectByName("body");
        const wheel = gltf.scene.getObjectByName("wheel");
        if (!body || !wheel) throw new Error("GLB needs 'body' and 'wheel' objects");
        for (const o of [body, wheel]) {
          o.removeFromParent();
          o.traverse((c) => {
            if ((c as THREE.Mesh).isMesh) {
              c.castShadow = true;
              c.receiveShadow = o === body;
            }
          });
        }
        wheel.position.set(0, 0, 0);
        const u = body.userData as Record<string, unknown>;
        templates.set(kind, {
          body,
          wheel,
          seat: vec(u.seat),
          exit: vec(u.exit),
          pose: u.pose === "sit" || u.pose === "pedal" || u.pose === "ride" ? u.pose : null,
        });
      } catch (err) {
        console.warn(`[models] ${kind}: using procedural model`, err);
      }
      onProgress?.(++done / MODEL_KINDS.length);
    }),
  );
}

export function vehicleTemplate(kind: VehicleKind): VehicleTemplate | undefined {
  return templates.get(kind);
}

const SLOT_NAMES = new Set(["headlight", "brakelight", "plate", "rickshaw_art"]);
const recoloured = new Map<string, THREE.Material>();

function swap(mat: THREE.Material, slots: MaterialSlots): THREE.Material {
  if (SLOT_NAMES.has(mat.name)) {
    const slot = slots[mat.name as keyof Omit<MaterialSlots, "recolour">];
    if (slot) return slot;
  }
  const colour = slots.recolour?.[mat.name];
  if (colour === undefined) return mat;
  const key = `${mat.uuid}:${colour}`;
  let m = recoloured.get(key);
  if (!m) {
    m = mat.clone();
    (m as THREE.MeshStandardMaterial).color.setHex(colour);
    recoloured.set(key, m);
  }
  return m;
}

/** A body instance: shares geometry with the template, with this vehicle's own materials swapped in. */
export function instantiateBody(t: VehicleTemplate, slots: MaterialSlots): THREE.Object3D {
  const body = t.body.clone(true);
  body.traverse((c) => {
    const mesh = c as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map((m) => swap(m, slots)) : swap(mesh.material, slots);
  });
  return body;
}

/** A wheel assembly matching the procedural one: outer group (steer) > "spin" group > mesh. */
export function instantiateWheel(t: VehicleTemplate): THREE.Object3D {
  const g = new THREE.Group();
  const spin = new THREE.Group();
  spin.name = "spin";
  spin.add(t.wheel.clone(true));
  g.add(spin);
  return g;
}
