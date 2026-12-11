import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/**
 * Skeletal animation for the static character GLBs (public/models/civ_*.glb etc.).
 *
 * The GLBs are single baked meshes with no bones, so each one is auto-rigged at load time: its
 * vertices are weighted to a small humanoid skeleton by distance to limb capsules, then every
 * character instance gets its own bones sharing that geometry. Character.update() drives the
 * bones from the same joint values that animate the procedural fallback body.
 */

export type RigKind = "civ_casual" | "civ_panjabi" | "civ_saree" | "police_npc" | "rickshawala";
export const RIG_KINDS: RigKind[] = ["civ_casual", "civ_panjabi", "civ_saree", "police_npc", "rickshawala"];

/** Per-model fixes: GLB facing (radians about y, to face -z) and whether the legs are hidden under a skirt. */
const KIND_INFO: Record<RigKind, { rotY: number; skirt: boolean }> = {
  civ_casual: { rotY: Math.PI, skirt: false },
  civ_panjabi: { rotY: Math.PI, skirt: false },
  civ_saree: { rotY: Math.PI, skirt: true },
  police_npc: { rotY: Math.PI / 2, skirt: false },
  rickshawala: { rotY: 0, skirt: true },
};

export const HUMAN_HEIGHT = 1.8;

// Landmarks for a model normalised to unit height with feet at y = 0 (x is lateral, right = +x).
const L = {
  shoulder: [0.1, 0.77], elbow: [0.17, 0.61], fingers: [0.24, 0.42],
  hipJoint: [0.055, 0.42], knee: [0.055, 0.19], toe: [0.055, 0.0],
  pelvisLo: 0.4, pelvisHi: 0.46, torsoTop: 0.77, neck: 0.79, headTop: 0.98,
} as const;

type BoneName = "hips" | "spine" | "head" | "armUL" | "armUR" | "armLL" | "armLR" | "thighL" | "thighR" | "shinL" | "shinR";
const BONES: { name: BoneName; parent: BoneName | null; pivot: [number, number] }[] = [
  { name: "hips", parent: null, pivot: [0, L.hipJoint[1]] },
  { name: "spine", parent: "hips", pivot: [0, 0.45] },
  { name: "head", parent: "spine", pivot: [0, L.neck] },
  { name: "armUL", parent: "spine", pivot: [-L.shoulder[0], L.shoulder[1]] },
  { name: "armUR", parent: "spine", pivot: [L.shoulder[0], L.shoulder[1]] },
  { name: "armLL", parent: "armUL", pivot: [-L.elbow[0], L.elbow[1]] },
  { name: "armLR", parent: "armUR", pivot: [L.elbow[0], L.elbow[1]] },
  { name: "thighL", parent: "hips", pivot: [-L.hipJoint[0], L.hipJoint[1]] },
  { name: "thighR", parent: "hips", pivot: [L.hipJoint[0], L.hipJoint[1]] },
  { name: "shinL", parent: "thighL", pivot: [-L.knee[0], L.knee[1]] },
  { name: "shinR", parent: "thighR", pivot: [L.knee[0], L.knee[1]] },
];
const BONE_INDEX = Object.fromEntries(BONES.map((b, i) => [b.name, i])) as Record<BoneName, number>;

/** Capsule per bone (unit space): a -> b with a radius; vertices follow the bones whose capsules they sit in. */
const CAPSULES: { bone: BoneName; a: [number, number]; b: [number, number]; r: number }[] = [
  { bone: "hips", a: [0, L.pelvisLo], b: [0, L.pelvisHi], r: 0.13 },
  { bone: "spine", a: [0, L.pelvisHi], b: [0, L.torsoTop], r: 0.125 },
  { bone: "head", a: [0, 0.82], b: [0, L.headTop - 0.07], r: 0.09 },
  { bone: "armUL", a: [-L.shoulder[0], L.shoulder[1]], b: [-L.elbow[0], L.elbow[1]], r: 0.05 },
  { bone: "armUR", a: [L.shoulder[0], L.shoulder[1]], b: [L.elbow[0], L.elbow[1]], r: 0.05 },
  { bone: "armLL", a: [-L.elbow[0], L.elbow[1]], b: [-L.fingers[0], L.fingers[1]], r: 0.05 },
  { bone: "armLR", a: [L.elbow[0], L.elbow[1]], b: [L.fingers[0], L.fingers[1]], r: 0.05 },
  { bone: "thighL", a: [-L.hipJoint[0], L.hipJoint[1]], b: [-L.knee[0], L.knee[1]], r: 0.065 },
  { bone: "thighR", a: [L.hipJoint[0], L.hipJoint[1]], b: [L.knee[0], L.knee[1]], r: 0.065 },
  { bone: "shinL", a: [-L.knee[0], L.knee[1]], b: [-L.toe[0], L.toe[1]], r: 0.06 },
  { bone: "shinR", a: [L.knee[0], L.knee[1]], b: [L.toe[0], L.toe[1]], r: 0.06 },
];

