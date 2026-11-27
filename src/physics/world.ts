import RAPIER from "@dimforge/rapier3d-compat";

export type Rapier = typeof RAPIER;

export interface PhysicsWorld {
  rapier: Rapier;
  world: RAPIER.World;
}

export async function createPhysics(): Promise<PhysicsWorld> {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  return { rapier: RAPIER, world };
}

/** Static ground plane (large thin box) at y = 0. */
export function addGround(phys: PhysicsWorld, halfSize = 500): void {
  const { rapier, world } = phys;
  const body = world.createRigidBody(rapier.RigidBodyDesc.fixed().setTranslation(0, -0.5, 0));
  world.createCollider(rapier.ColliderDesc.cuboid(halfSize, 0.5, halfSize).setFriction(1.0), body);
}
