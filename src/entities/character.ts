import * as THREE from "three";
import { checkPattern, printPattern } from "../world/textures";
import { RigBody, rigKindFor, rigTemplate, type RigKind } from "./rig";

export type Bottom = "pants" | "lungi" | "salwar" | "saree" | "burqa" | "panjabi";

export interface Look {
  skin: number;
  hair: number;
  top: number | THREE.Texture;
  bottom: Bottom;
  bottomColor: number | THREE.Texture;
  female?: boolean;
  height?: number;
  extras?: ("gamchha" | "cap" | "orna" | "braid" | "backpack" | "sunglasses" | "beard" | "policeCap" | "watch" | "bun" | "nosepin")[];
  extraColor?: number;
}

export type Pose = "walk" | "sit" | "pedal" | "wave" | "knocked" | "hands-up";

const matCache = new Map<string, THREE.MeshStandardMaterial>();
function mat(c: number | THREE.Texture, rough = 0.85): THREE.MeshStandardMaterial {
  const key = typeof c === "number" ? `c${c}` : `t${c.uuid}`;
  let m = matCache.get(key);
  if (!m) {
    m = typeof c === "number" ? new THREE.MeshStandardMaterial({ color: c, roughness: rough }) : new THREE.MeshStandardMaterial({ map: c, roughness: rough });
    matCache.set(key, m);
  }
  return m;
}

const G = {
  limb: new THREE.CapsuleGeometry(1, 1, 4, 8),
  sphere: new THREE.SphereGeometry(1, 14, 10),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14, 1, true),
  cylClosed: new THREE.CylinderGeometry(1, 1, 1, 14),
  cone: new THREE.CylinderGeometry(0.55, 1, 1, 16, 1),
};

function part(geo: THREE.BufferGeometry, m: THREE.Material, sx: number, sy: number, sz: number, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m);
  mesh.scale.set(sx, sy, sz);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
}

function tintFor(look: Look, kind: RigKind): number | null {
  if (look.bottom === "burqa") return 0x5a5a5a;
  if (kind === "police_npc" || typeof look.top !== "number") return null;
  // let the clothing colour nudge the model's baked texture so a crowd isn't a row of clones
  return new THREE.Color(0xffffff).lerp(new THREE.Color(look.top), 0.28).getHex();
}

/** Human with simple joint animation: a skinned 3D model when its GLB is loaded, otherwise a procedural low-poly body. Faces -z. */
export class Character {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly hips = new THREE.Group();
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();
  private readonly armL = new THREE.Group();
  private readonly armR = new THREE.Group();
  private readonly head = new THREE.Group();
  private phase = Math.random() * 10;
  private punchT = 0;
  private readonly rig: RigBody | null = null;
  pose: Pose = "walk";
  speed = 0;