function segDist(px: number, py: number, a: [number, number], b: [number, number]): number {
  const abx = b[0] - a[0], aby = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((px - a[0]) * abx + (py - a[1]) * aby) / (abx * abx + aby * aby)));
  return Math.hypot(px - (a[0] + abx * t), py - (a[1] + aby * t));
}

export interface RigTemplate {
  kind: RigKind;
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
  skirt: boolean;
  inverses: THREE.Matrix4[];
}

const templates = new Map<RigKind, RigTemplate>();
export const rigTemplate = (k: RigKind): RigTemplate | undefined => templates.get(k);

/** Re-orient, ground and skin one loaded GLB. Exported for tests. */
export function buildRigTemplate(kind: RigKind, source: THREE.Object3D): RigTemplate {
  let found: THREE.Mesh | null = null;
  source.updateMatrixWorld(true);
  source.traverse((o) => {
    if (!found && (o as THREE.Mesh).isMesh) found = o as THREE.Mesh;
  });
  if (!found) throw new Error(`${kind}: no mesh`);
  const src: THREE.Mesh = found;
  const info = KIND_INFO[kind];

  const geometry = src.geometry.clone();
  geometry.applyMatrix4(src.matrixWorld);
  geometry.rotateY(info.rotY);
  geometry.computeBoundingBox();
  const bb = geometry.boundingBox!;
  const unit = 1 / (bb.max.y - bb.min.y);
  geometry.translate(-(bb.max.x + bb.min.x) / 2, -bb.min.y, -(bb.max.z + bb.min.z) / 2);
  geometry.scale(unit, unit, unit); // unit height, feet on y = 0

  const pos = geometry.getAttribute("position");
  const n = pos.count;
  const skinIndex = new Uint16Array(n * 4);
  const skinWeight = new Float32Array(n * 4);
  const w = new Float32Array(BONES.length);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    w.fill(0);
    for (const c of CAPSULES) {
      const d = Math.max(0, segDist(x, y, c.a, c.b) - c.r);
      const k = BONE_INDEX[c.bone];
      w[k] = Math.max(w[k], Math.exp(-d / 0.012));
    }
    const order = [...w.keys()].sort((p, q) => w[q] - w[p]).slice(0, 4);
    let sum = 0;
    for (const k of order) sum += w[k];
    if (sum < 1e-4) {
      // loose cloth or hair far from every capsule follows the nearest bone
      let best = 0, bd = Infinity;
      for (const c of CAPSULES) {
        const d = segDist(x, y, c.a, c.b);
        if (d < bd) { bd = d; best = BONE_INDEX[c.bone]; }
      }
      skinIndex[i * 4] = best;
      skinWeight[i * 4] = 1;
      continue;
    }
    order.forEach((k, j) => {
      skinIndex[i * 4 + j] = k;
      skinWeight[i * 4 + j] = w[k] / sum;
    });
  }
  geometry.scale(HUMAN_HEIGHT, HUMAN_HEIGHT, HUMAN_HEIGHT);
  geometry.setAttribute("skinIndex", new THREE.BufferAttribute(skinIndex, 4));
  geometry.setAttribute("skinWeight", new THREE.BufferAttribute(skinWeight, 4));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  geometry.boundingSphere!.radius += 0.5; // limbs swing outside the rest-pose box

  const srcMat = (Array.isArray(src.material) ? src.material[0] : src.material) as THREE.MeshStandardMaterial;
  const material = new THREE.MeshStandardMaterial({ map: srcMat.map ?? null, color: 0xffffff, roughness: 0.82, metalness: 0 });
  if (material.map) material.map.anisotropy = 4;

  const tpl: RigTemplate = { kind, geometry, material, skirt: info.skirt, inverses: [] };
  const probe = new RigBody(tpl, null);
  probe.root.updateMatrixWorld(true);
  tpl.inverses = probe.bones.map((b) => b.matrixWorld.clone().invert());
  return tpl;
}

export async function loadRigModels(base: string, onProgress?: (f: number) => void): Promise<void> {
  const loader = new GLTFLoader();
  let done = 0;
  await Promise.all(
    RIG_KINDS.map(async (kind) => {
      try {
        const gltf = await loader.loadAsync(`${base}models/${kind}.glb`);
        templates.set(kind, buildRigTemplate(kind, gltf.scene));
      } catch (err) {
        console.warn(`[models] ${kind}: using procedural character`, err);
      }
      onProgress?.(++done / RIG_KINDS.length);
    }),
  );
}

