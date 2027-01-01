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

describe("RoadGraph.leaveRoadFor", () => {
  // a street from (0,0) east to (100,0), and a yard 20 m off it, level with x = 60
  const g = new RoadGraph([road([0, 0, 100, 0])]);
  const node = (x: number) => g.nodes.find((n) => n.x === x)!.id;

  it("turns off where the street passes closest, not at the junction", () => {
    expect(g.leaveRoadFor(node(100), 60, 20)).toEqual({ x: 60, z: 0 });
    expect(g.leaveRoadFor(node(0), 60, 20)).toEqual({ x: 60, z: 0 });
  });

  it("heads straight for the turn-off once on that street, not on to the junction and back", () => {
    const long = new RoadGraph([road([0, 0, 100, 0, 200, 0])]);
    const at = (x: number) => long.nodes.find((n) => n.x === x)!.id;
    // driving west at x = 80, the route runs on to the junction at x = 0: the yard at x = 60 is on the way
    expect(long.approach([at(0)], { x: 80, z: 0 }, 60, 20)).toEqual({ ids: [], off: { x: 60, z: 0 } });
    // no junction left on the way: the street underfoot
    expect(long.approach([], { x: 80, z: 0 }, 60, 20)).toEqual({ ids: [], off: { x: 60, z: 0 } });
    expect(long.approach([], { x: 61, z: 0 }, 60, 20)).toEqual({ ids: [], off: null });
    // still east of x = 100, the junction comes first
    expect(long.approach([at(100)], { x: 150, z: 0 }, 60, 20)).toEqual({ ids: [at(100)], off: { x: 60, z: 0 } });
  });

  it("needs no turn-off for a spot on the street or straight off the junction", () => {
    expect(g.leaveRoadFor(node(100), 60, 3)).toBeNull();
    expect(g.leaveRoadFor(node(100), 110, 20)).toBeNull();
  });
});

describe("RoadGraph.drive", () => {
  const at = (x: number, z: number) => ({ x, z });
  const EAST = at(1, 0), WEST = at(-1, 0);

  it("starts on the road ahead of the car, not the node behind it", () => {
    const g = new RoadGraph([road([0, 0, 100, 0, 200, 0], 1, "One way")]);
    const r = g.drive(at(20, 0), EAST, at(150, 0))!;
    expect(r.ids.map((id) => g.nodes[id].x)).toEqual([100]);
    expect(r.metres).toBeCloseTo(130);
  });

  it("goes straight there along the same stretch, but round the block if you have passed it", () => {
    const g = new RoadGraph([road([0, 0, 100, 0], 1, "One way"), road([100, 0, 100, 80, 0, 80, 0, 0], 1, "Back")]);
    expect(g.drive(at(20, 0), EAST, at(70, 0))).toEqual({ ids: [], metres: 50 });
    expect(g.drive(at(70, 0), EAST, at(20, 0))!.metres).toBeCloseTo(30 + 80 + 100 + 80 + 20);
  });

  it("is not fooled by a slip road running inside the street it leaves", () => {
    // the slip road's centre line is nearer the kerb, but only the street leads to the target
    const g = new RoadGraph([
      road([0, 0, 60, 0, 300, 0], 1, "Street"),
      { ...road([0, 0, 30, 3, 60, 40, 60, 400, 300, 400, 300, 0], 1, "Slip road"), w: 5 },
    ]);
    expect(g.nearestEdge(25, 3)!.edge.road).toBe(1); // what the GPS used to go by
    expect(g.drive(at(25, 3), EAST, at(280, 2))!.metres).toBeCloseTo(255, 0);
  });

  it("takes a main road over a slightly shorter lane, but not a huge detour", () => {
    const main = (z: number) => road([0, 0, 0, z, 400, z, 400, 0], 0, "Main");
    const lane = { ...road([0, 0, 400, 0], 0, "Lane"), w: 5, t: "residential" };
    const start = road([-50, 0, 0, 0], 0, "Start"), end = road([400, 0, 450, 0], 0, "End");
    const go = (z: number) => new RoadGraph([start, lane, main(z), end]).drive(at(-40, 0), EAST, at(440, 0))!;
    expect(go(100).metres).toBeCloseTo(680); // 600 m of main road, in real metres, instead of a 400 m lane
    expect(go(600).metres).toBeCloseTo(480);
  });

  it("goes round a street with metro piers down it, but not one the metro merely crosses", () => {
    const roads = [
      road([-50, 0, 0, 0], 0, "Start"), road([0, 0, 400, 0], 0, "Direct"),
      road([0, 0, 0, 60, 400, 60, 400, 0], 0, "Round"), road([400, 0, 450, 0], 0, "End"),
    ];
    const go = (rails: { p: number[]; e?: number[] }[]) => new RoadGraph(roads, rails).drive(at(-40, 0), EAST, at(440, 0))!.metres;
    expect(go([])).toBeCloseTo(480);
    expect(go([{ p: [0, 1, 400, 1], e: [9, 9] }])).toBeCloseTo(600); // in real metres
    expect(go([{ p: [200, -80, 200, 80], e: [9, 9] }])).toBeCloseTo(480); // crossing
    expect(go([{ p: [0, 1, 400, 1], e: [2, 2] }])).toBeCloseTo(480); // too low to stand on piers
    expect(go([{ p: [0, 1, 400, 1] }])).toBeCloseTo(480); // track on the ground
  });

  it("turns round on a two-way street only when that is shorter than going on", () => {
    const g = new RoadGraph([road([0, 0, 1000, 0], 0, "Two-way")]);
    expect(g.drive(at(500, 0), WEST, at(900, 0))!.metres).toBeCloseTo(460); // 400 m + the cost of turning
    expect(g.drive(at(500, 0), EAST, at(900, 0))!.metres).toBeCloseTo(400);
  });

  it("starts on the deck the car is on, and returns null when there is no way", () => {
    const g = new RoadGraph([
      road([-100, 0, 100, 0], 1, "Below"),
      { ...road([-100, 0.6, 0, 0.6, 100, 0.6, 300, 0.6], 1, "Flyover"), b: 1, e: [8, 8, 8, 0] },
    ]);
    expect(g.drive({ x: -50, y: 8, z: 0 }, EAST, at(290, 0.6))).not.toBeNull();
    expect(g.drive({ x: -50, y: 0, z: 0 }, EAST, at(290, 0.6))).toBeNull();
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
