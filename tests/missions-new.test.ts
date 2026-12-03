import { describe, expect, it, vi } from "vitest";

// Passenger looks use canvas textures, which Node has no DOM for. The mission only needs *a* look.
vi.mock("../src/entities/character", async (orig) => ({
  ...(await orig<typeof import("../src/entities/character")>()),
  randomLook: () => ({ skin: 0x8a5838, hair: 0x111111, top: 0xffffff, bottom: "pants", bottomColor: 0x222222 }),
}));
import {
  FARE_LEGS, MISSIONS, PURSUIT, fareFor, fareTimeLimit, nextMission, tipFor,
} from "../src/game/missions";
import type { MissionHost, MissionScript } from "../src/game/mission-kit";
import { Wanted } from "../src/game/wanted";
import { SPOTS } from "../src/world/places";

type Spot = { x: number; z: number };
type Result = "running" | "passed" | { fail: string };

/** A scripted stand-in for Game: tests move the player and read back what the mission asked for. */
function makeHost(kind = "cng") {
  const vehicle = { spec: { kind }, physics: { speedKmh: 0 }, health: 1000, position: { x: 0, z: 0 } };
  const h = {
    pos: { x: 0, z: 0 } as Spot,
    inVehicle: false,
    wanted: 0,
    money: 0,
    vehicle,
    helps: [] as string[],
    said: [] as string[],
    objectives: [] as (string | null)[],
    marker: null as Spot | null,
    timer: null as number | null,
    companions: 0,
    boarded: 0,
    looks: [] as unknown[],
  };
  const host = {
    get playerPos() { return h.pos; },
    get playerVehicle() { return h.inVehicle ? vehicle : null; },
    get wantedLevel() { return h.wanted; },
    who: "mushfiq" as const,
    setWanted: (n: number) => { h.wanted = Math.max(h.wanted, n); },
    say: (_w: string, _bn: string, en: string) => { h.said.push(en); },
    help: (html: string) => { h.helps.push(html); },
    objective: (html: string | null) => { h.objectives.push(html); },
    marker: (p: Spot | null) => { h.marker = p; },
    gps: () => {},
    timer: (s: number | null) => { h.timer = s; },
    spawnVehicle: () => vehicle,
    spawnCompanion: (look?: unknown) => {
      h.companions++;
      h.looks.push(look);
      return { root: { position: { set: () => {} }, rotation: { y: 0 } } };
    },
    kerb: (p: Spot) => ({ ...p, yaw: 0 }),
    lane: (p: Spot) => ({ ...p, yaw: 0 }),
    gauge: () => {},
    companionAlight: () => { h.companions--; },
    companionBoard: () => { h.boarded++; },
    removeCompanion: () => { h.companions--; },
    addMoney: (n: number) => { h.money += n; },
    sound: () => {},
    titleCard: () => {},
  };
  const place = (p: Spot, speed = 0) => {
    h.pos = { ...p };
    vehicle.position = { ...p };
    vehicle.physics.speedKmh = speed;
  };
  return { h, host: host as unknown as MissionHost, place };
}

function run(script: MissionScript, host: MissionHost, secs: number, dt = 0.25): Result {
  let r: Result = "running";
  for (let t = 0; t < secs && r === "running"; t += dt) r = script.update(dt, host);
  return r;
}

const mission = (id: string) => MISSIONS.find((m) => m.id === id)!;

describe("mission order", () => {
  it("adds Fare Trouble and Hot Pursuit after the heist", () => {
    expect(MISSIONS.map((m) => m.id).slice(0, 5)).toEqual(["late", "chanda", "heist", "fare", "pursuit"]);
    expect(nextMission(["late", "chanda", "heist"])?.id).toBe("fare");
    expect(nextMission(["late", "chanda", "heist", "fare"])?.id).toBe("pursuit");
    expect(nextMission(MISSIONS.map((m) => m.id))).toBeNull();
  });
});

describe("new mission spots sit on the baked road network", () => {
  const indexFiles = import.meta.glob<{ roads: { t: string; p: number[] }[] }>("../public/world/dhaka/index.json", { eager: true, import: "default" });
  const index = Object.values(indexFiles)[0];
  const drivable = new Set(["motorway", "trunk", "trunk_link", "primary", "primary_link", "secondary", "secondary_link", "tertiary", "tertiary_link", "residential", "unclassified", "living_street", "service"]);
  function roadDistance(p: Spot): number {
    let best = Infinity;
    for (const r of index.roads) {
      if (!drivable.has(r.t)) continue;
      for (let i = 0; i + 3 < r.p.length; i += 2) {
        const [ax, az, bx, bz] = [r.p[i], r.p[i + 1], r.p[i + 2], r.p[i + 3]];
        const dx = bx - ax, dz = bz - az;
        const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / (dx * dx + dz * dz || 1)));
        best = Math.min(best, Math.hypot(p.x - ax - t * dx, p.z - az - t * dz));
      }
    }
    return best;
  }

  const spots: [string, Spot][] = [
    ...FARE_LEGS.flatMap((l): [string, Spot][] => [[l.fromName.en, l.from], [l.toName.en, l.to]]),
    ["Paltan", SPOTS.paltan], ["Sadarghat", SPOTS.sadarghat],
  ];
  it.each(spots)("%s is reachable by car (within 12 m of a drivable road)", (_name, spot) => {
    expect(roadDistance(spot)).toBeLessThan(12);
  });
});

