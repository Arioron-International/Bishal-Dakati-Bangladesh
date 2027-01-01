import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { bikeLean, isPedal, SPECS, Vehicle, type VehicleKind, type VehicleSpec } from "../physics/vehicle";
import type { PhysicsWorld } from "../physics/world";
import { busLivery, plateTexture, rickshawArt, truckBack, BN_FONT } from "../world/textures";
import { Character, randomLook, type NpcRole } from "./character";
import { instantiateBody, instantiateWheel, vehicleTemplate } from "../world/models";

/** Canvas textures default to flipY; glTF UVs expect the image unflipped. */
const forGltf = (t: THREE.Texture): THREE.Texture => {
  const c = t.clone();
  c.flipY = false;
  c.needsUpdate = true;
  return c;
};
const VAN_FRAME_COLOURS = [0x1b3b6f, 0x2e7d32, 0x8e1b1b, 0x37474f, 0x00695c];
const TARP_COLOURS = [0x1565c0, 0x2e7d32, 0xc62828, 0xef6c00, 0x455a64];
const VINYL_COLOURS = [0x1a1a1a, 0xc62828, 0x1565c0, 0x2e7d32, 0x6a1b9a, 0xf9a825, 0xd81b60];

export interface VehicleModel {
  root: THREE.Group;
  wheels: THREE.Object3D[];
  headlights: THREE.MeshStandardMaterial;
  brakelights: THREE.MeshStandardMaterial;
  siren?: [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial];
  driverSeat: THREE.Vector3; // local position for a seated driver
  driverPose: "sit" | "pedal" | "ride";
  exitSide: THREE.Vector3; // local offset where the driver steps out
  /** For each drawn wheel, the physics wheel it follows (a bike draws one wheel per pair of rays). */
  wheelOf?: number[];
}

const mats = new Map<string, THREE.MeshStandardMaterial>();
function M(color: number, rough = 0.5, metal = 0.1, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  const k = `${color}-${rough}-${metal}-${JSON.stringify(extra)}`;
  let m = mats.get(k);
  if (!m) mats.set(k, (m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra })));
  return m;
}
const GLASS = () => M(0x1a2027, 0.08, 0.6);
const TIRE = () => M(0x161616, 0.9);
const DARK = () => M(0x222222, 0.6, 0.4);
const CHROME = () => M(0xcfd2d4, 0.25, 0.9);

function rbox(w: number, h: number, d: number, r: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2) - 0.001), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
function box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
}
function plane(w: number, h: number, m: THREE.Material, x: number, y: number, z: number, ry = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  return mesh;
}
function wheel(r: number, w: number, spoked = false): THREE.Object3D {
  const g = new THREE.Group();
  const spin = new THREE.Group();
  spin.name = "spin";
  g.add(spin);
  if (spoked) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(r - 0.02, 0.025, 6, 24), TIRE());
    rim.rotation.y = Math.PI / 2;
    spin.add(rim);
    for (let i = 0; i < 8; i++) {
      const s = box(0.01, r * 2 - 0.05, 0.01, CHROME());
      s.rotation.x = (i / 8) * Math.PI;
      spin.add(s);
    }
  } else {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 18), TIRE());
    t.rotation.z = Math.PI / 2;
    t.castShadow = true;
    spin.add(t);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 10), M(0x9e9e9e, 0.4, 0.7));
    hub.rotation.z = Math.PI / 2;
    spin.add(hub);
  }
  return g;
}