  constructor(readonly look: Look) {
    const h = look.height ?? 1.0;
    const skin = mat(look.skin, 0.7);
    const top = mat(look.top);
    const bottom = mat(look.bottomColor);
    const hair = mat(look.hair, 0.6);

    this.root.add(this.body);
    this.body.scale.setScalar(h);
    this.hips.position.y = 0.95;
    this.body.add(this.hips);

    const tpl = rigTemplate(rigKindFor(look));
    if (tpl) {
      this.rig = new RigBody(tpl, tintFor(look, tpl.kind));
      this.body.add(this.rig.root);
      return;
    }

    for (const [leg, side] of [[this.legL, -1], [this.legR, 1]] as const) {
      leg.position.set(side * 0.1, 0, 0);
      const legMat = look.bottom === "pants" || look.bottom === "salwar" ? bottom : skin;
      leg.add(part(G.limb, legMat, 0.075, 0.38, 0.075, 0, -0.45, 0));
      leg.add(part(G.box, mat(0x2a2420), 0.1, 0.06, 0.24, 0, -0.92, -0.05));
      this.hips.add(leg);
    }

    this.hips.add(part(G.limb, top, 0.17, 0.2, 0.11, 0, 0.32, 0));
    if (look.female) this.hips.add(part(G.sphere, top, 0.15, 0.1, 0.1, 0, 0.38, -0.05));

    switch (look.bottom) {
      case "lungi":
        this.hips.add(part(G.cyl, bottom, 0.19, 0.78, 0.17, 0, -0.39, 0));
        this.hips.add(part(G.box, bottom, 0.36, 0.06, 0.24, 0, -0.02, 0));
        break;
      case "saree": {
        this.hips.add(part(G.cone, bottom, 0.25, 0.9, 0.22, 0, -0.45, 0));
        const drape = part(G.box, bottom, 0.12, 0.7, 0.24, -0.05, 0.3, 0);
        drape.rotation.z = 0.6;
        this.hips.add(drape);
        break;
      }
      case "salwar":
        this.hips.add(part(G.cone, top, 0.2, 0.55, 0.15, 0, -0.22, 0));
        break;
      case "panjabi":
        this.hips.add(part(G.cone, top, 0.2, 0.6, 0.15, 0, -0.25, 0));
        this.hips.add(part(G.cyl, bottom, 0.17, 0.4, 0.14, 0, -0.65, 0));
        break;
      case "burqa":
        this.hips.add(part(G.cone, bottom, 0.26, 1.0, 0.22, 0, -0.45, 0));
        this.hips.add(part(G.limb, bottom, 0.18, 0.22, 0.12, 0, 0.32, 0));
        break;
      default:
        break;
    }

    for (const [arm, side] of [[this.armL, -1], [this.armR, 1]] as const) {
      arm.position.set(side * 0.22, 0.55, 0);
      const sleeve = look.bottom === "burqa" ? bottom : top;
      arm.add(part(G.limb, sleeve, 0.058, 0.17, 0.058, 0, -0.17, 0));
      arm.add(part(G.limb, skin, 0.05, 0.13, 0.05, 0, -0.42, 0));
      arm.add(part(G.sphere, skin, 0.05, 0.05, 0.05, 0, -0.58, 0));
      this.hips.add(arm);
    }

    this.head.position.y = 0.7;
    this.hips.add(this.head);
    this.head.add(part(G.limb, skin, 0.05, 0.05, 0.05, 0, 0.02, 0));
    this.head.add(part(G.sphere, skin, 0.1, 0.12, 0.11, 0, 0.17, 0));
    this.head.add(part(G.sphere, skin, 0.025, 0.035, 0.03, 0, 0.16, -0.11));
    for (const s of [-1, 1]) this.head.add(part(G.sphere, mat(0x111111), 0.014, 0.014, 0.01, s * 0.04, 0.2, -0.1));
    if (look.bottom === "burqa") {
      this.head.add(part(G.sphere, bottom, 0.125, 0.14, 0.125, 0, 0.18, 0.01));
    } else {
      this.head.add(part(G.sphere, hair, 0.108, 0.07, 0.115, 0, 0.25, 0.01));
      if (look.female) this.head.add(part(G.sphere, hair, 0.11, 0.13, 0.08, 0, 0.18, 0.05));
    }

    const ex = new Set(look.extras ?? []);
    const extraMat = mat(look.extraColor ?? 0xb71c1c);
    if (ex.has("beard")) this.head.add(part(G.sphere, hair, 0.085, 0.06, 0.07, 0, 0.1, -0.04));
    if (ex.has("sunglasses")) this.head.add(part(G.box, mat(0x050505, 0.2), 0.17, 0.035, 0.02, 0, 0.2, -0.11));
    if (ex.has("cap")) this.head.add(part(G.sphere, extraMat, 0.115, 0.06, 0.12, 0, 0.27, 0));
    if (ex.has("policeCap")) {
      this.head.add(part(G.cylClosed, mat(0x1a237e), 0.12, 0.07, 0.12, 0, 0.3, 0));
      this.head.add(part(G.box, mat(0x111111), 0.16, 0.01, 0.1, 0, 0.27, -0.1));
    }
    if (ex.has("gamchha")) this.head.add(part(G.cylClosed, mat(gamchhaTex()), 0.12, 0.05, 0.12, 0, 0.27, 0));
    if (ex.has("braid")) {
      for (let i = 0; i < 5; i++) this.head.add(part(G.sphere, hair, 0.035, 0.045, 0.035, 0, 0.12 - i * 0.075, 0.12 + i * 0.01));
    }
    if (ex.has("bun")) this.head.add(part(G.sphere, hair, 0.06, 0.06, 0.06, 0, 0.22, 0.12));
    if (ex.has("nosepin")) this.head.add(part(G.sphere, mat(0xffd54f, 0.2), 0.008, 0.008, 0.008, 0.02, 0.15, -0.125));
    if (ex.has("orna")) {
      const orna = part(G.box, extraMat, 0.06, 0.62, 0.24, 0, 0.32, 0);
      orna.rotation.z = -0.75;
      this.hips.add(orna);
    }
    if (ex.has("backpack")) this.hips.add(part(G.box, extraMat, 0.28, 0.32, 0.12, 0, 0.35, 0.16));
    if (ex.has("watch")) this.armL.add(part(G.box, mat(0x111111, 0.3), 0.055, 0.03, 0.055, 0, -0.5, 0));
  }

  punch(): void {
    this.punchT = 0.35;
  }

  update(dt: number): void {
    this.animate(dt);
    if (this.rig) {
      this.rig.apply(
        {
          legL: this.legL.rotation.x, legR: this.legR.rotation.x,
          armLx: this.armL.rotation.x, armRx: this.armR.rotation.x,
          armLz: this.armL.rotation.z, armRz: this.armR.rotation.z,
          hipsDy: this.hips.position.y - 0.95, speed: this.speed, pose: this.pose,
        },
        dt,
      );
    }
  }

