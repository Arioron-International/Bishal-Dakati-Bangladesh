import { describe, expect, it } from "vitest";
import { Character, stride, type Look, type Pose } from "../src/entities/character";

// No GLB templates are loaded under test, so Character takes its procedural path; the animation logic is shared.
const look: Look = { skin: 0x8a5838, hair: 0x111111, top: 0x446688, bottom: "pants", bottomColor: 0x222222 };

interface Inner {
  hips: { position: { y: number }; rotation: { y: number } };
  legL: { rotation: { x: number } };
  armR: { rotation: { x: number } };
  head: { rotation: { x: number; y: number } };
  body: { rotation: { x: number; z: number }; position: { y: number } };
  fall: number;
  fallVel: number;
  phase: number;
  probe: { rendered: boolean; seenAt: number; distSq: number };
}
const inner = (c: Character): Inner => c as unknown as Inner;
const run = (c: Character, seconds: number, dt = 1 / 60): void => {
  for (let t = 0; t < seconds; t += dt) c.update(dt);
};

describe("stride sync", () => {
  it("moves a planted foot backward exactly as fast as the body moves forward", () => {
    for (const speed of [0.8, 1.5, 3.1, 4.5, 6.6]) {
      for (const height of [0.95, 1, 1.05]) {
        const { amp, omega } = stride(speed, height);
        // the leg swings amp * sin(phase) about the hip, so its peak angular rate is amp * omega
        const footSpeed = amp * omega * 0.78 * height;
        expect(footSpeed / speed).toBeGreaterThan(0.9);
        expect(footSpeed / speed).toBeLessThan(1.1);
      }
    }
  });

  it("stands still without stepping", () => {
    expect(stride(0)).toEqual({ amp: 0, omega: 0 });
  });
});