function textPlane(text: string, w: number, h: number, bg: string, fg: string): THREE.MeshStandardMaterial {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = Math.round((512 * h) / w);
  const g = c.getContext("2d")!;
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = fg;
  g.font = `bold ${Math.floor(c.height * 0.6)}px ${BN_FONT}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, c.width / 2, c.height / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, transparent: bg === "transparent" });
}

function lights(model: Partial<VehicleModel>): void {
  model.headlights = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d0, emissiveIntensity: 0.4 });
  model.brakelights = new THREE.MeshStandardMaterial({ color: 0x550000, emissive: 0xff1a1a, emissiveIntensity: 0.3 });
}

/** Per-vehicle red / blue light-bar materials; VehicleEntity.sync flashes their emissive intensity. */
function sirenMaterials(): [THREE.MeshStandardMaterial, THREE.MeshStandardMaterial] {
  return [
    new THREE.MeshStandardMaterial({ color: 0x330000, emissive: 0xff0000, emissiveIntensity: 0.2, toneMapped: false }),
    new THREE.MeshStandardMaterial({ color: 0x000033, emissive: 0x2244ff, emissiveIntensity: 0.2, toneMapped: false }),
  ];
}

const BODY_COLORS = [0xf5f5f5, 0xd0d3d6, 0x1c1c1c, 0x7a0f14, 0x1c3f75, 0x6e6e6e, 0xe8e2d0];
/** Easy-bikes come painted green, blue, red, yellow or sky blue, rarely the same twice on one street. */
const EASY_BIKE_COLORS = [0x1e7d4a, 0x1565c0, 0xc62828, 0xf9a825, 0x0288d1, 0x6a1b9a];
/** Commuter bikes: red, black, blue and silver, mostly. */
const BIKE_COLORS = [0xb71c1c, 0x1a1a1a, 0x0d47a1, 0x9ea3a8, 0xc62828, 0x263238];

/** A rod from a to b (local space), for forks, rails and pipes. */
function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material): THREE.Mesh {
  const len = a.distanceTo(b);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), m);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  mesh.castShadow = true;
  return mesh;
}
const v3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function buildModel(kind: VehicleKind, seed = Math.random() * 1e6): VehicleModel {
  const spec = SPECS[kind];
  const [hx, hy, hz] = spec.halfExtents;
  const root = new THREE.Group();
  const m: Partial<VehicleModel> = { root, wheels: [], driverPose: "sit" };
  lights(m);
  const r = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const plate = new THREE.MeshStandardMaterial({ map: plateTexture(seed | 0), roughness: 0.5 });
  const bottom = -hy; // chassis bottom in local space

  const tpl = vehicleTemplate(kind);
  if (tpl) {
    // detailed Blender model; this vehicle gets its own plate, art and vinyl colours
    const pick = <T,>(a: T[]) => a[(r() * a.length) | 0];
    const body = instantiateBody(tpl, {
      headlight: m.headlights!,
      brakelight: m.brakelights!,
      plate: new THREE.MeshStandardMaterial({ map: forGltf(plateTexture(seed | 0)), roughness: 0.5 }),
      rickshaw_art: new THREE.MeshStandardMaterial({ map: forGltf(rickshawArt(seed | 0)), roughness: 0.6, side: THREE.DoubleSide }),
      recolour: kind === "sedan"
        ? { paint: pick(BODY_COLORS) }
        : kind === "rickshaw_van"
        ? { frame_paint: pick(VAN_FRAME_COLOURS), tarp: pick(TARP_COLOURS) }
        : kind === "motorbike"
        ? { paint: pick(BIKE_COLORS) }
        : kind === "easy_bike"
        ? { paint: pick(EASY_BIKE_COLORS) }
        : { hood_vinyl: pick(VINYL_COLOURS), seat_vinyl: pick(VINYL_COLOURS) },
    });
    // light-bar lenses (siren_red / siren_blue) get this vehicle's own flashing materials
    const siren = sirenMaterials();
    let hasSiren = false;
    const sirenSwap = (mat: THREE.Material): THREE.Material => {
      if (mat.name !== "siren_red" && mat.name !== "siren_blue") return mat;
      hasSiren = true;
      return mat.name === "siren_red" ? siren[0] : siren[1];
    };
    body.traverse((c) => {
      const mesh = c as THREE.Mesh;
      if (mesh.isMesh) mesh.material = Array.isArray(mesh.material) ? mesh.material.map(sirenSwap) : sirenSwap(mesh.material);
    });
    if (hasSiren) m.siren = siren;
    root.add(body);
    m.driverSeat = tpl.seat?.clone() ?? new THREE.Vector3(0, bottom + 0.4, -0.5);
    m.exitSide = tpl.exit?.clone() ?? new THREE.Vector3(-(hx + 0.6), 0, 0);
    if (tpl.pose) m.driverPose = tpl.pose;
  } else switch (kind) {
    case "cng": {
      const green = M(0x1f8f3a, 0.45, 0.2);
      root.add(rbox(1.3, 0.55, 2.5, 0.15, green, 0, bottom + 0.45, 0.1));
      root.add(rbox(1.05, 0.85, 0.55, 0.2, green, 0, bottom + 0.95, -1.05));
      root.add(plane(0.9, 0.55, GLASS(), 0, bottom + 1.35, -1.33, Math.PI).rotateX(-0.25));
      root.add(rbox(1.42, 0.07, 2.35, 0.03, M(0x163d22, 0.6), 0, bottom + 1.78, 0.05));
      for (const [x, z] of [[-0.66, -0.8], [0.66, -0.8], [-0.66, 1.15], [0.66, 1.15]]) root.add(box(0.05, 1.05, 0.05, DARK(), x, bottom + 1.25, z));
      // the iconic steel cage doors
      for (const side of [-1, 1]) {
        for (let z = -0.25; z <= 1.1; z += 0.12) root.add(box(0.02, 0.85, 0.02, DARK(), side * 0.66, bottom + 1.15, z));
        root.add(box(0.02, 0.03, 1.4, DARK(), side * 0.66, bottom + 0.82, 0.42));
        root.add(box(0.02, 0.03, 1.4, DARK(), side * 0.66, bottom + 1.55, 0.42));
      }
      root.add(rbox(1.2, 0.18, 0.6, 0.06, M(0x3e2723, 0.8), 0, bottom + 0.9, 0.75)); // bench
      root.add(box(0.15, 0.08, 0.04, m.headlights!, 0, bottom + 1.05, -1.34));
      root.add(box(0.5, 0.18, 0.02, plate, 0, bottom + 0.55, 1.36).rotateY(Math.PI));
      root.add(box(0.12, 0.08, 0.02, m.brakelights!, -0.5, bottom + 0.6, 1.36));
      root.add(box(0.12, 0.08, 0.02, m.brakelights!, 0.5, bottom + 0.6, 1.36));
      m.driverSeat = new THREE.Vector3(0, bottom + 0.42, -0.55);
      m.exitSide = new THREE.Vector3(-1.3, 0, -0.4);
      break;
    }
    case "rickshaw": {
      const art = new THREE.MeshStandardMaterial({ map: rickshawArt(seed | 0), roughness: 0.6, side: THREE.DoubleSide });
      const vinyl = M([0xc62828, 0x1565c0, 0x2e7d32, 0x6a1b9a][(r() * 4) | 0], 0.35, 0.3, { side: THREE.DoubleSide });
      // frame
      root.add(box(0.05, 0.05, 1.9, DARK(), 0, bottom + 0.45, -0.15));
      root.add(box(0.05, 0.6, 0.05, DARK(), 0, bottom + 0.75, -1.1));
      root.add(box(0.5, 0.04, 0.04, CHROME(), 0, bottom + 1.08, -1.1)); // handlebar
      root.add(rbox(0.22, 0.08, 0.3, 0.03, M(0x111111), 0, bottom + 0.98, -0.6)); // puller's saddle
      // passenger box & seat
      root.add(rbox(1.15, 0.35, 0.8, 0.06, art, 0, bottom + 0.55, 0.55));
      root.add(rbox(1.1, 0.15, 0.55, 0.06, vinyl, 0, bottom + 0.82, 0.55));
      root.add(rbox(1.1, 0.5, 0.1, 0.04, vinyl, 0, bottom + 1.1, 0.85));
      // folding hood
      const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.15, 16, 1, true, 0, Math.PI), vinyl);
      hood.rotation.z = Math.PI / 2;
      hood.rotation.y = Math.PI / 2;
      hood.position.set(0, bottom + 1.35, 0.7);
      hood.castShadow = true;
      root.add(hood);
      root.add(plane(1.05, 0.5, art, 0, bottom + 0.55, 0.96)); // back panel art
      // tassels
      for (let i = -2; i <= 2; i++) root.add(box(0.03, 0.2, 0.03, M(0xffeb3b, 0.5), i * 0.22, bottom + 1.3, 1.28));
      m.driverSeat = new THREE.Vector3(0, bottom + 0.35, -0.6);
      m.driverPose = "pedal";
      m.exitSide = new THREE.Vector3(-1.1, 0, -0.5);
      break;
    }
    case "rickshaw_van": {
      const frame = M(VAN_FRAME_COLOURS[(r() * VAN_FRAME_COLOURS.length) | 0], 0.45, 0.5);
      const plank = M(0x8a6038, 0.85);
      // cycle front: fork, saddle, handlebar
      root.add(box(0.05, 0.05, 0.75, frame, 0, bottom + 0.45, -0.75));
      root.add(box(0.05, 0.6, 0.05, frame, 0, bottom + 0.75, -1.05));
      root.add(box(0.62, 0.04, 0.04, CHROME(), 0, bottom + 1.08, -0.98)); // handlebar
      root.add(rbox(0.22, 0.08, 0.3, 0.03, M(0x111111), 0, bottom + 0.65, -0.6)); // saddle
      // flat plank bed with low rails, open at the front
      root.add(rbox(1.2, 0.05, 1.62, 0.01, plank, 0, bottom + 0.2, 0.51));
      for (const s of [-1, 1]) {
        root.add(box(0.04, 0.04, 1.6, frame, s * 0.58, bottom + 0.46, 0.51));
        for (const z of [-0.28, 0.5, 1.3]) root.add(box(0.03, 0.24, 0.03, frame, s * 0.58, bottom + 0.34, z));
      }
      root.add(box(1.2, 0.04, 0.04, frame, 0, bottom + 0.46, 1.3));
      // load: sacks, a crate and a tarp bundle
      for (const [x, z] of [[-0.28, 0.02], [0.27, 0], [-0.27, 0.38], [0.28, 0.37]]) root.add(rbox(0.5, 0.22, 0.34, 0.08, M(0xe6dcc2, 0.95), x, bottom + 0.34, z));
      root.add(box(0.42, 0.3, 0.36, M(0xb48a55, 0.85), -0.3, bottom + 0.38, 0.86));
      root.add(rbox(0.48, 0.34, 0.5, 0.08, M(TARP_COLOURS[(r() * TARP_COLOURS.length) | 0], 0.6), 0.27, bottom + 0.4, 0.95));
      root.add(box(0.12, 0.08, 0.02, m.brakelights!, -0.45, bottom + 0.09, 1.33));
      root.add(box(0.12, 0.08, 0.02, m.brakelights!, 0.45, bottom + 0.09, 1.33));
      m.driverSeat = new THREE.Vector3(0, bottom + 0.35, -0.6);
      m.driverPose = "pedal";
      m.exitSide = new THREE.Vector3(-1.15, 0, -0.55);
      break;
    }
    case "bus": {
      const livery = new THREE.MeshStandardMaterial({ map: busLivery(seed | 0), roughness: 0.55, metalness: 0.15 });
      const base = M(0xb0b0b0, 0.5, 0.2);
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.7, 10.2, 4, 4, 24), base);
      // dents: push some side vertices inward
      const pos = body.geometry.getAttribute("position");
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        if (Math.abs(Math.abs(x) - 1.25) < 0.01 && r() < 0.25) pos.setX(i, x - Math.sign(x) * r() * 0.07);
      }
      body.geometry.computeVertexNormals();
      body.position.y = bottom + 1.65;
      body.castShadow = true;
      root.add(body);
      root.add(plane(10.1, 2.55, livery, 1.262, bottom + 1.65, 0, Math.PI / 2));
      root.add(plane(10.1, 2.55, livery, -1.262, bottom + 1.65, 0, -Math.PI / 2));
      root.add(plane(2.3, 1.1, GLASS(), 0, bottom + 2.3, -5.11, Math.PI));
      root.add(plane(2.3, 0.35, textPlane("গুলিস্তান", 2.3, 0.35, "#111", "#ff9800"), 0, bottom + 2.95, -5.12, Math.PI));
      root.add(box(2.2, 0.35, 0.05, DARK(), 0, bottom + 0.75, -5.12));
      root.add(box(0.25, 0.15, 0.04, m.headlights!, -0.95, bottom + 0.95, -5.13));
      root.add(box(0.25, 0.15, 0.04, m.headlights!, 0.95, bottom + 0.95, -5.13));
      root.add(box(0.25, 0.2, 0.04, m.brakelights!, -1.0, bottom + 0.9, 5.12));
      root.add(box(0.25, 0.2, 0.04, m.brakelights!, 1.0, bottom + 0.9, 5.12));
      root.add(box(0.6, 0.2, 0.02, plate, 0, bottom + 0.7, 5.12).rotateY(Math.PI));
      // open door on the left (passenger side in Bangladesh)
      root.add(plane(0.9, 2.0, M(0x0b0b0b, 0.9), -1.27, bottom + 1.35, -3.7, -Math.PI / 2));
      root.add(box(2.3, 0.1, 9.5, DARK(), 0, bottom + 3.05, 0.2)); // roof rack
      m.driverSeat = new THREE.Vector3(0.65, bottom + 0.8, -4.3);
      m.exitSide = new THREE.Vector3(-2.0, 0, -3.7);
      break;
    }
    case "microbus": {
      const col = M([0xf2f2f2, 0xbfc3c7, 0x2d2d2d][(r() * 3) | 0], 0.3, 0.5);
      root.add(rbox(1.85, 1.65, 4.6, 0.18, col, 0, bottom + 1.1, 0));
      for (const s of [-1, 1]) root.add(plane(3.6, 0.55, GLASS(), s * 0.931, bottom + 1.55, 0.3, s * Math.PI / 2));
      root.add(plane(1.6, 0.7, GLASS(), 0, bottom + 1.5, -2.31, Math.PI));
      root.add(box(0.3, 0.12, 0.03, m.headlights!, -0.6, bottom + 0.75, -2.31));
      root.add(box(0.3, 0.12, 0.03, m.headlights!, 0.6, bottom + 0.75, -2.31));
      root.add(box(0.12, 0.3, 0.03, m.brakelights!, -0.8, bottom + 0.9, 2.31));
      root.add(box(0.12, 0.3, 0.03, m.brakelights!, 0.8, bottom + 0.9, 2.31));
      root.add(box(0.5, 0.15, 0.02, plate, 0, bottom + 0.6, 2.31).rotateY(Math.PI));
      m.driverSeat = new THREE.Vector3(0.45, bottom + 0.75, -1.4);
      m.exitSide = new THREE.Vector3(1.6, 0, -1.4);
      break;
    }
    case "truck": {
      const cab = M([0xf57c00, 0xfbc02d, 0x2e7d32, 0x1565c0][(r() * 4) | 0], 0.45, 0.2);
      const wood = M(0x8d6e63, 0.9);
      root.add(rbox(2.2, 1.7, 1.7, 0.15, cab, 0, bottom + 1.35, -2.65));
      root.add(plane(1.9, 0.7, GLASS(), 0, bottom + 1.75, -3.51, Math.PI));
      root.add(box(2.25, 0.25, 5.3, DARK(), 0, bottom + 0.62, 0.9));
      for (const s of [-1, 1]) root.add(box(0.08, 1.1, 5.2, wood, s * 1.08, bottom + 1.3, 0.9));
      root.add(box(2.2, 1.1, 0.08, wood, 0, bottom + 1.3, -1.7));
      root.add(plane(2.1, 1.1, new THREE.MeshStandardMaterial({ map: truckBack(seed | 0), roughness: 0.6 }), 0, bottom + 1.3, 3.56));
      root.add(box(0.3, 0.15, 0.04, m.headlights!, -0.8, bottom + 0.8, -3.51));
      root.add(box(0.3, 0.15, 0.04, m.headlights!, 0.8, bottom + 0.8, -3.51));
      root.add(box(0.25, 0.15, 0.04, m.brakelights!, -0.9, bottom + 0.6, 3.58));
      root.add(box(0.25, 0.15, 0.04, m.brakelights!, 0.9, bottom + 0.6, 3.58));
      // a load of sacks
      for (let i = 0; i < 6; i++) root.add(rbox(0.9, 0.45, 0.6, 0.15, M(0xd7ccc8, 0.95), (i % 2 ? 0.5 : -0.5), bottom + 1.0, -1.0 + Math.floor(i / 2) * 1.3));
      m.driverSeat = new THREE.Vector3(0.55, bottom + 0.95, -2.7);
      m.exitSide = new THREE.Vector3(2.0, 0, -2.7);
      break;
    }
    case "police": {
      const white = M(0xf2f2f2, 0.3, 0.4);
      const blue = M(0x1a3a8a, 0.4, 0.3);
      root.add(rbox(1.9, 0.75, 5.2, 0.15, white, 0, bottom + 0.6, 0));
      root.add(rbox(1.75, 0.65, 2.3, 0.15, white, 0, bottom + 1.25, -0.55));
      for (const s of [-1, 1]) {
        root.add(plane(2.0, 0.42, GLASS(), s * 0.876, bottom + 1.32, -0.55, s * Math.PI / 2));
        root.add(plane(4.8, 0.2, blue, s * 0.952, bottom + 0.6, 0, s * Math.PI / 2));
        root.add(plane(1.2, 0.3, textPlane("পুলিশ", 1.2, 0.3, "#1a3a8a", "#ffffff"), s * 0.953, bottom + 0.82, 0.3, s * Math.PI / 2));
      }
      root.add(plane(1.5, 0.55, GLASS(), 0, bottom + 1.3, -1.71, Math.PI).rotateX(-0.3));
      // open bed rails
      root.add(box(1.85, 0.4, 0.06, white, 0, bottom + 1.15, 2.58));
      const [red, blu] = sirenMaterials();
      root.add(box(0.6, 0.14, 0.3, red, -0.35, bottom + 1.65, -0.6));
      root.add(box(0.6, 0.14, 0.3, blu, 0.35, bottom + 1.65, -0.6));
      m.siren = [red, blu];
      root.add(box(0.3, 0.12, 0.03, m.headlights!, -0.65, bottom + 0.75, -2.61));
      root.add(box(0.3, 0.12, 0.03, m.headlights!, 0.65, bottom + 0.75, -2.61));
      root.add(box(0.2, 0.15, 0.03, m.brakelights!, -0.8, bottom + 0.75, 2.62));
      root.add(box(0.2, 0.15, 0.03, m.brakelights!, 0.8, bottom + 0.75, 2.62));
      m.driverSeat = new THREE.Vector3(0.4, bottom + 0.6, -0.7);
      m.exitSide = new THREE.Vector3(1.6, 0, -0.7);
      break;
    }
    case "motorbike": {
      // a generic 100-150cc commuter: teardrop tank, long flat seat, upright bars, spoke-less alloy wheels
      const paint = M(BIKE_COLORS[(r() * BIKE_COLORS.length) | 0], 0.3, 0.45);
      paint.name = "paint";
      const black = M(0x161616, 0.7, 0.2);
      const seat = M(0x101010, 0.85);
      const g = bottom - spec.suspensionRest - spec.wheelRadius + 0.1; // ground
      const [fz, rz] = [spec.wheels![0].z, spec.wheels![2].z];
      root.add(rbox(0.28, 0.2, 0.46, 0.09, paint, 0, g + 0.86, -0.2)); // tank
      root.add(rbox(0.25, 0.08, 0.6, 0.04, seat, 0, g + 0.88, 0.3)); // seat
      root.add(rbox(0.3, 0.2, 0.36, 0.05, paint, 0, g + 0.7, 0.3)); // side covers
      root.add(rbox(0.2, 0.08, 0.42, 0.03, paint, 0, g + 0.8, 0.72)); // tail
      root.add(rbox(0.24, 0.28, 0.34, 0.04, DARK(), 0, g + 0.48, -0.08)); // engine
      root.add(box(0.3, 0.1, 0.14, M(0x8a8d90, 0.5, 0.6), 0, g + 0.4, -0.08)); // crankcase
      root.add(rod(v3(0, g + 0.82, -0.42), v3(0, g + 0.45, 0.1), 0.035, black)); // down tube
      root.add(rod(v3(0, g + 0.5, 0.1), v3(0, g + 0.3, rz), 0.03, black)); // swingarm
      for (const x of [-0.13, 0.13]) root.add(rod(v3(x, g + 0.82, 0.55), v3(x, g + 0.32, rz), 0.025, CHROME())); // shocks
      root.add(rod(v3(0.15, g + 0.36, -0.05), v3(0.17, g + 0.36, 0.45), 0.035, CHROME())); // exhaust
      root.add(rod(v3(0.17, g + 0.38, 0.45), v3(0.17, g + 0.42, 0.85), 0.05, CHROME())); // silencer
      // front: forks raked back to the head, bars, headlamp, mudguard
      const head = v3(0, g + 0.98, fz + 0.2);
      for (const x of [-0.09, 0.09]) root.add(rod(v3(x, g + spec.wheelRadius, fz), v3(x, head.y, head.z), 0.025, CHROME()));
      root.add(box(0.7, 0.03, 0.03, CHROME(), 0, g + 1.06, fz + 0.24)); // handlebar
      for (const x of [-0.33, 0.33]) {
        root.add(box(0.03, 0.035, 0.12, seat, x, g + 1.06, fz + 0.24).rotateY(Math.PI / 2));
        root.add(rod(v3(x * 0.75, g + 1.06, fz + 0.24), v3(x * 0.85, g + 1.3, fz + 0.26), 0.008, CHROME())); // mirror stalks
        root.add(rbox(0.1, 0.06, 0.02, 0.01, black, x * 0.88, g + 1.32, fz + 0.26));
      }
      root.add(rbox(0.24, 0.22, 0.14, 0.06, black, 0, g + 0.92, fz + 0.06)); // headlamp nacelle
      root.add(box(0.15, 0.12, 0.02, m.headlights!, 0, g + 0.92, fz - 0.015));
      for (const x of [-0.13, 0.13]) root.add(box(0.05, 0.04, 0.04, M(0xff9800, 0.3, 0, { emissive: 0x552200 }), x, g + 0.9, fz + 0.02)); // indicators
      root.add(rbox(0.13, 0.04, 0.5, 0.02, paint, 0, g + spec.wheelRadius * 2 + 0.06, fz)); // front mudguard
      root.add(rbox(0.13, 0.04, 0.32, 0.02, black, 0, g + spec.wheelRadius * 2 + 0.08, rz + 0.12)); // rear hugger
      root.add(rod(v3(-0.12, g + 0.9, 0.55), v3(-0.12, g + 0.9, 0.85), 0.015, CHROME())); // grab rail
      root.add(rod(v3(0.12, g + 0.9, 0.55), v3(0.12, g + 0.9, 0.85), 0.015, CHROME()));
      root.add(box(0.12, 0.06, 0.03, m.brakelights!, 0, g + 0.8, 0.94));
      root.add(box(0.26, 0.14, 0.02, plate, 0, g + 0.62, 0.98).rotateY(Math.PI));
      m.driverSeat = new THREE.Vector3(0, g + 0.3, 0.22);
      m.driverPose = "ride";
      m.exitSide = new THREE.Vector3(-0.95, 0, 0.1);
      m.wheelOf = [0, 2];
      break;
    }
    case "easy_bike": {
      // fallback for a missing GLB: nose, open tub with two benches, flat canopy on four posts
      const paint = M(EASY_BIKE_COLORS[(r() * EASY_BIKE_COLORS.length) | 0], 0.35, 0.25);
      const vinyl = M(0x5a1a1a, 0.55);
      const g = bottom - spec.suspensionRest - spec.wheelRadius + 0.1; // ground
      root.add(rbox(0.66, 0.56, 0.5, 0.12, paint, 0, g + 0.79, -1.14)); // nose
      root.add(box(0.15, 0.1, 0.03, m.headlights!, 0, g + 0.88, -1.4));
      root.add(plane(0.74, 0.45, GLASS(), 0, g + 1.33, -1.12, Math.PI));
      root.add(box(0.7, 0.03, 0.03, CHROME(), 0, g + 1.21, -0.9)); // handlebar
      root.add(rbox(0.34, 0.09, 0.4, 0.04, M(0x1a1a1a, 0.5), 0, g + 0.95, -0.45)); // saddle
      root.add(rbox(1.1, 0.36, 1.62, 0.05, paint, 0, g + 0.62, 0.55)); // tub
      root.add(rbox(1.0, 0.12, 0.36, 0.04, vinyl, 0, g + 0.84, 0.03)); // benches face each other
      root.add(rbox(1.0, 0.42, 0.08, 0.03, vinyl, 0, g + 1.1, -0.18));
      root.add(rbox(1.0, 0.12, 0.38, 0.04, vinyl, 0, g + 0.84, 1.12));
      root.add(rbox(1.0, 0.46, 0.08, 0.03, vinyl, 0, g + 1.12, 1.34));
      for (const [x, z] of [[-0.5, -1.1], [0.5, -1.1], [-0.52, 1.36], [0.52, 1.36]]) root.add(box(0.04, 1.07, 0.04, DARK(), x, g + 1.53, z));
      root.add(rbox(1.16, 0.06, 2.62, 0.02, M(0xeceae4, 0.55), 0, g + 2.08, 0.14)); // canopy
      root.add(box(0.12, 0.08, 0.03, m.brakelights!, -0.42, g + 0.72, 1.4));
      root.add(box(0.12, 0.08, 0.03, m.brakelights!, 0.42, g + 0.72, 1.4));
      root.add(box(0.32, 0.13, 0.02, plate, 0, g + 0.6, 1.41).rotateY(Math.PI));
      m.driverSeat = new THREE.Vector3(0, g + 0.37, -0.45);
      m.driverPose = "ride";
      m.exitSide = new THREE.Vector3(-1.05, 0, -0.45);
      break;
    }
    case "sedan":
    default: {
      const paint = M(BODY_COLORS[(r() * BODY_COLORS.length) | 0], 0.25, 0.6);
      root.add(rbox(1.78, 0.62, 4.35, 0.2, paint, 0, bottom + 0.55, 0));
      root.add(rbox(1.55, 0.55, 2.2, 0.22, paint, 0, bottom + 1.08, 0.2));
      for (const s of [-1, 1]) root.add(plane(1.9, 0.38, GLASS(), s * 0.776, bottom + 1.12, 0.2, s * Math.PI / 2));
      root.add(plane(1.35, 0.5, GLASS(), 0, bottom + 1.08, -0.92, Math.PI).rotateX(-0.6));
      root.add(plane(1.35, 0.45, GLASS(), 0, bottom + 1.08, 1.32).rotateX(0.6));
      root.add(box(0.35, 0.1, 0.03, m.headlights!, -0.6, bottom + 0.7, -2.18));
      root.add(box(0.35, 0.1, 0.03, m.headlights!, 0.6, bottom + 0.7, -2.18));
      root.add(box(0.35, 0.1, 0.03, m.brakelights!, -0.6, bottom + 0.72, 2.18));
      root.add(box(0.35, 0.1, 0.03, m.brakelights!, 0.6, bottom + 0.72, 2.18));
      root.add(box(0.5, 0.14, 0.02, plate, 0, bottom + 0.48, 2.19).rotateY(Math.PI));
      root.add(box(1.6, 0.15, 0.06, CHROME(), 0, bottom + 0.35, -2.17));
      m.driverSeat = new THREE.Vector3(0.38, bottom + 0.42, 0.1);
      m.exitSide = new THREE.Vector3(1.5, 0, 0.1);
      break;
    }
  }

  // wheels positioned at rest suspension
  const wheelsDef = spec.bike && spec.wheels ? [spec.wheels[0], spec.wheels[2]].map((w) => ({ ...w, x: 0 })) : spec.wheels ?? [
    { x: -(hx - 0.1), z: -(hz - 0.5) }, { x: hx - 0.1, z: -(hz - 0.5) },
    { x: -(hx - 0.1), z: hz - 0.5 }, { x: hx - 0.1, z: hz - 0.5 },
  ];
  const wy = -hy + 0.1 - spec.suspensionRest;
  for (const w of wheelsDef) {
    const wh = tpl ? instantiateWheel(tpl) : wheel(spec.wheelRadius, isPedal(kind) ? 0.05 : kind === "cng" || kind === "easy_bike" ? 0.16 : kind === "motorbike" ? 0.11 : 0.24, isPedal(kind));
    wh.position.set(w.x, wy, w.z);
    root.add(wh);
    m.wheels!.push(wh);
  }
  return m as VehicleModel;
}

const CHAR = new THREE.Color(0x1a1a1a);

/** A vehicle in the world: either physics-driven (player / parked) or kinematic (traffic). */
const LEAN = new THREE.Euler();
const LEAN_Q = new THREE.Quaternion();

export class VehicleEntity {
  readonly model: VehicleModel;
  physics: Vehicle | null = null;
  driver: Character | null = null;
  passengers: Character[] = [];
  health = 1000;
  nitro = 100;
  sirenOn = false;
  isPolice: boolean;
  wanted = false; // stolen and seen
  /** Slip angle in radians (+ = sliding right). */
  slipAngle = 0;
  /** 0..1 handbrake-drift engagement (tyre smoke / skid intensity). */
  drift = 0;
  /** True once health is low enough that the engine should smoke. */
  smoking = false;
  private sirenT = 0;
  private static readonly leanQ = new THREE.Quaternion();
  private static readonly zAxis = new THREE.Vector3(0, 0, 1);
  private static readonly tmp = new THREE.Vector3();
  private static readonly tmp2 = new THREE.Vector3();
  private leanRoll = 0;
  private leanPitch = 0;
  private prevFwd = 0;
  /** Lateral slip speed in m/s (sideways sliding), refreshed every sync. */
  slip = 0;
  private dmgShown = 0;
  private dmgTints: { mat: THREE.MeshStandardMaterial; base: THREE.Color }[] | null = null;
  private hood: THREE.Group | null = null;

  constructor(readonly spec: VehicleSpec, scene: THREE.Scene, seed?: number) {
    this.model = buildModel(spec.kind, seed);
    this.isPolice = spec.kind === "police";
    scene.add(this.model.root);
  }

  get kind(): VehicleKind {
    return this.spec.kind;
  }

  get position(): THREE.Vector3 {
    return this.model.root.position;
  }

  /** Yaw angle (0 = facing -z). */
  get yaw(): number {
    const q = this.model.root.quaternion;
    return Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x));
  }

  forward(out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(0, 0, -1).applyQuaternion(this.model.root.quaternion);
  }

  /** Switch to full physics at the current pose. */
  enablePhysics(phys: PhysicsWorld): Vehicle {
    if (this.physics) return this.physics;
    const p = this.model.root.position;
    this.physics = new Vehicle(phys, this.spec, { x: p.x, y: p.y + 0.3, z: p.z, yaw: this.yaw });
    this.dmgShown = -1; // re-apply damage / lost wheel to the fresh body on the next sync
    return this.physics;
  }

  setDriver(role: NpcRole | null, character?: Character): void {
    if (this.driver) this.model.root.remove(this.driver.root);
    this.driver = character ?? (role ? new Character(randomLook(role)) : null);
    if (this.driver) {
      this.driver.pose = this.model.driverPose;
      this.driver.passenger = false;
      this.driver.root.position.copy(this.model.driverSeat);
      this.driver.root.rotation.set(0, 0, 0);
      this.model.root.add(this.driver.root);
    }
  }

  /** Copy physics pose to the model and animate wheels / lights. */
  sync(dt: number, braking: boolean, night: number): void {
    const { model } = this;
    if (this.physics) {
      const t = this.physics.body.translation();
      const r = this.physics.body.rotation();
      model.root.position.set(t.x, t.y, t.z);
      model.root.quaternion.set(r.x, r.y, r.z, r.w);
      this.applyLean(dt);
      const wy = -this.spec.halfExtents[1] + 0.1;
      this.slipAngle = this.physics.slipAngle;
      this.drift = this.physics.drift;
      this.updateDamage();
      model.wheels.forEach((w, i) => {
        const s = this.physics!.wheelState(model.wheelOf?.[i] ?? i);
        w.position.y = wy - s.suspensionLength;
        w.rotation.y = s.steering;
        const spin = w.getObjectByName("spin");
        if (spin) spin.rotation.x = s.rotation;
      });
    }
    model.headlights.emissiveIntensity = 0.3 + night * 3;
    model.brakelights.emissiveIntensity = braking ? 3 : 0.3 + night * 0.8;
    if (model.siren) {
      this.sirenT += dt;
      const on = this.sirenOn;
      const a = on && Math.floor(this.sirenT * 6) % 2 === 0;
      model.siren[0].emissiveIntensity = on ? (a ? 6 : 0.2) : 0.2;
      model.siren[1].emissiveIntensity = on ? (a ? 0.2 : 6) : 0.2;
    }
    if (this.driver && this.driver.root.visible) {
      this.driver.speed = this.physics ? this.physics.speedKmh / 3.6 : 3;
      this.driver.update(dt);
    }
  }

  /** Arcade weight transfer on top of the physics pose: roll out of corners, dive under braking, squat on launch. */
  private applyLean(dt: number): void {
    const phys = this.physics!;
    const av = phys.body.angvel();
    const lv = phys.body.linvel();
    const q = this.model.root.quaternion;
    // local lateral velocity (slip) and forward speed
    const rx = 1 - 2 * (q.y * q.y + q.z * q.z), rz = 2 * (q.x * q.z - q.y * q.w);
    this.slip = lv.x * rx + lv.z * rz;
    const fwd = phys.forwardSpeed; // negative = forward
    const accel = dt > 1e-4 ? (fwd - this.prevFwd) / dt : 0;
    this.prevFwd = fwd;
    const speed = Math.abs(fwd);
    const k = Math.min(1, dt * 6);
    if (this.spec.bike) {
      // physics keeps the chassis upright; only the drawn bike (and its rider) leans, pivoting where the tyres
      // touch the road so the wheels stay put
      this.leanRoll += (bikeLean(speed, av.y) - this.leanRoll) * k;
      const lean = VehicleEntity.leanQ.setFromAxisAngle(VehicleEntity.zAxis, this.leanRoll);
      const ground = -this.spec.halfExtents[1] + 0.1 - this.spec.suspensionRest - this.spec.wheelRadius;
      const shift = VehicleEntity.tmp.set(0, ground, 0).sub(VehicleEntity.tmp2.set(0, ground, 0).applyQuaternion(lean));
      this.model.root.position.add(shift.applyQuaternion(q));
      q.multiply(lean);
      return;
    }
    const size = this.spec.kind === "bus" || this.spec.kind === "truck" ? 1.35 : isPedal(this.spec.kind) ? 1.6 : 1;
    const rollT = -THREE.MathUtils.clamp(av.y * speed * 0.0042, -0.05, 0.05) * size;
    const pitchT = -THREE.MathUtils.clamp(accel * 0.0032, -0.035, 0.03) * size;
    this.leanRoll += (rollT - this.leanRoll) * k;
    this.leanPitch += (pitchT - this.leanPitch) * k;
    LEAN.set(this.leanPitch, 0, this.leanRoll);
    q.multiply(LEAN_Q.setFromEuler(LEAN));
  }

  /** Visible wreckage tied to health: charring, popped hood, smoke flag, a wheel torn off near death. */
  private updateDamage(): void {
    const dmg = Math.min(1, Math.max(0, 1 - this.health / 1000));
    if (Math.abs(dmg - this.dmgShown) < 0.02 && !(dmg === 0 && this.dmgShown !== 0)) return;
    this.dmgShown = dmg;
    this.smoking = dmg > 0.65;
    if (this.physics) this.physics.damage = dmg;
    // charring: clone paint materials once (the originals are shared across the fleet)
    if (dmg > 0.05 && !this.dmgTints) {
      this.dmgTints = [];
      const clones = new Map<THREE.Material, THREE.MeshStandardMaterial>();
      this.model.root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh || mesh.userData.noDamage) return;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (Array.isArray(mat) || !mat.color || mat === this.model.headlights || mat === this.model.brakelights || mat.emissiveIntensity > 0.5) return;
        if (mat.metalness > 0.5 && mat.roughness < 0.2) return; // glass / chrome stays clean
        let own = clones.get(mat);
        if (!own) {
          own = mat.clone();
          clones.set(mat, own);
          this.dmgTints!.push({ mat: own, base: own.color.clone() });
        }
        mesh.material = own; // every mesh sharing the original shares the clone
      });
    }
    if (this.dmgTints) for (const t of this.dmgTints) t.mat.color.copy(t.base).lerp(CHAR, 0.7 * dmg);
    const kind = this.spec.kind;
    if (dmg > 0.45 && (kind === "sedan" || kind === "police" || kind === "microbus")) {
      if (!this.hood) {
        const [hx, hy, hz] = this.spec.halfExtents;
        const g = new THREE.Group();
        g.position.set(0, hy * (kind === "microbus" ? 0.55 : 0.78), -hz * 0.28);
        const len = hz * 0.62;
        const plate = new THREE.Mesh(new THREE.BoxGeometry(hx * 1.7, 0.05, len), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.7, metalness: 0.4 }));
        plate.position.z = -len / 2;
        plate.userData.noDamage = true;
        plate.castShadow = true;
        g.add(plate);
        this.model.root.add(g);
        this.hood = g;
      }
      this.hood.visible = true;
      this.hood.rotation.x = ((dmg - 0.45) / 0.55) * 0.85;
    } else if (this.hood) this.hood.visible = false;
    // a front wheel flies off at death's door
    const first = this.model.wheels[0];
    const gone = dmg > 0.92 && this.model.wheels.length >= 4;
    if (first) first.visible = !gone;
    if (this.physics) {
      if (gone) this.physics.loseWheel(0);
      else if (this.physics.isWheelLost(0)) this.physics.restoreWheel(0);
    }
  }

  /** Spin wheels for kinematic traffic. */
  spinWheels(dist: number): void {
    for (const w of this.model.wheels) {
      const spin = w.getObjectByName("spin");
      if (spin) spin.rotation.x -= dist / this.spec.wheelRadius;
    }
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.model.root);
    if (this.dmgTints) for (const t of this.dmgTints) t.mat.dispose();
    this.dmgTints = null;
    if (this.hood) {
      const plate = this.hood.children[0] as THREE.Mesh;
      plate.geometry.dispose();
      (plate.material as THREE.Material).dispose();
      this.hood = null;
    }
    this.physics?.dispose();
    this.physics = null;
  }
}