describe("fare helpers", () => {
  it("every leg is a sensible trip with a sensible time limit", () => {
    for (const leg of FARE_LEGS) {
      expect(leg.drive).toBeGreaterThan(400);
      expect(leg.drive).toBeLessThan(2500);
      // a cycle rickshaw (26 km/h flat out) must make it by road, with a quarter of the time to spare
      expect(fareTimeLimit(leg.drive) * 0.75).toBeGreaterThan(leg.drive / (26 / 3.6));
    }
  });
  it("pays more for longer trips", () => {
    expect(fareFor(1500)).toBeGreaterThan(fareFor(500));
    expect(fareFor(0)).toBe(80);
  });
  it("tips only smooth rides, more for quick ones", () => {
    expect(tipFor(false, 100, 100)).toBe(0);
    expect(tipFor(true, 80, 100)).toBe(500);
    expect(tipFor(true, 20, 100)).toBe(300);
  });
});

describe("Fare Trouble", () => {
  it("carries three fares and pays fare plus tip", () => {
    const { h, host, place } = makeHost("cng");
    const script = mission("fare").create();
    expect(run(script, host, 2)).toBe("running");
    h.inVehicle = true;
    let expected = 0;
    for (const leg of FARE_LEGS) {
      place(leg.from);
      expect(run(script, host, 1)).toBe("running");
      expect(h.boarded).toBeGreaterThan(0);
      place(leg.to);
      run(script, host, 0.5);
      expected += fareFor(leg.drive) + 500; // arrived straight away: quick and smooth
    }
    expect(run(script, host, 6)).toBe("passed");
    expect(h.money).toBe(expected);
    script.dispose(host);
    expect(h.companions).toBe(0);
  });

  it("gives no tip when you drive recklessly", () => {
    const { h, host, place } = makeHost("cng");
    const script = mission("fare").create();
    h.inVehicle = true;
    place(FARE_LEGS[0].from);
    run(script, host, 1);
    place(FARE_LEGS[0].from, 80);
    run(script, host, 4);
    place(FARE_LEGS[0].to);
    run(script, host, 0.5);
    const m = FARE_LEGS[0].drive;
    expect(h.money).toBe(fareFor(m));
    expect(h.said.some((s) => /easy/i.test(s))).toBe(true);
  });

  it("gives no tip after crash damage", () => {
    const { h, host, place } = makeHost("sedan");
    const script = mission("fare").create();
    h.inVehicle = true;
    place(FARE_LEGS[0].from);
    run(script, host, 1);
    h.vehicle.health = 800;
    place(FARE_LEGS[0].to);
    run(script, host, 0.5);
    const m = FARE_LEGS[0].drive;
    expect(h.money).toBe(fareFor(m));
  });

  it("fails when the passenger runs out of patience", () => {
    const { h, host, place } = makeHost("rickshaw");
    const script = mission("fare").create();
    h.inVehicle = true;
    place(FARE_LEGS[0].from);
    run(script, host, 1);
    const m = FARE_LEGS[0].drive;
    const r = run(script, host, fareTimeLimit(m) + 5);
    expect(r).toEqual({ fail: "The passenger got out and walked." });
  });

  it("fails when the ride is wrecked", () => {
    const { h, host, place } = makeHost("cng");
    const script = mission("fare").create();
    h.inVehicle = true;
    place(FARE_LEGS[0].from);
    run(script, host, 1);
    h.vehicle.health = 0;
    expect(run(script, host, 1)).toEqual({ fail: "Your ride was wrecked." });
  });

  it("does not start with a bus and waits for the police to go", () => {
    const bus = makeHost("bus");
    const s1 = mission("fare").create();
    bus.h.inVehicle = true;
    expect(run(s1, bus.host, 3)).toBe("running");
    expect(bus.h.helps.some((t) => /bus/.test(t))).toBe(true);

    const cop = makeHost("cng");
    const s2 = mission("fare").create();
    cop.h.inVehicle = true;
    cop.place(FARE_LEGS[0].from);
    cop.h.wanted = 2;
    run(s2, cop.host, 2);
    expect(cop.h.boarded).toBe(0);
    cop.h.wanted = 0;
    run(s2, cop.host, 1);
    expect(cop.h.boarded).toBe(1);
  });

  it("spawns passengers with their own look, not the other protagonist", () => {
    const { h, host, place } = makeHost("cng");
    const script = mission("fare").create();
    h.inVehicle = true;
    place(FARE_LEGS[0].from);
    run(script, host, 1);
    expect(h.looks[0]).toBeTruthy();
  });
});

