import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { VehicleKind } from "../physics/vehicle";

/**
 * Detailed vehicle models authored in Blender (tools/blender/*.py -> public/models/*.glb).
 *
 * Each GLB holds two objects in chassis-local metres, facing -z:
 *   body  - everything that doesn't spin; extras: seat [x,y,z], exit [x,y,z], pose "sit" | "pedal"
 *   wheel - one wheel with its hub at the origin and its axle along x
 * Some materials are swapped per vehicle at runtime (see MaterialSlots).
 * When a GLB is missing, vehicles fall back to the procedural models in entities/vehicles.ts.
 */
export interface VehicleTemplate {
  body: THREE.Object3D;
  wheel: THREE.Object3D;
  seat: THREE.Vector3 | null;
  exit: THREE.Vector3 | null;
  pose: "sit" | "pedal" | null;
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
export const MODEL_KINDS: VehicleKind[] = ["sedan", "cng", "rickshaw", "bus", "microbus", "truck", "police"];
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
          pose: u.pose === "sit" || u.pose === "pedal" ? u.pose : null,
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

/**
 * The people models leave out metallicFactor, which glTF reads as fully metallic. Metal only shows
 * reflections and there is no environment map to reflect, so skin and cloth came out black.
 */
function unmetal(mat: THREE.Material): void {
  const m = mat as THREE.MeshStandardMaterial;
  if (m.isMeshStandardMaterial && !m.metalnessMap) m.metalness = 0;
}

let rickshawalaTemplate: THREE.Object3D | null = null;
let rickshawalaPromise: Promise<THREE.Object3D | null> | null = null;

/** Loads and normalizes /models/rickshawala.glb once, sharing geometry across NPCs. */
export function loadRickshawalaModel(base = "/"): Promise<THREE.Object3D | null> {
  if (rickshawalaTemplate) return Promise.resolve(rickshawalaTemplate);
  if (rickshawalaPromise) return rickshawalaPromise;

  const loader = new GLTFLoader();
  rickshawalaPromise = loader
    .loadAsync(`${base}models/rickshawala.glb`)
    .then((gltf) => {
      const root = gltf.scene;
      root.scale.setScalar(1.8);
      root.updateMatrixWorld(true);

      // Shift vertically so the lowest vertex sits flush on y = 0 (no sinking)
      const box = new THREE.Box3().setFromObject(root);
      if (Number.isFinite(box.min.y)) {
        root.position.y -= box.min.y;
      }

      root.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          c.castShadow = true;
          c.receiveShadow = true;
          for (const m of [(c as THREE.Mesh).material].flat()) unmetal(m);
        }
      });

      const wrapper = new THREE.Group();
      wrapper.add(root);
      rickshawalaTemplate = wrapper;
      return wrapper;
    })
    .catch((err) => {
      console.warn("[models] rickshawala.glb failed, using procedural NPC:", err);
      return null;
    });

  return rickshawalaPromise;
}

/** Returns a lightweight clone sharing geometry & materials with the cached template. */
export function instantiateRickshawala(): THREE.Object3D | null {
  return rickshawalaTemplate ? rickshawalaTemplate.clone(true) : null;
}

export const CIVILIAN_MODEL_KINDS = ["civ_saree", "civ_burqa", "civ_salwar", "civ_panjabi", "civ_lungi", "civ_casual"] as const;
export type CivilianModelKind = (typeof CIVILIAN_MODEL_KINDS)[number];
export type NpcModelKind = "rickshawala" | "police_npc" | CivilianModelKind;

const npcTemplates = new Map<NpcModelKind, THREE.Object3D>();
const npcPromises = new Map<NpcModelKind, Promise<THREE.Object3D | null>>();

/** Loads and caches a static/bobbing human NPC GLB from `${base}models/${kind}.glb`. */
export function loadNpcModel(kind: NpcModelKind, base = "/"): Promise<THREE.Object3D | null> {
  const cached = npcTemplates.get(kind);
  if (cached) return Promise.resolve(cached);

  const inflight = npcPromises.get(kind);
  if (inflight) return inflight;

  const loader = new GLTFLoader();
  const promise = loader
    .loadAsync(`${base}models/${kind}.glb`)
    .then((gltf) => {
      const root = gltf.scene;
      root.scale.setScalar(1.8);
      if (kind === "civ_panjabi" || kind === "civ_casual" || kind === "civ_saree") {
        root.rotation.y = Math.PI;
      }

      // Ground feet/bottom cleanly at y = 0 if needed
      root.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(root);
      if (Number.isFinite(box.min.y)) {
        root.position.y -= box.min.y;
      }

      root.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          const mesh = c as THREE.Mesh;
          mesh.castShadow = true;
          mesh.receiveShadow = true;

          const tuneMat = (mat: THREE.Material): THREE.Material => {
            const m = mat.clone();
            const std = m as THREE.MeshStandardMaterial;
            unmetal(m);

            if ("envMapIntensity" in std && typeof std.envMapIntensity === "number") {
              std.envMapIntensity = Math.max(std.envMapIntensity, 2.0);
            }

            if ("color" in std && std.color) {
              const hsl = { h: 0, s: 0, l: 0 };
              std.color.getHSL(hsl);
              if (hsl.l < 0.35) {
                std.color.offsetHSL(0, 0, 0.14);
              }
            }

            if ("emissive" in std && std.emissive) {
              // Subtle non-neon lift so uniform shape & green tone stay readable at night
              std.emissive.setHex(0x142418);
              std.emissiveIntensity = 0.35;
            }

            return m;
          };

          mesh.material = Array.isArray(mesh.material) ? mesh.material.map(tuneMat) : tuneMat(mesh.material);
        }
      });

      const wrapper = new THREE.Group();
      wrapper.add(root);
      npcTemplates.set(kind, wrapper);
      return wrapper;
    })
    .catch((err) => {
      console.warn(`[models] ${kind}.glb failed, using procedural NPC:`, err);
      return null;
    });

  npcPromises.set(kind, promise);
  return promise;
}

/** Returns a cloned NPC template if already loaded, or null to fall back to procedural Character. */
export function instantiateNpc(kind: NpcModelKind): THREE.Object3D | null {
  const tpl = npcTemplates.get(kind);
  return tpl ? tpl.clone(true) : null;
}