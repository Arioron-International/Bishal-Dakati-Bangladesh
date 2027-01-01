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
  shoulder: [0.1, 0.77], elbow: [0.17, 0.61], wrist: [0.227, 0.454], fingers: [0.25, 0.4],
  hipJoint: [0.055, 0.42], knee: [0.055, 0.19], ankle: [0.055, 0.045], toe: [0.055, 0.0],
  pelvisLo: 0.4, pelvisHi: 0.46, waist: 0.58, torsoTop: 0.77, neckTop: 0.84, headTop: 0.98,
} as const;

export type BoneName =
  | "hips" | "spine" | "chest" | "neck" | "head"
  | "armUL" | "armUR" | "armLL" | "armLR" | "handL" | "handR"
  | "thighL" | "thighR" | "shinL" | "shinR" | "footL" | "footR";
const BONES: { name: BoneName; parent: BoneName | null; pivot: [number, number] }[] = [
  { name: "hips", parent: null, pivot: [0, L.hipJoint[1]] },
  { name: "spine", parent: "hips", pivot: [0, L.pelvisHi] },
  { name: "chest", parent: "spine", pivot: [0, L.waist] },
  { name: "neck", parent: "chest", pivot: [0, L.torsoTop] },
  { name: "head", parent: "neck", pivot: [0, L.neckTop - 0.01] },
  { name: "armUL", parent: "chest", pivot: [-L.shoulder[0], L.shoulder[1]] },
  { name: "armUR", parent: "chest", pivot: [L.shoulder[0], L.shoulder[1]] },
  { name: "armLL", parent: "armUL", pivot: [-L.elbow[0], L.elbow[1]] },
  { name: "armLR", parent: "armUR", pivot: [L.elbow[0], L.elbow[1]] },
  { name: "handL", parent: "armLL", pivot: [-L.wrist[0], L.wrist[1]] },
  { name: "handR", parent: "armLR", pivot: [L.wrist[0], L.wrist[1]] },
  { name: "thighL", parent: "hips", pivot: [-L.hipJoint[0], L.hipJoint[1]] },
  { name: "thighR", parent: "hips", pivot: [L.hipJoint[0], L.hipJoint[1]] },
  { name: "shinL", parent: "thighL", pivot: [-L.knee[0], L.knee[1]] },
  { name: "shinR", parent: "thighR", pivot: [L.knee[0], L.knee[1]] },
  { name: "footL", parent: "shinL", pivot: [-L.ankle[0], L.ankle[1]] },
  { name: "footR", parent: "shinR", pivot: [L.ankle[0], L.ankle[1]] },
];
export const BONE_COUNT = BONES.length;
const BONE_INDEX = Object.fromEntries(BONES.map((b, i) => [b.name, i])) as Record<BoneName, number>;

/** Capsule per bone (unit space): a -> b with a radius. A vertex follows the bones whose capsules it sits deepest in. */
const mirror = (p: readonly [number, number]): [number, number] => [-p[0], p[1]];
const CAPSULES: { bone: BoneName; a: [number, number]; b: [number, number]; r: number; side: -1 | 0 | 1 }[] = [
  { bone: "hips", a: [0, L.pelvisLo], b: [0, L.pelvisHi], r: 0.13, side: 0 },
  { bone: "spine", a: [0, L.pelvisHi], b: [0, L.waist], r: 0.12, side: 0 },
  { bone: "chest", a: [0, L.waist], b: [0, L.torsoTop - 0.05], r: 0.125, side: 0 },
  { bone: "neck", a: [0, L.torsoTop - 0.03], b: [0, L.neckTop + 0.02], r: 0.05, side: 0 },
  { bone: "head", a: [0, L.neckTop + 0.04], b: [0, L.headTop - 0.07], r: 0.08, side: 0 },
  { bone: "armUL", a: mirror(L.shoulder), b: mirror(L.elbow), r: 0.05, side: -1 },
  { bone: "armUR", a: [...L.shoulder], b: [...L.elbow], r: 0.05, side: 1 },
  { bone: "armLL", a: mirror(L.elbow), b: mirror(L.wrist), r: 0.045, side: -1 },
  { bone: "armLR", a: [...L.elbow], b: [...L.wrist], r: 0.045, side: 1 },
  { bone: "handL", a: mirror(L.wrist), b: mirror(L.fingers), r: 0.04, side: -1 },
  { bone: "handR", a: [...L.wrist], b: [...L.fingers], r: 0.04, side: 1 },
  { bone: "thighL", a: mirror(L.hipJoint), b: mirror(L.knee), r: 0.065, side: -1 },
  { bone: "thighR", a: [...L.hipJoint], b: [...L.knee], r: 0.065, side: 1 },
  { bone: "shinL", a: mirror(L.knee), b: mirror(L.ankle), r: 0.055, side: -1 },
  { bone: "shinR", a: [...L.knee], b: [...L.ankle], r: 0.055, side: 1 },
  { bone: "footL", a: mirror(L.ankle), b: mirror(L.toe), r: 0.05, side: -1 },
  { bone: "footR", a: [...L.ankle], b: [...L.toe], r: 0.05, side: 1 },
];

