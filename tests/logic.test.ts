import { describe, expect, it } from "vitest";
import { RoadGraph, walkable, type RoadIn } from "../src/world/roadgraph";
import { districtAt, toXZ } from "../src/world/places";
import { BARKS, pickBark } from "../src/content/barks";
import { Wanted } from "../src/game/wanted";

const road = (p: number[], o = 0, n = "Test Road"): RoadIn => ({ t: "primary", w: 10, n, bn: "", o, p });

describe("RoadGraph flyovers", () => {
  // a street along x, and a flyover crossing it at (0,0) 7.5 m up with ramps touching down at z = +-100
  const g = new RoadGraph([
    road([-100, 0, 0, 0, 100, 0], 0, "Street"),
    { ...road([0, -100, 0, 0, 0, 100], 0, "Flyover"), b: 1, e: [0, 7.5, 0] },
  ]);

  it("keeps the flyover apart from the street it crosses", () => {
    const at = g.nodes.filter((n) => n.x === 0 && n.z === 0);
    expect(at).toHaveLength(2);
    expect(at.map((n) => n.y).sort()).toEqual([0, 7.5]);
    for (const n of at) expect(n.out).toHaveLength(2);
  });

  it("interpolates deck height along ramps", () => {
    const hit = g.nearestEdge(0.5, -50, (e) => g.roads[e.road].n === "Flyover")!;
    expect(hit.y).toBeCloseTo(3.75);
    expect(hit.edge.elev).toBe(true);
    expect(walkable(hit.edge)).toBe(false);
    expect(walkable(g.nearestEdge(-50, 0.5, (e) => g.roads[e.road].n === "Street")!.edge)).toBe(true);
  });
});

describe("RoadGraph", () => {
  const g = new RoadGraph([
    road([-100, 0, 0, 0, 100, 0], 0, "Mirpur Road"),
    road([0, -100, 0, 0, 0, 100], 0, "Green Road"),
    road([100, 0, 200, 0], 1, "One Way"),
  ]);

  it("merges shared junction nodes", () => {
    expect(g.nodes).toHaveLength(6);
    const centre = g.nodes.find((n) => n.x === 0 && n.z === 0)!;
    expect(centre.out).toHaveLength(4);
  });

  it("respects one-way roads", () => {
    const end = g.nodes.find((n) => n.x === 200)!;
    expect(end.out).toHaveLength(0);
  });

  it("finds nearest edge and road names", () => {
    const hit = g.nearestEdge(50, 3)!;
    expect(hit.dist).toBeCloseTo(3);
    expect(g.roadNameAt(2, 60)?.en).toBe("Green Road");
    expect(g.roadNameAt(5000, 5000)).toBeNull();
  });

  it("paths across the junction", () => {
    const a = g.nodes.find((n) => n.x === -100)!.id;
    const b = g.nodes.find((n) => n.z === 100)!.id;
    const p = g.path(a, b);
    expect(p[0]).toBe(a);
    expect(p[p.length - 1]).toBe(b);
    expect(p).toHaveLength(3);
  });

  it("avoids U-turns when another exit exists", () => {
    const centre = g.nodes.find((n) => n.x === 0 && n.z === 0)!.id;
    const incoming = g.edges.find((e) => g.nodes[e.a].x === -100)!;
    for (let i = 0; i < 20; i++) {
      const next = g.nextEdge(centre, incoming, Math.random)!;
      expect(next.b).not.toBe(incoming.a);
    }
  });
});

describe("places", () => {
  it("projects the origin to 0,0 and finds Shahbag", () => {
    const o = toXZ(23.744, 90.393);
    expect(Math.abs(o.x) + Math.abs(o.z)).toBeLessThan(1e-6);
    const s = toXZ(23.7383, 90.3958);
    expect(districtAt(s.x + 10, s.z).en).toBe("Shahbag");
  });
});

describe("barks", () => {
  it("swaps rude lines when filtered", () => {
    const rude = BARKS.hit.find((l) => l.clean)!;
    const idx = BARKS.hit.indexOf(rude);
    const rnd = () => (idx + 0.5) / BARKS.hit.length;
    expect(pickBark("hit", false, rnd).bn).toBe(rude.bn);
    expect(pickBark("hit", true, rnd).bn).toBe(rude.clean!.bn);
  });
});

describe("Wanted", () => {
  it("keeps the pursuit active briefly after police lose sight", () => {
    const w = new Wanted();
    w.add(1);
    expect(w.searching).toBe(true);
    w.update(Wanted.SEARCH_TIME - 0.1, false);
    expect(w.level).toBe(1);
    expect(w.coolProgress).toBe(0);
    w.update(0.1, false);
    expect(w.level).toBe(1);
    expect(w.coolProgress).toBe(0);
    expect(w.searching).toBe(false);
    w.update(1, false);
    expect(w.coolProgress).toBeGreaterThan(0);
  });

  it("resets the search and cooling timers when seen again", () => {
    const w = new Wanted();
    w.add(1);
    w.update(Wanted.SEARCH_TIME + 2, false);
    expect(w.coolProgress).toBeGreaterThan(0);
    w.update(0.1, true);
    expect(w.coolProgress).toBe(0);
    w.update(Wanted.SEARCH_TIME - 0.1, false);
    expect(w.level).toBe(1);
    expect(w.coolProgress).toBe(0);
  });

  it("caps at five and cools down after searching", () => {
    const w = new Wanted();
    w.add(9);
    expect(w.level).toBe(5);
    w.update(5, true);
    expect(w.level).toBe(5);
    w.update(Wanted.SEARCH_TIME + Wanted.loseTime(5) + 0.1, false);
    expect(w.level).toBe(4);
  });
});
