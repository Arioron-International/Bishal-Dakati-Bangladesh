import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { BONE_COUNT, LodProbe, RigBody, buildRigTemplate, rigKindFor, skinWeightsFor } from "../src/entities/rig";

/** A crude humanoid in a unit-height box: torso, head, two legs, two arms. */
function dummyHuman(): THREE.Object3D {
  const g = new THREE.Group();
  const part = (w: number, h: number, d: number, x: number, y: number): void => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial());
    m.position.set(x, y, 0);
    g.add(m);
  };
  part(0.22, 0.32, 0.14, 0, 0.62); // torso
  part(0.14, 0.18, 0.14, 0, 0.9); // head
  part(0.1, 0.4, 0.1, -0.055, 0.2); // legs
  part(0.1, 0.4, 0.1, 0.055, 0.2);
  part(0.06, 0.34, 0.06, -0.2, 0.55); // arms
  part(0.06, 0.34, 0.06, 0.2, 0.55);
  const merged = new THREE.Group();
  const geos = g.children.map((c) => {
    const m = c as THREE.Mesh;
    const geo = m.geometry.clone();
    geo.translate(m.position.x, m.position.y, m.position.z);
    return geo;
  });
  const total = geos.reduce((n, geo) => n + geo.getAttribute("position").count, 0);
  const pos = new Float32Array(total * 3);
  const idx: number[] = [];
  let off = 0;
  for (const geo of geos) {
    pos.set(geo.getAttribute("position").array as Float32Array, off * 3);
    for (const i of geo.getIndex()!.array) idx.push(i + off);
    off += geo.getAttribute("position").count;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  merged.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial()));
  return merged;
}