describe("character animation", () => {
  it("crossfades between poses instead of snapping", () => {
    const c = new Character(look);
    c.pose = "walk";
    run(c, 0.5);
    const standing = inner(c).hips.position.y;
    c.pose = "sit";
    c.update(1 / 60);
    const first = inner(c).hips.position.y;
    expect(first).toBeLessThan(standing);
    expect(first).toBeGreaterThan(0.55 + 0.1); // one frame in, still mostly standing
    run(c, 1.5);
    expect(inner(c).hips.position.y).toBeCloseTo(0.55, 1);
    c.pose = "walk";
    run(c, 1.5);
    expect(inner(c).hips.position.y).toBeCloseTo(0.95, 1);
  });

  it("starts in the pose it is given", () => {
    const c = new Character(look);
    c.pose = "sit";
    c.update(1 / 60);
    expect(inner(c).hips.position.y).toBeCloseTo(0.55, 2);
  });

  it("puts legs and hands in front of the body when seated, pedalling or riding", () => {
    for (const pose of ["sit", "pedal", "ride"] as const) {
      const c = new Character(look);
      c.pose = pose;
      c.update(1 / 60);
      // it faces -z, and a hanging limb turned by x points to -sin(x) along z
      expect(-Math.sin(inner(c).legL.rotation.x), `${pose} leg`).toBeLessThan(-0.3);
      expect(-Math.sin(inner(c).armR.rotation.x), `${pose} arm`).toBeLessThan(-0.5);
    }
  });

  it("keeps a passenger's hands in the lap while a driver reaches for the wheel", () => {
    const arm = (passenger: boolean) => {
      const c = new Character(look);
      c.pose = "sit";
      c.passenger = passenger;
      c.update(1 / 60);
      return Math.sin(inner(c).armR.rotation.x);
    };
    expect(arm(true)).toBeLessThan(0.4);
    expect(arm(false)).toBeGreaterThan(0.8);
  });

  it("topples with a bounce when knocked and gets back up", () => {
    const c = new Character(look);
    run(c, 0.2);
    c.pose = "knocked";
    let peak = 0, bounced = false, reached = false;
    for (let i = 0; i < 120; i++) {
      c.update(1 / 60);
      const { fall, fallVel } = inner(c);
      peak = Math.max(peak, fall);
      if (fall >= 0.999) reached = true;
      if (reached && fallVel < -0.05) bounced = true;
    }
    expect(peak).toBeLessThanOrEqual(1);
    expect(reached).toBe(true);
    expect(bounced).toBe(true);
    expect(inner(c).fall).toBeCloseTo(1, 2);
    expect(inner(c).body.rotation.x).toBeCloseTo(-Math.PI / 2, 1);
    c.pose = "walk";
    run(c, 2);
    expect(inner(c).fall).toBeCloseTo(0, 2);
    expect(Math.abs(inner(c).body.rotation.x)).toBeLessThan(0.1);
  });

  it("punches with the right arm and recovers", () => {
    const c = new Character(look);
    run(c, 0.3);
    const rest = inner(c).armR.rotation.x;
    c.punch();
    let reach = 0; // how far in front (-z) a straight arm's hand gets: a hanging limb turned by x points to -sin(x)
    for (let i = 0; i < 12; i++) {
      c.update(1 / 60);
      reach = Math.min(reach, -Math.sin(inner(c).armR.rotation.x));
    }
    expect(reach).toBeLessThan(-0.9); // swung well forward
    run(c, 0.8);
    expect(Math.abs(inner(c).armR.rotation.x - rest)).toBeLessThan(0.3);
    expect(inner(c).hips.rotation.y).toBeCloseTo(0, 1);
  });

  it("flinches from a hit and settles", () => {
    const c = new Character(look);
    run(c, 0.3);
    const rest = inner(c).body.rotation.x;
    c.hit();
    let peak = 0;
    for (let i = 0; i < 6; i++) {
      c.update(1 / 60);
      peak = Math.max(peak, Math.abs(inner(c).body.rotation.x - rest));
    }
    expect(peak).toBeGreaterThan(0.05);
    run(c, 1.5);
    expect(Math.abs(inner(c).body.rotation.x - rest)).toBeLessThan(0.02);
  });

  it("turns the head toward a look target, within the neck's range", () => {
    const c = new Character(look);
    c.root.position.set(0, 0, 0); // faces -z; a point to -x is on its left
    c.setLookTarget(-5, 1.6, -5);
    run(c, 1);
    expect(inner(c).head.rotation.y).toBeGreaterThan(0.5);
    c.setLookTarget(-50, 1.6, 0.01); // directly beside it: clamped
    run(c, 1);
    expect(inner(c).head.rotation.y).toBeLessThanOrEqual(1.11);
    c.setLookTarget(0, 1.6, 20); // directly behind: gives up rather than twisting its neck round
    run(c, 1.5);
    expect(Math.abs(inner(c).head.rotation.y)).toBeLessThan(0.5);
  });

  it("leans into acceleration and back out when braking", () => {
    const c = new Character(look);
    const lean = (): number => -inner(c).body.rotation.x;
    c.speed = 0;
    run(c, 0.5);
    const idle = lean();
    c.speed = 3.1;
    run(c, 0.15);
    expect(lean()).toBeGreaterThan(idle + 0.02);
    run(c, 1);
    const cruising = lean();
    c.speed = 0;
    run(c, 0.1);
    expect(lean()).toBeLessThan(cruising);
  });

  it("skips joint work for a character no renderer has drawn lately, but keeps its clock", () => {
    const c = new Character(look);
    c.speed = 3;
    run(c, 0.5);
    const hips = inner(c).hips.position.y;
    const phase = inner(c).phase;
    inner(c).probe.rendered = true;
    inner(c).probe.seenAt = performance.now() - 10_000;
    run(c, 0.5);
    expect(inner(c).hips.position.y).toBe(hips); // untouched
    expect(inner(c).phase).toBeGreaterThan(phase + 1); // still advanced, so it resumes in step
    // drawn again: animates
    inner(c).probe.seenAt = performance.now();
    inner(c).probe.distSq = 10 * 10;
    c.update(1 / 60);
    expect(inner(c).hips.position.y).not.toBe(hips);
  });

  it("updates far characters at a lower rate", () => {
    const near = new Character(look), far = new Character(look);
    for (const c of [near, far]) c.speed = 3;
    for (const [c, d] of [[near, 8], [far, 70]] as const) {
      inner(c).probe.rendered = true;
      inner(c).probe.distSq = d * d;
    }
    let nearChanges = 0, farChanges = 0, lastN = NaN, lastF = NaN;
    for (let i = 0; i < 60; i++) {
      inner(near).probe.seenAt = inner(far).probe.seenAt = performance.now();
      near.update(1 / 60);
      far.update(1 / 60);
      if (inner(near).hips.position.y !== lastN) nearChanges++;
      if (inner(far).hips.position.y !== lastF) farChanges++;
      lastN = inner(near).hips.position.y;
      lastF = inner(far).hips.position.y;
    }
    expect(farChanges).toBeLessThan(nearChanges / 2);
  });

  it("stays finite through every pose, speed and spike in dt", () => {
    const poses: Pose[] = ["walk", "sit", "pedal", "wave", "knocked", "hands-up"];
    const c = new Character(look);
    let n = 0;
    for (let i = 0; i < 600; i++) {
      if (i % 20 === 0) c.pose = poses[n++ % poses.length];
      c.speed = (i % 90) / 12;
      c.root.rotation.y += Math.sin(i) * 0.3;
      if (i % 50 === 0) c.punch();
      if (i % 70 === 0) c.hit(0.7);
      c.update(i % 97 === 0 ? 0.5 : i % 13 === 0 ? 0 : 1 / 60);
      const v = [inner(c).hips.position.y, inner(c).body.rotation.x, inner(c).body.rotation.z, inner(c).head.rotation.y, inner(c).fall];
      for (const x of v) expect(Number.isFinite(x)).toBe(true);
    }
  });
});
