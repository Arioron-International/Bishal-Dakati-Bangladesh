import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { describe, expect, it } from "vitest";
import { buildProp, disposeProp, loadProp, type PropKind } from "../src/entities/props";
import { SPECS, type VehicleKind } from "../src/physics/vehicle";
import type { VehicleEntity } from "../src/entities/vehicles";

const GLBS = import.meta.glob<string>("../public/models/*.glb", { query: "?inline", import: "default", eager: true });
const PROPS: PropKind[] = ["bangles", "sweets", "radio", "cashbag"];

/** Width and depth of the part that touches down: open flaps and handles higher up don't need support. */
function footprint(kind: PropKind): { x: number; z: number } {
  const g = buildProp(kind);
  g.updateMatrixWorld(true);
  const box = new THREE.Box3(), p = new THREE.Vector3();
  g.traverse((o) => {
    const pos = (o as THREE.Mesh).geometry?.getAttribute("position");
    for (let i = 0; pos && i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      if (p.y < 0.06) box.expandByPoint(p);
    }
  });
  const s = box.getSize(new THREE.Vector3());
  return { x: s.x, z: s.z };
}

/** The real Blender body, as the game loads it. */
async function vehicle(kind: VehicleKind): Promise<{ v: VehicleEntity; body: THREE.Object3D }> {
  const uri = GLBS[`../public/models/${kind}.glb`];
  const bytes = Uint8Array.from(atob(uri.slice(uri.indexOf(",") + 1)), (c) => c.charCodeAt(0));
  const gltf = await new GLTFLoader().parseAsync(bytes.buffer, "");
  const body = gltf.scene.getObjectByName("body")!;
  body.removeFromParent();
  const root = new THREE.Group();
  // parked somewhere, on a slope, facing an odd way: the load still has to sit on the model
  root.position.set(120, 1.1, -340);
  root.rotation.set(0.06, 2.3, -0.04);
  root.add(body);
  return { v: { model: { root }, spec: SPECS[kind] } as unknown as VehicleEntity, body };
}

describe("props on the real vehicle models", () => {
  for (const kind of ["rickshaw", "cng", "sedan", "microbus"] as const) {
    it(`${kind}: every parcel rests on the bodywork, neither floating nor sunk in`, async () => {
      const { v, body } = await vehicle(kind);
      const root = v.model.root;
      const open = kind === "rickshaw" || kind === "cng";
      for (const p of PROPS) {
        const g = buildProp(p);
        loadProp(g, v);
        expect(g.parent).toBe(root);
        root.updateMatrixWorld(true);
        const size = footprint(p);
        // feel for the surface just under the middle and near the corners, from slightly above the parcel's base
        const gaps: number[] = [];
        for (const [sx, sz] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const top = new THREE.Vector3(g.position.x + (sx * size.x) / 2 * 0.95, g.position.y + 0.3, g.position.z + (sz * size.z) / 2 * 0.95);
          const down = new THREE.Vector3(0, -1, 0).transformDirection(root.matrixWorld);
          const hit = new THREE.Raycaster(root.localToWorld(top), down, 0, 1.2).intersectObject(body, true)[0];
          expect(hit, `${p}: something under corner ${sx},${sz}`).toBeDefined();
          gaps.push(g.position.y - root.worldToLocal(hit.point.clone()).y);
        }
        expect(Math.abs(gaps[0]), `${p}: touching in the middle`).toBeLessThan(0.02);
        for (const gap of gaps) {
          expect(gap, `${p}: sunk in`).toBeGreaterThan(-0.06);
          expect(gap, `${p}: overhanging`).toBeLessThan(0.12);
        }
        // under the hood or canopy, or up on the roof
        const height = g.position.y + SPECS[kind].halfExtents[1];
        if (open) expect(height).toBeLessThan(1);
        else expect(height).toBeGreaterThan(0.8);
        disposeProp(g);
        expect(g.parent).toBeNull();
      }
    });
  }
});
