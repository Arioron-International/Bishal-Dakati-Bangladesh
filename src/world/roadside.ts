import type { EdgeHit, GEdge, RoadGraph } from "./roadgraph";

/** A point beside (or in) a road and the way to face there. Yaw 0 faces -z. */
export interface RoadsidePoint {
  x: number;
  z: number;
  yaw: number;
}

/** The streets the city draws shelters and pavements along. */
const street = (e: GEdge): boolean => !e.elev && e.width >= 5;

/**
 * The nearest street, and the unit normal pointing from its centre line to the side `p` is on.
 * A point right on the centre line counts as the left, where traffic keeps.
 */
function sideOf(g: RoadGraph, p: { x: number; z: number }): { hit: EdgeHit; nx: number; nz: number; left: boolean } | null {
  const hit = g.nearestEdge(p.x, p.z, street, 4) ?? g.nearestEdge(p.x, p.z, (e) => !e.elev);
  if (!hit) return null;
  const lx = hit.edge.dz, lz = -hit.edge.dx;
  const left = (p.x - hit.x) * lx + (p.z - hit.z) * lz >= 0;
  return { hit, nx: left ? lx : -lx, nz: left ? lz : -lz, left };
}

/** The pavement on `p`'s side of the road, `out` metres from the kerb, facing the road. */
export function kerbside(g: RoadGraph, p: { x: number; z: number }, along = 0, out = 1.2): RoadsidePoint {
  const s = sideOf(g, p);
  if (!s) return { x: p.x, z: p.z, yaw: 0 };
  const { hit, nx, nz } = s;
  const off = hit.edge.width / 2 + out;
  return {
    x: hit.x + nx * off + hit.edge.dx * along,
    z: hit.z + nz * off + hit.edge.dz * along,
    yaw: Math.atan2(nx, nz),
  };
}

/** Pulled in beside `p`, tight to the kerb and facing with the traffic, for a vehicle `half` metres wide each side. */
export function kerbLane(g: RoadGraph, p: { x: number; z: number }, half = 1): RoadsidePoint {
  const s = sideOf(g, p);
  if (!s) return { x: p.x, z: p.z, yaw: 0 };
  const { hit, nx, nz, left } = s;
  const off = Math.max(0, hit.edge.width / 2 - half - 0.35);
  // on a two-way street the right-hand side belongs to the traffic coming the other way
  const oneWay = !!g.roads[hit.edge.road].o;
  const k = left || oneWay ? 1 : -1;
  return {
    x: hit.x + nx * off,
    z: hit.z + nz * off,
    yaw: Math.atan2(-hit.edge.dx * k, -hit.edge.dz * k),
  };
}
