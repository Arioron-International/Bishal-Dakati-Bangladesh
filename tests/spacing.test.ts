import { describe, expect, it } from "vitest";
import { easeTo, easeYaw, gapAhead, mayNudgePast, squeezeFor, NUDGE_CLEARANCE, NUDGE_SPEED, NUDGE_TIME, STANDOFF, waitsForNudge, type Footprint } from "../src/ai/spacing";
import { SPECS, type VehicleKind } from "../src/physics/vehicle";

const at = (kind: VehicleKind, x: number, z: number, yaw = 0): Footprint => {
  const [hx, , hz] = SPECS[kind].halfExtents;
  return { x, z, yaw, hx, hz };
};
const LOOK = 15;

describe("gapAhead", () => {
  it("sees what is in front, not behind, beside or far off", () => {
    const me = at("sedan", 0, 0); // faces -z
    expect(gapAhead(me, at("sedan", 0, -12), LOOK)).toBeCloseTo(12 - 2.1 - 2.1 - 1.5);
    expect(gapAhead(me, at("sedan", 0, 12), LOOK)).toBeNull();
    expect(gapAhead(me, at("sedan", 4, -8), LOOK)).toBeNull();
    expect(gapAhead(me, at("sedan", 0, -40), LOOK)).toBeNull();
    expect(gapAhead(me, at("sedan", 0, -3), LOOK)).toBe(0);
  });

  it("lets traffic pass in opposite lanes, buses included", () => {
    // where traffic.ts puts vehicles on two-way streets: half the width in from the centre line
    for (const width of [6.6, 9]) for (const [a, b] of [["sedan", "sedan"], ["bus", "bus"], ["cng", "bus"], ["bus", "cng"]] as const) {
      const lane = (k: VehicleKind) => Math.max(0.3, Math.min(width / 2 - SPECS[k].halfExtents[0] - 0.4, width / 4 + 0.3));
      const me = at(a, -lane(a), 0), oncoming = at(b, lane(b), -9, Math.PI);
      expect(gapAhead(me, oncoming, LOOK), `${a} meeting a ${b} on a ${width} m street`).toBeNull();
      expect(gapAhead({ ...oncoming }, me, LOOK), `${b} meeting a ${a} on a ${width} m street`).toBeNull();
    }
  });

  it("still stops for a head-on vehicle in its own lane, one broken down across the road, and people", () => {
    const me = at("sedan", 0, 0);
    expect(gapAhead(me, at("sedan", 0.5, -8, Math.PI), LOOK)).not.toBeNull();
    expect(gapAhead(me, at("bus", 4, -9, Math.PI / 2), LOOK)).not.toBeNull(); // 5 m half-length, across the lane
    expect(gapAhead(me, at("bus", 4, -9), LOOK)).toBeNull(); // the same bus, parked alongside
    expect(gapAhead(me, { x: 1, z: -6, r: 0.6 }, LOOK)).not.toBeNull();
  });

  it("does not depend on which way round the map they are", () => {
    for (const yaw of [0.4, 1.9, -2.6]) {
      const turn = (x: number, z: number) => ({ x: Math.cos(yaw) * x + Math.sin(yaw) * z, z: -Math.sin(yaw) * x + Math.cos(yaw) * z });
      const me = { ...at("cng", 0, 0, yaw) };
      const ahead = { ...at("bus", 0, 0, yaw + 0.3), ...turn(0.4, -14) };
      expect(gapAhead(me, ahead, LOOK)).toBeCloseTo(gapAhead(at("cng", 0, 0), at("bus", 0.4, -14, 0.3), LOOK)!);
    }
  });
});