  private animate(dt: number): void {
    const { legL, legR, armL, armR, hips } = this;
    this.body.rotation.set(0, 0, 0);
    this.body.position.set(0, 0, 0);
    hips.position.y = 0.95;
    armL.rotation.set(0, 0, 0);
    armR.rotation.set(0, 0, 0);
    legL.rotation.set(0, 0, 0);
    legR.rotation.set(0, 0, 0);

    switch (this.pose) {
      case "sit":
        legL.rotation.x = legR.rotation.x = -1.45;
        hips.position.y = 0.55;
        armL.rotation.x = armR.rotation.x = -1.0;
        return;
      case "pedal":
        this.phase += dt * (2 + this.speed * 1.2);
        hips.position.y = 0.75;
        legL.rotation.x = -1.0 + Math.sin(this.phase) * 0.45;
        legR.rotation.x = -1.0 - Math.sin(this.phase) * 0.45;
        armL.rotation.x = armR.rotation.x = -1.2;
        return;
      case "wave":
        this.phase += dt * 5;
        armR.rotation.z = 2.6 + Math.sin(this.phase) * 0.4;
        armL.rotation.x = Math.sin(this.phase * 0.5) * 0.2;
        return;
      case "hands-up":
        armL.rotation.z = -2.8;
        armR.rotation.z = 2.8;
        return;
      case "knocked":
        this.body.rotation.x = -Math.PI / 2;
        this.body.position.y = 0.15;
        armL.rotation.z = -1.2;
        armR.rotation.z = 0.8;
        legL.rotation.x = 0.3;
        return;
      default: {
        const s = Math.min(this.speed, 7);
        // cadence follows speed so strides match the ground covered; swing widens smoothly into a run
        this.phase += dt * (s < 0.15 ? 1.5 : 2.2 + s * 1.55);
        const ease = Math.min(1, s / 1.2);
        const amp = ease * (0.42 + 0.5 * THREE.MathUtils.smoothstep(s, 1.5, 6));
        legL.rotation.x = Math.sin(this.phase) * amp;
        legR.rotation.x = -Math.sin(this.phase) * amp;
        armL.rotation.x = -Math.sin(this.phase) * amp * 0.8;
        armR.rotation.x = Math.sin(this.phase) * amp * 0.8;
        hips.position.y = s < 0.1 ? 0.95 + Math.sin(this.phase * 0.6) * 0.005 : 0.95 + Math.abs(Math.cos(this.phase)) * 0.03 * Math.min(1, s);
      }
    }
    if (this.punchT > 0) {
      this.punchT -= dt;
      armR.rotation.x = -1.6;
    }
  }
}

let gamchha: THREE.Texture | null = null;
function gamchhaTex(): THREE.Texture {
  return (gamchha ??= checkPattern("#c62828", "#ffffff", "#1565c0", 12));
}

const SKINS = [0x8d5a3b, 0x7a4b30, 0x9a6343, 0x6b4128, 0xa87553, 0x5c3a24];
const pick = <T,>(a: T[], r: () => number): T => a[Math.floor(r() * a.length)];

let mushfiqTop: THREE.Texture | null = null;
let meherinTop: THREE.Texture | null = null;

/** Mushfiq: early 30s, Old Dhaka. Faded check shirt, dark trousers, stubble, cheap watch. */
export function mushfiqLook(): Look {
  return {
    skin: 0x8a5838, hair: 0x141210,
    top: (mushfiqTop ??= checkPattern("#5b6f8f", "#a23b3b", "#e6e0d0", 18)),
    bottom: "pants", bottomColor: 0x2b2d33, height: 1.04, extras: ["beard", "watch"],
  };
}

/** Meherin: late 20s, Mirpur. Printed salwar kameez, orna worn crossbody, braid, nose pin. */
export function meherinLook(): Look {
  return {
    skin: 0x9a6343, hair: 0x0f0c0a,
    top: (meherinTop ??= printPattern("#ad1457", "#ffd54f", 5)),
    bottom: "salwar", bottomColor: 0xf3e5c8, female: true, height: 0.98,
    extras: ["orna", "braid", "nosepin"], extraColor: 0xffb300,
  };
}

/** Rafiq: Bishal bhai's nervous courier. Sweaty panjabi, backpack, glasses. */
export function rafiqLook(): Look {
  return {
    skin: 0x9c6a48, hair: 0x15110e,
    top: 0x8fa3b0, bottom: "pants", bottomColor: 0x3a3f4a, height: 0.97,
    extras: ["sunglasses", "backpack"], extraColor: 0x2e4057,
  };
}

