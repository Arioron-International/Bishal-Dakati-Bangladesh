import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { createPhysics, addGround, type PhysicsWorld } from "../src/physics/world";
import { SPECS, type VehicleKind } from "../src/physics/vehicle";
import { Player } from "../src/entities/player";
import type { VehicleEntity } from "../src/entities/vehicles";

// clothes use canvas textures, which Node has no DOM for
vi.mock("../src/world/textures", async (orig) => ({
  ...(await orig<typeof import("../src/world/textures")>()),
  checkPattern: () => new THREE.Texture(),
  printPattern: () => new THREE.Texture(),
}));

/** Where the driver steps out of each Blender model (tools/blender/*.py). */
const EXIT: Record<string, [number, number, number]> = { cng: [-1.3, 0, -0.4], sedan: [1.5, 0, 0.1], bus: [-2, 0, -2.5] };

/** Thin, single-sided walls along x = const, built as a triangle mesh exactly like the city's. */
function wall(phys: PhysicsWorld, x: number): void {
  const pos = new Float32Array([x, 0, -20, x, 0, 20, x, 12, 20, x, 12, -20]);
  phys.world.createCollider(phys.rapier.ColliderDesc.trimesh(pos, new Uint32Array([0, 1, 2, 0, 2, 3])));
}

function setup(phys: PhysicsWorld, kind: VehicleKind, y = 0.9): { player: Player; v: VehicleEntity } {
  const player = new Player(new THREE.Scene(), phys, { x: 0, z: 8 });
  const root = new THREE.Group();
  root.position.set(0, y, 0);
  const v = {
    model: { root, exitSide: new THREE.Vector3(...EXIT[kind]) }, spec: SPECS[kind], yaw: 0, position: root.position, setDriver: () => {},
  } as unknown as VehicleEntity;
  phys.world.step(); // builds the collision index, as the game's loop does
  player.enterVehicle(v);
  return { player, v };
}

describe("getting out of a vehicle", () => {
  let make: () => Promise<PhysicsWorld>;
  beforeAll(() => {
    make = async () => {
      const phys = await createPhysics();
      addGround(phys);
      return phys;
    };
  });

  it("uses the normal side when there is room", async () => {
    const { player } = setup(await make(), "cng");
    player.exitVehicle();
    expect(player.pos.x).toBeCloseTo(-1.3);
    expect(player.pos.z).toBeCloseTo(-0.4);
  });

  it("never steps through a wall the vehicle is parked against: the other side is used instead", async () => {
    for (const kind of ["cng", "sedan", "bus"] as const) {
      const side = Math.sign(EXIT[kind][0]);
      const phys = await make();
      const x = side * (SPECS[kind].halfExtents[0] + 0.15);
      wall(phys, x);
      const { player } = setup(phys, kind);
      player.exitVehicle();
      expect((x - player.pos.x) * side, kind).toBeGreaterThan(0.3); // on the street side, with room for their body
    }
  });

  it("uses the back or front in an alley with a wall on both sides", async () => {
    const phys = await make();
    wall(phys, -0.85);
    wall(phys, 0.85);
    const { player } = setup(phys, "cng");
    player.exitVehicle();
    expect(Math.abs(player.pos.x)).toBeLessThan(0.55);
    expect(Math.abs(player.pos.z)).toBeGreaterThan(SPECS.cng.halfExtents[2] + 0.3);
  });

  it("climbs on top when walled in on every side, rather than into a building", async () => {
    const phys = await make();
    for (const x of [-0.85, 0.85]) wall(phys, x);
    for (const z of [-1.6, 1.6])
      phys.world.createCollider(phys.rapier.ColliderDesc.trimesh(new Float32Array([-5, 0, z, 5, 0, z, 5, 12, z, -5, 12, z]), new Uint32Array([0, 1, 2, 0, 2, 3])));
    const { player } = setup(phys, "cng");
    player.exitVehicle();
    expect(Math.hypot(player.pos.x, player.pos.z)).toBeLessThan(0.1);
    expect(player.pos.y).toBeGreaterThan(1.5);
  });

  it("leaves the player able to walk away along the wall afterwards", async () => {
    const phys = await make();
    wall(phys, -0.85);
    const { player } = setup(phys, "cng");
    player.exitVehicle();
    const before = player.pos.clone();
    const input = { move: () => ({ x: 0, y: 1 }), sprint: () => false, hit: () => false, clicked: () => false };
    for (let i = 0; i < 60; i++) {
      player.update(1 / 60, input as never, 0, true);
      phys.world.step();
    }
    expect(player.pos.distanceTo(before)).toBeGreaterThan(1.5);
    expect(player.pos.x).toBeGreaterThan(-0.85);
  });

  it("stays at the height of a flyover deck", async () => {
    const { player } = setup(await make(), "sedan", 8.5);
    player.exitVehicle();
    expect(player.pos.y).toBeGreaterThan(7.5);
  });
});