describe("Hot Pursuit", () => {
  function toChase() {
    const t = makeHost("sedan");
    const script = mission("pursuit").create();
    t.h.inVehicle = true;
    run(script, t.host, 1);
    t.place(PURSUIT.pickup);
    run(script, t.host, 1);
    return { ...t, script };
  }

  it("rejects a rickshaw and starts the chase at three stars after the pickup", () => {
    const slow = makeHost("rickshaw");
    const s = mission("pursuit").create();
    slow.h.inVehicle = true;
    expect(run(s, slow.host, 2)).toBe("running");
    slow.place(PURSUIT.pickup);
    run(s, slow.host, 1);
    expect(slow.h.boarded).toBe(0);

    const { h } = toChase();
    expect(h.boarded).toBe(1);
    expect(h.wanted).toBe(PURSUIT.startStars);
    expect(h.timer).not.toBeNull();
  });

  it("will not collect Rafiq while the police are on you", () => {
    const t = makeHost("sedan");
    const script = mission("pursuit").create();
    t.h.inVehicle = true;
    run(script, t.host, 1);
    t.h.wanted = 1;
    t.place(PURSUIT.pickup);
    run(script, t.host, 2);
    expect(t.h.boarded).toBe(0);
  });

  it("escalates to four stars if you are still hunted after a while", () => {
    const { h, host, script } = toChase();
    run(script, host, PURSUIT.reinforceAfter - 5);
    expect(h.wanted).toBe(3);
    run(script, host, 10);
    expect(h.wanted).toBe(4);
  });

  it("pays the clean-getaway bonus when you lose them fast, then needs Sadarghat", () => {
    const { h, host, script, place } = toChase();
    run(script, host, 70);
    h.wanted = 0;
    place(SPOTS.hideout, 50);
    expect(run(script, host, 2)).toBe("running");
    expect(h.money).toBe(PURSUIT.cleanBonus);
    place(PURSUIT.dropoff, 0);
    expect(run(script, host, 6)).toBe("passed");
    expect(h.money).toBe(PURSUIT.cleanBonus);
    script.dispose(host);
    expect(h.companions).toBe(0);
  });

  it("can be lost cleanly in normal play, at the game's real cooling speed", () => {
    // drive the real Wanted level: the bonus has to be possible, with time to spare for being spotted
    const wanted = new Wanted();
    wanted.atLeast(PURSUIT.startStars);
    let t = 0;
    while (wanted.level > 0 && t < 600) {
      wanted.update(0.1, false);
      t += 0.1;
    }
    expect(t).toBeLessThan(PURSUIT.reinforceAfter * 0.75);
    // and even after reinforcements there is time left to drive to Sadarghat at the pace careful driving really manages
    wanted.atLeast(4);
    let worst = PURSUIT.reinforceAfter;
    while (wanted.level > 0 && worst < 900) {
      wanted.update(0.1, false);
      worst += 0.1;
    }
    expect(PURSUIT.timeLimit - worst).toBeGreaterThan((PURSUIT.drive + 500) / 6); // the pace measured in the game, plus a detour
  });

  it("does not send reinforcements after a clean escape", () => {
    const { h, host, script, place } = toChase();
    run(script, host, 70);
    h.wanted = 0;
    place(SPOTS.hideout, 50);
    run(script, host, PURSUIT.reinforceAfter);
    h.wanted = 1; // a new, minor offence on the way
    run(script, host, 5);
    expect(h.wanted).toBe(1);
  });

  it("gives no bonus when it takes too long", () => {
    const { h, host, script, place } = toChase();
    run(script, host, PURSUIT.reinforceAfter + 20);
    h.wanted = 0;
    place(SPOTS.hideout, 50);
    run(script, host, 1);
    expect(h.money).toBe(0);
  });

  it("will not finish at Sadarghat while still wanted", () => {
    const { h, host, script, place } = toChase();
    place(PURSUIT.dropoff, 0);
    expect(run(script, host, 3)).toBe("running");
    h.wanted = 0;
    expect(run(script, host, 6)).toBe("passed");
  });

  it("fails if the car is wrecked or time runs out", () => {
    const a = toChase();
    a.h.vehicle.health = 0;
    expect(run(a.script, a.host, 1)).toEqual({ fail: "The car was wrecked." });

    const b = toChase();
    expect(run(b.script, b.host, PURSUIT.timeLimit + 5)).toEqual({ fail: "The launch left Sadarghat without you." });
  });
});