/** Which GLB suits a look (the procedural Look stays the single source of truth for who someone is). */
export function rigKindFor(look: { bottom: string; female?: boolean; extras?: readonly string[] }): RigKind {
  if (look.extras?.includes("policeCap")) return "police_npc";
  switch (look.bottom) {
    case "lungi": return "rickshawala";
    case "panjabi": return "civ_panjabi";
    case "saree": case "burqa": case "salwar": return "civ_saree";
    default: return look.female ? "civ_saree" : "civ_casual";
  }
}

const tinted = new Map<string, THREE.MeshStandardMaterial>();
function tintedMaterial(tpl: RigTemplate, tint: number | null): THREE.MeshStandardMaterial {
  if (tint === null) return tpl.material;
  const key = `${tpl.kind}:${tint}`;
  let m = tinted.get(key);
  if (!m) {
    m = tpl.material.clone();
    m.color.setHex(tint);
    tinted.set(key, m);
  }
  return m;
}

/** Joint values from Character's procedural animation (limbs swing about x; a negative angle is backwards). */
export interface RigPose {
  legL: number; legR: number;
  armLx: number; armRx: number; armLz: number; armRz: number;
  hipsDy: number; // hips height minus standing height
  speed: number;
  pose: string;
}

/** One character's skeleton and skinned mesh. */
export class RigBody {
  readonly root = new THREE.Group();
  readonly bones: THREE.Bone[] = [];
  readonly mesh: THREE.SkinnedMesh;
  private readonly b: Record<BoneName, THREE.Bone>;
  private readonly skirt: boolean;
  private readonly hipsRest: number;
  private lean = 0;

  constructor(tpl: RigTemplate, tint: number | null) {
    this.skirt = tpl.skirt;
    this.hipsRest = BONES[0].pivot[1] * HUMAN_HEIGHT;
    const byName = {} as Record<BoneName, THREE.Bone>;
    for (const def of BONES) {
      const bone = new THREE.Bone();
      bone.name = def.name;
      const par = def.parent ? BONES.find((q) => q.name === def.parent)! : null;
      bone.position.set(
        (def.pivot[0] - (par?.pivot[0] ?? 0)) * HUMAN_HEIGHT,
        (def.pivot[1] - (par?.pivot[1] ?? 0)) * HUMAN_HEIGHT,
        0,
      );
      if (def.parent) byName[def.parent].add(bone);
      byName[def.name] = bone;
      this.bones.push(bone);
    }
    this.b = byName;
    this.mesh = new THREE.SkinnedMesh(tpl.geometry, tintedMaterial(tpl, tint));
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.add(this.bones[0]);
    this.root.add(this.mesh);
    this.root.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(this.bones, tpl.inverses.length ? tpl.inverses : undefined));
  }

  /** Map the procedural joint angles onto bones. Ours face -z, where a positive x-rotation swings a limb forward, so angles flip. */
  apply(j: RigPose, dt: number): void {
    const { b } = this;
    const sk = this.skirt ? 0.35 : 1;
    const fwdL = -j.legL * sk, fwdR = -j.legR * sk;
    const seated = j.pose === "sit" || j.pose === "pedal";
    b.thighL.rotation.set(fwdL, 0, 0);
    b.thighR.rotation.set(fwdR, 0, 0);
    // knees bend while a leg trails behind (the foot lifts), and hang the shin down when seated
    const knee = (f: number) => (seated ? Math.max(0, f) * 0.9 : Math.max(0, -f) * 1.15 + Math.max(0, f) * 0.2);
    b.shinL.rotation.set(-knee(fwdL), 0, 0);
    b.shinR.rotation.set(-knee(fwdR), 0, 0);

    const run = Math.min(1, Math.max(0, (j.speed - 2.5) / 3.5));
    const raised = j.pose === "wave" || j.pose === "hands-up";
    // the models stand in an A-pose; tuck the arms in toward the body so idle reads as relaxed
    const tuck = raised ? 0 : 0.26;
    b.armUL.rotation.set(-j.armLx, 0, j.armLz + tuck);
    b.armUR.rotation.set(-j.armRx, 0, j.armRz - tuck);
    const elbow = raised ? 0.1 : j.pose === "sit" ? 0.5 : 0.18 + Math.abs(fwdL) * 0.5 + run * 0.9;
    b.armLL.rotation.set(elbow, 0, 0);
    b.armLR.rotation.set(elbow, 0, 0);

    // torso leans into speed and counter-twists against the hips; the head stays level
    const targetLean = j.pose === "walk" ? 0.02 + run * 0.2 : 0;
    this.lean += (targetLean - this.lean) * Math.min(1, dt * 8);
    const twist = j.pose === "walk" ? fwdL * 0.22 : 0;
    b.hips.rotation.set(0, -twist * 0.5, 0);
    b.spine.rotation.set(-this.lean, twist, 0);
    b.head.rotation.set(this.lean * 0.7, -twist * 0.5, 0);
    b.hips.position.y = this.hipsRest + j.hipsDy * 0.79;
  }
}
