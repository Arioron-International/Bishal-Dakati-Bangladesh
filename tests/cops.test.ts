import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { RoadGraph, type RoadIn } from "../src/world/roadgraph";
import type { City } from "../src/world/city";

vi.mock("../src/world/models", async (real) => ({
  ...(await real<typeof import("../src/world/models")>()),
  loadNpcModel: () => Promise.resolve(null),
  loadRickshawalaModel: () => Promise.resolve(null),
}));
const { Pedestrians } = await import("../src/ai/pedestrians");

// one straight two-way street along x
const roads: RoadIn[] = [{ t: "secondary", w: 9, n: "", bn: "", o: 0, p: [-200, 0, 200, 0] }];
const city = { graph: new RoadGraph(roads), signals: [] } as unknown as City;

describe("police on foot", () => {
  it("get out of the car onto the street, not a metre up in the air, and arrest a player they reach", () => {
    const peds = new Pedestrians(new THREE.Scene(), city);
    const player = new THREE.Vector3(4, 0, 6);
    const door = new THREE.Vector3(0, 1.05, 5); // a police car's exit point is at seat height
    const cop = peds.spawnCop(door, player);
    expect(cop.pos.y).toBe(0);
    let touched = false;
    for (let t = 0; t < 4 && !touched; t += 1 / 30) {
      peds.update(1 / 30, player, null, new THREE.Vector3(), 0);
      touched = peds.events.some((e) => e.type === "arrestTouch");
    }
    expect(touched).toBe(true);
  });
});

describe("traffic police", () => {
  // a crossroads: a 12 m avenue along x and an 8 m street along z
  const cross = new RoadGraph([
    { t: "primary", w: 12, n: "", bn: "", o: 0, p: [-150, 0, 150, 0] },
    { t: "secondary", w: 8, n: "", bn: "", o: 0, p: [0, -150, 0, 150] },
  ]);

  it("stand on a corner of the junction, off both carriageways and close to the middle", () => {
    const at = cross.junctionCorner(0, 0)!;
    expect(Math.abs(at.z)).toBeGreaterThan(6); // clear of the avenue
    expect(Math.abs(at.x)).toBeGreaterThan(4); // clear of the street
    expect(Math.hypot(at.x, at.z)).toBeLessThan(10);
    expect(cross.clearance(at.x, at.z)).toBeGreaterThanOrEqual(0.8);
    expect(cross.clearance(0, 0)).toBeLessThan(0);
    // and face the junction (yaw 0 faces -z)
    const fx = -Math.sin(at.yaw), fz = -Math.cos(at.yaw);
    expect(fx * -at.x + fz * -at.z).toBeGreaterThan(0);
  });

  it("are out of the way of traffic", () => {
    const peds = new Pedestrians(new THREE.Scene(), { graph: cross, signals: [{ node: 0, x: 0, z: 0, offset: 0, heads: [] }] } as unknown as City); // node 0: a manned junction
    peds.update(1 / 30, new THREE.Vector3(30, 0, 30), null, new THREE.Vector3(), 0);
    const officers = peds.peds.filter((p) => p.state === "traffic");
    expect(officers).toHaveLength(1);
    for (const p of officers) expect(cross.clearance(p.pos.x, p.pos.z)).toBeGreaterThan(0.5);
  });
});