/**
 * Soft skin weights for one vertex (unit space): a softmax over each capsule's signed surface distance,
 * so a vertex deep inside one capsule is rigid to it and blends across the overlap at every joint instead of
 * snapping between bones. Limb capsules are discouraged across the body's midline so the thighs don't web together.
 */
export function skinWeightsFor(x: number, y: number, out: Float32Array): void {
  out.fill(0);
  const sd = SD_SCRATCH;
  let best = Infinity;
  CAPSULES.forEach((c, i) => {
    let d = segDist(x, y, c.a, c.b) - c.r;
    if (c.side !== 0) d += Math.max(0, -x * c.side - 0.015) * 4;
    sd[i] = d;
    if (d < best) best = d;
  });
  CAPSULES.forEach((c, i) => {
    out[BONE_INDEX[c.bone]] = Math.exp(-(sd[i] - best) / SKIN_SOFTNESS);
  });
}
const SKIN_SOFTNESS = 0.02;
const SD_SCRATCH = new Float32Array(CAPSULES.length);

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
    skinWeightsFor(x, y, w); // loose cloth and hair far from every capsule still follow the nearest one
    const order = [...w.keys()].sort((p, q) => w[q] - w[p]).slice(0, 4);
    let sum = 0;
    for (const k of order) sum += w[k] > 0.03 ? w[k] : 0;
    order.forEach((k, j) => {
      skinIndex[i * 4 + j] = k;
      skinWeight[i * 4 + j] = w[k] > 0.03 ? w[k] / sum : 0;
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

/**
 * Remembers whether a mesh was drawn lately and how far it was from the camera, using the renderer's own
 * per-object callback. A mesh that was frustum-culled or hidden never reports, so a stale `seenAt` means
 * nobody can see the character and its animation can be skipped. Shadow-light cameras are ignored.
 */
export class LodProbe {
  /** True once any renderer has drawn the mesh; until then nothing is skipped (headless tests, first frame). */
  rendered = false;
  seenAt = 0;
  distSq = 0;

  attach(mesh: THREE.Object3D): void {
    mesh.onBeforeRender = (_renderer, _scene, camera) => {
      if (!(camera as THREE.PerspectiveCamera).isPerspectiveCamera) return;
      this.rendered = true;
      this.seenAt = performance.now();
      const e = mesh.matrixWorld.elements, c = camera.matrixWorld.elements;
      const dx = e[12] - c[12], dy = e[13] - c[13], dz = e[14] - c[14];
      this.distSq = dx * dx + dy * dy + dz * dz;
    };
  }

  /** Drawn within the last `ms` milliseconds (or never drawn yet, which counts as seen). */
  seen(now: number, ms = 160): boolean {
    return !this.rendered || now - this.seenAt < ms;
  }
}

/**
 * Joint values from Character's procedural animation (limbs swing about x; a negative angle is backwards).
 * Everything after `pose` is optional so older callers that only know the walk cycle keep working.
 */
export interface RigPose {
  legL: number; legR: number;
  armLx: number; armRx: number; armLz: number; armRz: number;
  hipsDy: number; // hips height minus standing height
  speed: number;
  pose: string;
  seat?: number; // 0..1 blend toward sitting legs
  splay?: number; // thighs opened outward, radians (astride a bike)
  raise?: number; // 0..1 blend toward arms overhead
  lean?: number; // torso pitch forward, radians (negative leans back)
  roll?: number; // torso lean into a turn, radians (positive = left)
  twist?: number; // torso yaw against the hips
  shift?: number; // -1..1 weight shifted onto the right/left leg
  breath?: number; // 0..1 chest expansion
  headYaw?: number; headPitch?: number; // look-at, relative to the body
  punch?: number; // 0..1 how much the right arm is in a punch
  punchExt?: number; // -0.3..1 the punch's reach (negative while winding up)
  flinch?: number; // 0..1 recoil from a hit
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** One character's skeleton and skinned mesh. */
export class RigBody {
  readonly root = new THREE.Group();
  readonly bones: THREE.Bone[] = [];
  readonly mesh: THREE.SkinnedMesh;
  readonly probe = new LodProbe();
  private readonly b: Record<BoneName, THREE.Bone>;
  readonly skirt: boolean;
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
    // bones are composed by hand in apply(), only when a pose is actually applied
    for (const bone of this.bones) {
      bone.updateMatrix();
      bone.matrixAutoUpdate = false;
    }
    this.probe.attach(this.mesh);
  }

  /**
   * Map the procedural joint angles onto bones. Ours face -z, where a positive x-rotation swings a limb forward,
   * so angles flip. `detail` 2 drives every bone, 1 skips the cosmetic ones (feet, hands, neck, breathing) for
   * characters that are far from the camera.
   */
  apply(j: RigPose, dt: number, detail = 2): void {
    const { b } = this;
    const seat = j.seat ?? (j.pose === "sit" || j.pose === "pedal" || j.pose === "ride" ? 1 : 0);
    // a skirt keeps a walking stride short, but sitting down it folds over the knees like anything else
    const sk = this.skirt ? lerp(0.35, 0.85, seat) : 1;
    const raise = j.raise ?? (j.pose === "wave" || j.pose === "hands-up" ? 1 : 0);
    const run = clamp((j.speed - 2.5) / 3.5, 0, 1);
    const shift = j.shift ?? 0;
    const splay = j.splay ?? 0;
    const punch = j.punch ?? 0;
    const punchExt = j.punchExt ?? 0;
    const flinch = j.flinch ?? 0;

    let lean = j.lean;
    if (lean === undefined) {
      // older callers: lean into speed on their own
      const target = j.pose === "walk" ? 0.02 + run * 0.2 : 0;
      this.lean += (target - this.lean) * Math.min(1, dt * 8);
      lean = this.lean;
    }
    const twist = j.twist ?? (j.pose === "walk" ? -j.legL * sk * 0.22 : 0);
    const roll = j.roll ?? 0;
    const yaw = j.headYaw ?? 0, pitch = j.headPitch ?? 0;

    // legs: the thigh swings from the pose, the knee folds as the leg trails or the body sits, the foot stays under it
    const fwdL = -j.legL * sk, fwdR = -j.legR * sk;
    const stand = 1 - seat;
    const flexL = Math.max(0, shift) * 0.14 * stand; // the unloaded leg relaxes while the weight sits on the other
    const flexR = Math.max(0, -shift) * 0.14 * stand;
    const kneeL = lerp(Math.max(0, -fwdL) * 1.15 + Math.max(0, fwdL) * 0.2, Math.max(0, fwdL) * 0.9, seat) + flexL;
    const kneeR = lerp(Math.max(0, -fwdR) * 1.15 + Math.max(0, fwdR) * 0.2, Math.max(0, fwdR) * 0.9, seat) + flexR;
    b.thighL.rotation.set(fwdL + flexL * 0.4, 0, -splay);
    b.thighR.rotation.set(fwdR + flexR * 0.4, 0, splay);
    b.shinL.rotation.set(-kneeL, 0, 0);
    b.shinR.rotation.set(-kneeR, 0, 0);

    // the models stand in an A-pose; tuck the arms in toward the body so idle reads as relaxed
    const tuck = 0.26 * (1 - raise);
    b.armUL.rotation.set(-j.armLx + 0.6 * punch * (1 - seat), 0, j.armLz + tuck);
    b.armUR.rotation.set(-j.armRx, 0, j.armRz - tuck);
    const elbowOf = (swing: number): number => {
      const walk = 0.18 + Math.max(0, -swing) * 0.7 + Math.max(0, swing) * 0.15 + run * 0.9;
      return lerp(lerp(walk, 0.5, seat), 0.1, raise);
    };
    // a punch cocks the elbow, snaps it straight at full reach, then lets it fall back
    const elbowL = lerp(elbowOf(j.armLx), 1.6, punch);
    const elbowR = lerp(elbowOf(j.armRx), 1.55 - 1.45 * clamp(punchExt, 0, 1), punch);
    b.armLL.rotation.set(elbowL, 0, 0);
    b.armLR.rotation.set(elbowR, 0, 0);

    // torso: leans into speed and turns, counter-twists against the hips, recoils from hits; the head stays level
    b.hips.rotation.set(-lean * 0.1, -twist * 0.5, shift * 0.035 + roll * 0.1);
    b.spine.rotation.set(-lean * 0.35 + flinch * 0.2, twist * 0.35, -shift * 0.03 + roll * 0.4);
    b.chest.rotation.set(-lean * 0.4 + flinch * 0.15, twist * 0.35 + yaw * 0.1, -shift * 0.02 + roll * 0.4);
    b.head.rotation.set(lean * 0.35 + pitch * 0.65 + flinch * 0.3, -twist * 0.1 + yaw * 0.55, -roll * 0.3);
    b.hips.position.set(shift * 0.02, this.hipsRest + j.hipsDy * 0.79, -punchExt * punch * 0.05);

    if (detail >= 2) {
      const breath = j.breath ?? 0;
      b.chest.rotation.x -= breath * 0.02;
      b.chest.scale.setScalar(1 + breath * 0.012);
      b.neck.rotation.set(lean * 0.3 + pitch * 0.35 + flinch * 0.1, -twist * 0.1 + yaw * 0.35, -roll * 0.5);
      // plant each foot: it follows the ground rather than the shin, rolling toe-down as the leg trails
      const foot = (f: number, thigh: THREE.Bone, shin: THREE.Bone, out: THREE.Bone): void => {
        const world = f >= 0 ? 0.3 * Math.min(f, 0.8) / 0.8 : -0.8 * Math.min(-f, 0.9) / 0.9;
        out.rotation.x = clamp(lerp(world, 0, seat) - (thigh.rotation.x + shin.rotation.x), -1.2, 1.2);
      };
      foot(fwdL, b.thighL, b.shinL, b.footL);
      foot(fwdR, b.thighR, b.shinR, b.footR);
      b.handL.rotation.set(-0.12 - elbowL * 0.12, 0, 0);
      b.handR.rotation.set(-0.12 - elbowR * 0.12, 0, 0);
    }
    for (const bone of this.bones) bone.updateMatrix();
  }
}