describe("character rig", () => {
  it("picks a GLB for every look", () => {
    expect(rigKindFor({ bottom: "pants" })).toBe("civ_casual");
    expect(rigKindFor({ bottom: "pants", female: true })).toBe("civ_saree");
    expect(rigKindFor({ bottom: "pants", extras: ["policeCap"] })).toBe("police_npc");
    expect(rigKindFor({ bottom: "lungi" })).toBe("rickshawala");
    expect(rigKindFor({ bottom: "panjabi" })).toBe("civ_panjabi");
    expect(rigKindFor({ bottom: "burqa", female: true })).toBe("civ_saree");
  });

  it("skins a model with normalised weights and stands it on the ground at human height", () => {
    const tpl = buildRigTemplate("civ_casual", dummyHuman());
    const bb = tpl.geometry.boundingBox!;
    expect(bb.min.y).toBeCloseTo(0, 3);
    expect(bb.max.y).toBeCloseTo(1.8, 2);
    const w = tpl.geometry.getAttribute("skinWeight");
    const idx = tpl.geometry.getAttribute("skinIndex");
    for (let i = 0; i < w.count; i++) {
      expect(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i)).toBeCloseTo(1, 4);
      expect(idx.getX(i)).toBeLessThan(BONE_COUNT);
    }
    expect(tpl.inverses).toHaveLength(BONE_COUNT);
  });

  it("moves the legs with the procedural joint angles", () => {
    const tpl = buildRigTemplate("civ_casual", dummyHuman());
    const body = new RigBody(tpl, null);
    const pose = { legL: 0, legR: 0, armLx: 0, armRx: 0, armLz: 0, armRz: 0, hipsDy: 0, speed: 0, pose: "walk" };
    body.apply({ ...pose, legL: -0.6, legR: 0.6, speed: 2.4 }, 0.016);
    const left = body.bones.find((b) => b.name === "thighL")!;
    const right = body.bones.find((b) => b.name === "thighR")!;
    // a procedural negative angle is a backward swing; the rig faces -z, so it flips to a forward one
    expect(left.rotation.x).toBeGreaterThan(0.5);
    expect(right.rotation.x).toBeLessThan(-0.5);
    body.apply({ ...pose, pose: "sit", hipsDy: -0.4 }, 0.016);
    expect(body.bones[0].position.y).toBeLessThan(0.75);
  });

  it("blends skin weights across joints instead of snapping between bones", () => {
    const body = new RigBody(buildRigTemplate("civ_casual", dummyHuman()), null);
    const at = (name: string): number => body.bones.findIndex((b) => b.name === name);
    const w = new Float32Array(BONE_COUNT);
    const weights = (x: number, y: number): Float32Array => {
      skinWeightsFor(x, y, w);
      const sum = w.reduce((a, v) => a + v, 0);
      return w.map((v) => v / sum);
    };
    // mid-thigh is rigid to the thigh, mid-shin to the shin, and the knee shares itself between the two
    expect(weights(0.055, 0.3)[at("thighR")]).toBeGreaterThan(0.85);
    expect(weights(0.055, 0.1)[at("shinR")]).toBeGreaterThan(0.85);
    const knee = weights(0.055, 0.19);
    expect(knee[at("thighR")]).toBeGreaterThan(0.25);
    expect(knee[at("shinR")]).toBeGreaterThan(0.25);
    // a vertex on the left side never follows the right leg, so the legs cannot web together
    const left = weights(-0.05, 0.3);
    expect(left[at("thighL")]).toBeGreaterThan(left[at("thighR")] * 4);
    // elbows and the neck blend too
    const elbow = weights(0.17, 0.61);
    expect(elbow[at("armUR")]).toBeGreaterThan(0.25);
    expect(elbow[at("armLR")]).toBeGreaterThan(0.25);
    const neck = weights(0, 0.82);
    expect(neck[at("neck")]).toBeGreaterThan(0.3);
  });

  it("plants the feet: they counter-rotate the legs so a stance foot stays level", () => {
    const body = new RigBody(buildRigTemplate("civ_casual", dummyHuman()), null);
    const pose = { legL: 0, legR: 0, armLx: 0, armRx: 0, armLz: 0, armRz: 0, hipsDy: 0, speed: 3, pose: "walk" };
    body.apply({ ...pose, legL: 0.3, legR: -0.3 }, 0.016);
    const rot = (n: string): number => body.bones.find((b) => b.name === n)!.rotation.x;
    // leg L swings back (procedural +) so its foot is lifted: thigh + shin + foot nets close to a small toe-down
    const sumL = rot("thighL") + rot("shinL") + rot("footL");
    expect(Math.abs(sumL)).toBeLessThan(0.5);
    const sumR = rot("thighR") + rot("shinR") + rot("footR");
    expect(Math.abs(sumR)).toBeLessThan(0.5);
  });

  it("applies the new torso, head and punch controls without producing NaN", () => {
    const body = new RigBody(buildRigTemplate("civ_casual", dummyHuman()), null);
    body.apply({
      legL: 0.2, legR: -0.2, armLx: 0.3, armRx: -0.3, armLz: 0, armRz: 0, hipsDy: 0, speed: 4, pose: "walk",
      lean: 0.15, roll: 0.1, twist: 0.2, shift: 0.5, breath: 1, headYaw: 0.8, headPitch: 0.2, punch: 1, punchExt: 1, flinch: 0.5,
    }, 0.016);
    for (const b of body.bones) {
      expect(Number.isFinite(b.matrix.elements.reduce((a, v) => a + v, 0))).toBe(true);
    }
    const head = body.bones.find((b) => b.name === "head")!;
    expect(head.rotation.y).toBeGreaterThan(0.3); // looking left
  });

  it("only reports a mesh as unseen once a renderer has drawn it and then stopped", () => {
    const probe = new LodProbe();
    expect(probe.seen(1e9)).toBe(true); // never drawn: do not skip (first frame, headless)
    probe.rendered = true;
    probe.seenAt = 1000;
    expect(probe.seen(1100)).toBe(true);
    expect(probe.seen(1500)).toBe(false);
  });
});