describe("easing into a lane", () => {
  const dt = 1 / 60;

  it("never moves a vehicle much faster than it is driving, however far its lane has jumped", () => {
    for (const speed of [0, 3.8, 12]) {
      let p = { x: 0, z: 0 };
      for (let i = 0; i < 30; i++) {
        const q = easeTo(p, { x: 4, z: -20 }, speed, dt);
        expect(Math.hypot(q.x - p.x, q.z - p.z) / dt).toBeLessThanOrEqual(speed + 3 + 1e-6);
        p = q;
      }
    }
    expect(Math.hypot(easeTo({ x: 0, z: 0 }, { x: 4, z: 0 }, 0, dt).x) / dt).toBeLessThan(0.6); // parked ones barely slide
  });

  it("keeps up with its place, and gets back to it after a jump", () => {
    const speed = 6;
    let p = { x: 3, z: 0 };
    for (let i = 1; i <= 150; i++) p = easeTo(p, { x: 0, z: -speed * dt * i }, speed, dt);
    expect(p.x).toBeCloseTo(0);
    expect(p.z).toBeCloseTo(-speed * dt * 150);
  });

  it("limits how fast bumpers swing, and still gets round a corner in good time", () => {
    for (const kind of ["bus", "sedan", "rickshaw"] as const) {
      const hz = SPECS[kind].halfExtents[2];
      let yaw = 0, t = 0;
      while (Math.abs(yaw - Math.PI / 2) > 0.1 && t < 10) {
        const next = easeYaw(yaw, Math.PI / 2, hz, dt);
        expect((Math.abs(next - yaw) / dt) * hz, kind).toBeLessThanOrEqual(6 + 1e-6);
        yaw = next;
        t += dt;
      }
      expect(t, `${kind}: seconds for a right-angle turn`).toBeLessThan(2.5);
    }
  });

  it("turns the short way round", () => {
    expect(easeYaw(3.1, -3.1, 2, dt)).toBeGreaterThan(3.1);
  });
});

describe("standoffs", () => {
  it("are only cleared past stopped traffic that is crossing or oncoming, never through a queue", () => {
    const me = { yaw: 0 };
    expect(mayNudgePast(me, { yaw: Math.PI / 2, speed: 0 })).toBe(true);
    expect(mayNudgePast(me, { yaw: Math.PI, speed: 0 })).toBe(true);
    expect(mayNudgePast(me, { yaw: 0.2, speed: 0 })).toBe(false);
    expect(mayNudgePast(me, { yaw: Math.PI / 2, speed: 4 })).toBe(false);
  });

  it("are cleared one at a time where they touch, but several at once across a big jam", () => {
    const me = { x: 0, z: 0 };
    expect(waitsForNudge(me, { x: 6, z: 3, nudge: 2 })).toBe(true);
    expect(waitsForNudge(me, { x: 6, z: 3, nudge: 0 })).toBe(false);
    expect(waitsForNudge(me, { x: 30, z: 20, nudge: 2 })).toBe(false);
    // two vehicles stuck nose to nose are always close enough to take turns
    const bus = SPECS.bus.halfExtents[2], sedan = SPECS.sedan.halfExtents[2];
    expect(NUDGE_CLEARANCE).toBeGreaterThan(bus + sedan + 1.5 + 2);
  });

  it("give a vehicle long enough to get past a bus", () => {
    expect(NUDGE_TIME * NUDGE_SPEED).toBeGreaterThan(SPECS.bus.halfExtents[0] * 2 + 6);
    expect(STANDOFF).toBeGreaterThan(8); // Dhaka still has to feel like Dhaka
  });
});

describe("pulling aside for oncoming traffic", () => {
  it("moves a rickshaw just far enough to let a car coming the other way past", () => {
    const rickshaw = at("rickshaw", 0, 0, 0); // facing -z
    const car = at("sedan", 0.4, -8, Math.PI); // coming the other way, slightly to the rickshaw's right
    const s = squeezeFor(rickshaw, car);
    expect(s).toBeGreaterThan(0); // away from the car on its right: over to its left
    const moved = { ...rickshaw, x: rickshaw.x + s * -Math.cos(rickshaw.yaw) };
    expect(gapAhead(moved, car, 20)).toBeNull();
    expect(squeezeFor(moved, car)).toBeCloseTo(0, 5);
  });

  it("stays put when there is already room", () => {
    expect(squeezeFor(at("rickshaw", 0, 0, 0), at("sedan", 4, -8, Math.PI))).toBe(0);
  });
});
