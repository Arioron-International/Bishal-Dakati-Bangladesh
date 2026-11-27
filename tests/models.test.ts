import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { instantiateBody, instantiateWheel, MODEL_KINDS, type VehicleTemplate } from "../src/world/models";

const GLBS = import.meta.glob<string>("../public/models/*.glb", { query: "?inline", import: "default", eager: true });

/** Read the JSON chunk of a .glb file (imported as a base64 data URI). */
function glbJson(kind: string): { nodes: { name?: string; extras?: Record<string, unknown> }[] } {
  const uri = GLBS[`../public/models/${kind}.glb`];
  expect(uri, `public/models/${kind}.glb missing: run npm run models`).toBeDefined();
  const bytes = Uint8Array.from(atob(uri.slice(uri.indexOf(",") + 1)), (c) => c.charCodeAt(0));
  const view = new DataView(bytes.buffer);
  expect(view.getUint32(0, true)).toBe(0x46546c67); // "glTF"
  const len = view.getUint32(12, true);
  return JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + len)));
}

describe("Blender vehicle models", () => {
  for (const kind of MODEL_KINDS) {
    it(`${kind}.glb has body + wheel and a seat anchor`, () => {
      const j = glbJson(kind);
      const body = j.nodes.find((n) => n.name === "body");
      expect(body).toBeDefined();
      expect(j.nodes.some((n) => n.name === "wheel")).toBe(true);
      expect(body!.extras?.seat).toHaveLength(3);
      expect(["sit", "pedal"]).toContain(body!.extras?.pose);
    });
  }

  it("swaps named slot materials and recolours vinyl per vehicle", () => {
    const named = (name: string, color = 0xffffff) => Object.assign(new THREE.MeshStandardMaterial({ color }), { name });
    const body = new THREE.Group();
    for (const n of ["headlight", "plate", "hood_vinyl", "chrome"]) body.add(new THREE.Mesh(new THREE.BoxGeometry(), named(n)));
    const t: VehicleTemplate = { body, wheel: new THREE.Mesh(new THREE.BoxGeometry()), seat: null, exit: null, pose: null };
    const head = named("mine");
    const plate = named("myplate");
    const inst = instantiateBody(t, { headlight: head, brakelight: named("b"), plate, recolour: { hood_vinyl: 0xff0000 } });
    const mats = inst.children.map((c) => (c as THREE.Mesh).material as THREE.MeshStandardMaterial);
    expect(mats[0]).toBe(head);
    expect(mats[1]).toBe(plate);
    expect(mats[2].color.getHex()).toBe(0xff0000);
    expect(mats[2]).not.toBe((body.children[2] as THREE.Mesh).material); // template untouched
    expect(mats[3]).toBe((body.children[3] as THREE.Mesh).material); // shared when not swapped
    // geometry is shared with the template, not copied
    expect((inst.children[0] as THREE.Mesh).geometry).toBe((body.children[0] as THREE.Mesh).geometry);
    expect(instantiateWheel(t).getObjectByName("spin")).toBeDefined();
  });
});
