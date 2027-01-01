import * as THREE from "three";
import type { VehicleEntity } from "./vehicles";

/** Things missions hand around. All built here from simple shapes; no brands, no lettering. */
export type PropKind = "bangles" | "sweets" | "radio" | "cashbag";

const mat = (color: number, roughness = 0.85, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

function add(g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

/** Builds a prop standing on y = 0. */
export function buildProp(kind: PropKind): THREE.Group {
  const g = new THREE.Group();
  switch (kind) {
    case "bangles": {
      // a cardboard carton tied with jute, with stacks of glass bangles showing at the open top
      const card = mat(0xb08652);
      add(g, box(0.5, 0.34, 0.38), card, 0, 0.17, 0);
      for (const s of [-1, 1]) {
        const flap = add(g, box(0.5, 0.012, 0.15), mat(0xa0784a), 0, 0.37, s * 0.25);
        flap.rotation.x = s * -0.55;
      }
      const jute = mat(0xd9c08a, 1);
      add(g, box(0.515, 0.35, 0.025), jute, 0, 0.17, 0);
      const colours = [0xd81b60, 0x1e88e5, 0x43a047, 0xfdd835, 0x8e24aa];
      const ring = new THREE.TorusGeometry(0.055, 0.008, 6, 20);
      colours.forEach((c, i) => {
        const glass = mat(c, 0.12, 0.25, { emissive: c, emissiveIntensity: 0.15 });
        for (let k = 0; k < 3; k++) {
          const r = add(g, ring, glass, -0.17 + i * 0.085, 0.36 + k * 0.018, (i % 2 ? 1 : -1) * 0.06);
          r.rotation.x = Math.PI / 2;
        }
      });
      break;
    }
    case "sweets": {
      // three mishti boxes in a stack, tied with red ribbon
      const paper = [0xfff3e0, 0xffe0b2, 0xfff3e0];
      const ribbon = mat(0xc62828, 0.45);
      paper.forEach((c, i) => {
        add(g, box(0.42, 0.1, 0.32), mat(c, 0.7), 0, 0.055 + i * 0.112, 0);
        add(g, box(0.428, 0.022, 0.328), mat(0xd84315, 0.6), 0, 0.1 + i * 0.112, 0);
      });
      add(g, box(0.035, 0.345, 0.335), ribbon, 0, 0.172, 0);
      add(g, box(0.435, 0.345, 0.035), ribbon, 0, 0.172, 0);
      for (const s of [-1, 1]) {
        const bow = add(g, new THREE.TorusGeometry(0.045, 0.014, 6, 14), ribbon, s * 0.05, 0.375, 0);
        bow.rotation.set(Math.PI / 2, 0, 0);
        bow.scale.set(1.3, 0.8, 1);
      }
      break;
    }
    case "radio": {
      // an old valve radio: wooden case, cloth grille, lit dial, two knobs and a handle
      add(g, box(0.52, 0.32, 0.2), mat(0x6d3f22, 0.4), 0, 0.18, 0);
      add(g, box(0.28, 0.22, 0.012), mat(0xc9a76a, 1), -0.1, 0.19, -0.104);
      add(g, box(0.14, 0.09, 0.012), mat(0xffe9b0, 0.3, 0, { emissive: 0xffb74d, emissiveIntensity: 0.9 }), 0.15, 0.25, -0.104);
      const knob = new THREE.CylinderGeometry(0.025, 0.025, 0.03, 16);
      for (const x of [0.11, 0.19]) add(g, knob, mat(0xe8dcc0, 0.4), x, 0.12, -0.115).rotation.x = Math.PI / 2;
      for (const x of [-0.2, 0.2]) add(g, box(0.05, 0.02, 0.16), mat(0x2b1a10), x, 0.01, 0);
      const handle = add(g, new THREE.TorusGeometry(0.1, 0.012, 6, 18, Math.PI), mat(0xcfb36a, 0.3, 0.8), 0, 0.34, 0);
      handle.scale.y = 0.6;
      break;
    }
    case "cashbag": {
      // a jute sack with bundles of notes poking out of the neck
      const sack = mat(0xb59a63, 1);
      const body = add(g, new THREE.SphereGeometry(0.24, 18, 14), sack, 0, 0.2, 0);
      body.scale.set(1, 0.85, 0.8);
      add(g, new THREE.CylinderGeometry(0.13, 0.15, 0.1, 16), sack, 0, 0.4, 0);
      add(g, new THREE.TorusGeometry(0.135, 0.016, 6, 20), mat(0x7a5a2c, 1), 0, 0.37, 0).rotation.x = Math.PI / 2;
      const notes = mat(0x6fbf73, 0.6, 0, { emissive: 0x1f6b2a, emissiveIntensity: 0.4 });
      const band = mat(0xf5f0dc, 0.7);
      [[-0.05, 0.3], [0.05, -0.25], [0, 0.05]].forEach(([x, tilt], i) => {
        const note = add(g, box(0.14, 0.14, 0.03), notes, x, 0.47, -0.04 + i * 0.04);
        note.rotation.z = tilt;
        const strip = add(g, box(0.145, 0.025, 0.034), band, x, 0.47, -0.04 + i * 0.04);
        strip.rotation.z = tilt;
      });
      break;
    }
  }
  return g;
}

/** Height of the first surface below a local point (a roof, a seat), so loads rest on the model itself. */
function surfaceBelow(v: VehicleEntity, x: number, y: number, z: number, fallback: number): number {
  const root = v.model.root;
  root.updateMatrixWorld(true);
  const from = root.localToWorld(new THREE.Vector3(x, y, z));
  const down = new THREE.Vector3(0, -1, 0).transformDirection(root.matrixWorld);
  const hit = new THREE.Raycaster(from, down, 0, 8).intersectObject(root, true).find((h) => (h.object as THREE.Mesh).isMesh);
  return hit ? root.worldToLocal(hit.point.clone()).y : fallback;
}

/** Where a load sits on anything without a roof to rope it to: how far back, and its usual height off the floor. */
const BENCHES: Partial<Record<string, [z: number, y: number]>> = {
  rickshaw: [0.635, 0.64], cng: [0.83, 0.44], easy_bike: [1.12, 0.4], rickshaw_van: [0.22, 0.45], motorbike: [0.55, 0.45],
};

/** Puts a prop where it would ride: on the passenger bench of a rickshaw or CNG, roped to the roof of anything else. */
export function loadProp(g: THREE.Object3D, v: VehicleEntity): void {
  if (g.parent === v.model.root) return;
  g.removeFromParent();
  const bottom = -v.spec.halfExtents[1];
  g.rotation.set(0, 0, 0);
  // the middle of the bench, found from below the hood or canopy; a roof is found from above everything
  const bench = BENCHES[v.spec.kind];
  if (bench) g.position.set(0, surfaceBelow(v, 0, bottom + 1.1, bench[0], bottom + bench[1]), bench[0]);
  else g.position.set(0, surfaceBelow(v, 0, 6, 0.2, v.spec.halfExtents[1] + 0.8), 0.2);
  v.model.root.add(g);
}

export function disposeProp(g: THREE.Object3D): void {
  g.removeFromParent();
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    (m.material as THREE.Material).dispose();
  });
}