let lungiTex: THREE.Texture[] | null = null;
function lungis(): THREE.Texture[] {
  return (lungiTex ??= [
    checkPattern("#1e3a6b", "#2e7d32", "#ffffff", 14),
    checkPattern("#4a148c", "#1565c0", "#ffeb3b", 16),
    checkPattern("#1b5e20", "#212121", "#e0e0e0", 12),
    checkPattern("#6d4c41", "#283593", "#fafafa", 18),
  ]);
}
let prints: THREE.Texture[] | null = null;
function printsTex(): THREE.Texture[] {
  return (prints ??= [
    printPattern("#7b1fa2", "#ffffff", 11), printPattern("#0277bd", "#ffeb3b", 12),
    printPattern("#e65100", "#ffffff", 13), printPattern("#2e7d32", "#ffeb3b", 14),
    printPattern("#c2185b", "#ffeb3b", 15), printPattern("#3949ab", "#ffffff", 16),
  ]);
}
let shirts: THREE.Texture[] | null = null;
function shirtsTex(): THREE.Texture[] {
  return (shirts ??= [
    checkPattern("#37474f", "#ffffff", "#212121", 14), checkPattern("#5d4037", "#ffffff", "#212121", 14),
    checkPattern("#1565c0", "#ffffff", "#212121", 14), checkPattern("#ad1457", "#ffffff", "#212121", 14),
  ]);
}

export type NpcRole = "civilian" | "rickshawalla" | "police" | "trafficPolice" | "mastan" | "driver" | "busHelper";

export function randomLook(role: NpcRole, r: () => number = Math.random): Look {
  const skin = pick(SKINS, r);
  const hair = r() < 0.15 ? 0x6b6b6b : 0x15110e;
  switch (role) {
    case "rickshawalla":
      return { skin, hair, top: pick([0xe0e0e0, 0x8d6e63, 0x90a4ae, 0xffffff], r), bottom: "lungi", bottomColor: pick(lungis(), r), extras: r() < 0.6 ? ["gamchha"] : ["beard"] };
    case "police":
      return { skin, hair, top: 0x26324a, bottom: "pants", bottomColor: 0x1d2536, extras: ["policeCap"], height: 1.03 };
    case "trafficPolice":
      return { skin, hair, top: 0xf5f5f5, bottom: "pants", bottomColor: 0x1a237e, extras: ["policeCap"] };
    case "mastan":
      return { skin, hair, top: pick([0x111111, 0x8b0000, 0x1a1a40], r), bottom: "pants", bottomColor: 0x1a1a1a, extras: ["sunglasses", "beard"], height: 1.05 };
    case "busHelper":
      return { skin, hair, top: pick([0x4e342e, 0x37474f, 0x5d4037], r), bottom: r() < 0.5 ? "lungi" : "pants", bottomColor: r() < 0.5 ? pick(lungis(), r) : 0x333333, height: 0.95 };
    default: {
      if (r() < 0.4) {
        const kind = r();
        if (kind < 0.35) return { skin, hair, top: pick([0xc2185b, 0x00897b, 0xf57c00, 0x5e35b1], r), bottom: "saree", bottomColor: pick(printsTex(), r), female: true, extras: ["bun"] };
        if (kind < 0.55) return { skin, hair, top: 0x111111, bottom: "burqa", bottomColor: 0x121212, female: true };
        return { skin, hair, top: pick(printsTex(), r), bottom: "salwar", bottomColor: pick([0xffffff, 0xf3e5c8, 0x212121], r), female: true, extras: ["orna", r() < 0.5 ? "braid" : "bun"], extraColor: pick([0xffb300, 0xe91e63, 0x00bcd4, 0xffffff], r) };
      }
      const kind = r();
      if (kind < 0.25) return { skin, hair, top: pick([0xffffff, 0xe0e0e0, 0x90caf9], r), bottom: "panjabi", bottomColor: 0xf5f5f5, extras: r() < 0.5 ? ["beard", "cap"] : ["beard"], extraColor: 0xffffff };
      if (kind < 0.45) return { skin, hair, top: pick([0xe0e0e0, 0x8d6e63, 0x546e7a], r), bottom: "lungi", bottomColor: pick(lungis(), r), extras: r() < 0.3 ? ["gamchha"] : [] };
      return {
        skin, hair,
        top: r() < 0.4 ? pick(shirtsTex(), r) : pick([0xffffff, 0x64b5f6, 0xe57373, 0x81c784, 0xfff176, 0x9575cd], r),
        bottom: "pants",
        bottomColor: pick([0x263238, 0x3e2723, 0x37474f, 0x1a237e, 0x5d4037], r),
        extras: r() < 0.25 ? ["backpack"] : r() < 0.3 ? ["sunglasses"] : [],
        extraColor: pick([0x1565c0, 0xc62828, 0x2e7d32], r),
      };
    }
  }
}
