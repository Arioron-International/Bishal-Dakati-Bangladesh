import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { Actors, type Clear } from "../src/ai/actors";
import type { Look } from "../src/entities/character";

const look: Look = { skin: 0x8a5838, hair: 0x111111, top: 0xffffff, bottom: "pants", bottomColor: 0x222222 };
const open: Clear = () => true;
/** A wall along x = 2. */
const wall: Clear = (a, b) => (a.x - 2) * (b.x - 2) > 0;
const still = new THREE.Vector3();
const at = (x: number, z: number) => ({ x, z, yaw: 0 });

function run(actors: Actors, player: THREE.Vector3, secs: number, each?: () => void): number {
  let damage = 0;
  for (let t = 0; t < secs; t += 1 / 30) {
    damage += actors.update(1 / 30, player, null, still).damage;
    each?.();
  }
  return damage;
}

describe("mission actors", () => {
  it("walk to a point and stop there", () => {
    const actors = new Actors(new THREE.Scene(), open);
    const a = actors.spawn({ as: look, at: at(0, 0) });
    a.walkTo({ x: 3, z: 0 });
    run(actors, new THREE.Vector3(20, 0, 20), 4);
    expect(a.walkTo({ x: 3, z: 0 })).toBe(true);
  });

  it("never go through a wall: walking, fighting or knocked back", () => {
    const actors = new Actors(new THREE.Scene(), wall);
    const a = actors.spawn({ as: look, at: at(0, 0), hp: 3 });
    const b = actors.spawn({ as: look, at: at(1, 2), hp: 3 });
    let crossed = false;
    const check = () => { crossed ||= actors.list.some((x) => x.pos.x >= 2); };
    a.walkTo({ x: 6, z: 0 });
    run(actors, new THREE.Vector3(8, 0, 0), 2.5, check); // long enough to reach the wall and stop
    a.fight();
    b.fight();
    run(actors, new THREE.Vector3(6, 0, 1), 4, check);
    for (const x of actors.list) x.hit(new THREE.Vector3(1, 0, 0), 14, 99);
    run(actors, new THREE.Vector3(6, 0, 1), 3, check);
    expect(crossed).toBe(false);
    expect(a.down && b.down).toBe(true);
  });

  it("cannot be punched, or land a punch, through a wall", () => {
    const actors = new Actors(new THREE.Scene(), wall);
    const a = actors.spawn({ as: look, at: at(1.6, 0) });
    const player = new THREE.Vector3(2.4, 0, 0);
    expect(actors.punch(player, new THREE.Vector3(-1, 0, 0))).toBeNull();
    a.fight();
    expect(run(actors, player, 6)).toBe(0);
  });

  /** A hollow square pillar, 1.4 m across: the city's colliders are surfaces, so you can be inside one. */
  const pillar = (cx: number, cz: number): Clear => (p, q) => {
    const inside = (a: { x: number; z: number }) => Math.abs(a.x - cx) < 0.7 && Math.abs(a.z - cz) < 0.7;
    for (let i = 1; i <= 40; i++) {
      const m = { x: p.x + ((q.x - p.x) * i) / 40, z: p.z + ((q.z - p.z) * i) / 40 };
      if (inside(m) !== inside(p)) return false;
    }
    return true;
  };

  it("move along the pavement when they were put inside something solid", () => {
    const actors = new Actors(new THREE.Scene(), pillar(0, 0));
    const a = actors.spawn({ as: look, at: at(0.1, 0) }); // faces -z, so the pavement runs along x
    const b = actors.spawn({ as: look, at: at(5, 0) });
    run(actors, new THREE.Vector3(10, 0, 0), 1.5);
    expect(Math.abs(a.pos.x)).toBeGreaterThan(1);
    expect(Math.abs(a.pos.x)).toBeLessThan(4);
    expect(a.pos.z).toBeCloseTo(0);
    expect(b.pos.x).toBeCloseTo(5); // someone with room stays put
  });

  it("wait until the player is near to do it, as far-off streets have no colliders yet", () => {
    const actors = new Actors(new THREE.Scene(), pillar(0, 0));
    const a = actors.spawn({ as: look, at: at(0.1, 0) });
    run(actors, new THREE.Vector3(500, 0, 0), 3);
    expect(a.pos.x).toBeCloseTo(0.1);
  });

  it("always get where the mission sends them, even when sealed in or cut off", () => {
    for (const [name, clear, x] of [["in a pillar", pillar(0, 0), 0], ["behind a wall", wall, 0]] as const) {
      const actors = new Actors(new THREE.Scene(), clear);
      const a = actors.spawn({ as: look, at: at(x, 0) });
      let arrived = false;
      run(actors, new THREE.Vector3(10, 0, 3), 12, () => { arrived ||= a.walkTo({ x: 4.3, z: 0.5 }); });
      expect(arrived, name).toBe(true);
    }
  });

  it("slide along a wall instead of stopping dead", () => {
    const actors = new Actors(new THREE.Scene(), wall);
    const a = actors.spawn({ as: look, at: at(1.4, 0) });
    a.walkTo({ x: 3, z: 6 });
    run(actors, new THREE.Vector3(30, 0, 30), 4);
    expect(a.pos.x).toBeLessThan(2);
    expect(a.pos.z).toBeGreaterThan(3);
  });

  it("attack at most two at a time, and hurt a player who stands still", () => {
    const gang = (n: number) => {
      const actors = new Actors(new THREE.Scene(), open);
      for (let i = 0; i < n; i++) actors.spawn({ as: look, at: at(Math.sin(i * 1.5) * 2.5, Math.cos(i * 1.5) * 2.5) }).fight();
      return run(actors, new THREE.Vector3(), 12);
    };
    const two = gang(2), six = gang(6);
    expect(two).toBeGreaterThan(20);
    expect(six).toBeLessThan(two * 2); // six is not three times as deadly as two
  });

  it("take as many punches as they have hp, then stay down", () => {
    const actors = new Actors(new THREE.Scene(), open);
    const a = actors.spawn({ as: look, at: at(0, -1), hp: 3 });
    const dir = new THREE.Vector3(0, 0, -1);
    for (let i = 0; i < 2; i++) expect(actors.punch(a.pos, dir)).toBe(a);
    expect(a.down).toBe(false);
    actors.punch(a.pos, dir);
    expect(a.down).toBe(true);
    expect(actors.punch(a.pos, dir)).toBeNull();
    a.fight();
    a.leave();
    expect(a.down).toBe(true);
  });

  it("are all removed when a mission fails or the player quits", () => {
    const scene = new THREE.Scene();
    const actors = new Actors(scene, open);
    for (let i = 0; i < 3; i++) actors.spawn({ as: look, at: at(i, 0), sight: { range: 10, half: 0.5 } });
    actors.clear();
    expect(actors.list).toHaveLength(0);
    expect(scene.children).toHaveLength(0);
  });

  it("wander off after the mission and disappear only once out of sight", () => {
    const scene = new THREE.Scene();
    const actors = new Actors(scene, open);
    actors.spawn({ as: look, at: at(0, 0) });
    actors.dismiss();
    run(actors, new THREE.Vector3(5, 0, 5), 20);
    expect(actors.list).toHaveLength(1);
    run(actors, new THREE.Vector3(200, 0, 0), 1);
    expect(actors.list).toHaveLength(0);
    expect(scene.children).toHaveLength(0);
  });
});
