import type { BuildingData, MapIndex, TileData } from "./city";
import { pointInPoly, rng } from "./geo";
import { bbox, tileSeed, type Box } from "./tiles";

/**
 * Infill for the city blocks OpenStreetMap leaves blank. Dhaka is built up wall to wall, but large
 * stretches of it have no mapped footprints, which reads as open dirt in a game. This places plain
 * walk-up blocks along streets wherever a lot is empty: never on a road, its footpath, a park, water, a
 * railway or a canal, never over a mapped building or near a landmark, and only within reach of a
 * street (open fields far from any road stay open).
 *
 * Deterministic per tile, and pure: the 3D city and the 2D map both call it on the same tile data, so
 * what you see on the map is what stands in the world.
 */

const CELL = 40; // spatial hash for line features
const STEP = 16; // lattice spacing of candidate lots
const MAX_ROAD = 48; // furthest a lot sits from a street
const FOOTPATH_MAJOR = 5.4; // carriageway edge to building line on main roads (footpath + wall)
const FOOTPATH_MINOR = 2.2;

interface Seg { ax: number; az: number; bx: number; bz: number; half: number; major: boolean; road: boolean }

const MAJOR = new Set(["motorway", "trunk", "primary", "secondary", "tertiary"]);

export class Filler {
  private readonly segs = new Map<string, Seg[]>();
  private readonly areas = new Map<string, { p: number[]; box: Box }[]>();
  private readonly spots = new Map<string, { x: number; z: number }[]>();

  constructor(private readonly data: MapIndex) {
    for (const r of data.roads) {
      if (r.e?.some((y) => y > 2)) continue; // flyovers leave the ground free underneath
      this.addLine(r.p, r.w / 2, MAJOR.has(r.t.replace("_link", "")), true);
    }
    for (const r of data.rails) this.addLine(r.p, 4, false, false);
    for (const c of data.canals) this.addLine(c.p, (c.w ?? 8) / 2 + 2, false, false);
    for (const a of [...data.parks, ...data.water]) {
      const box = bbox(a.p);
      for (let cx = Math.floor(box.minX / CELL); cx <= Math.floor(box.maxX / CELL); cx++)
        for (let cz = Math.floor(box.minZ / CELL); cz <= Math.floor(box.maxZ / CELL); cz++) push(this.areas, cx + "," + cz, { p: a.p, box });
    }
    // keep 45 m clear of landmarks (their hand-built models stand there)
    for (const l of data.landmarks)
      for (let cx = Math.floor((l.x - 45) / CELL); cx <= Math.floor((l.x + 45) / CELL); cx++)
        for (let cz = Math.floor((l.z - 45) / CELL); cz <= Math.floor((l.z + 45) / CELL); cz++) push(this.spots, cx + "," + cz, l);
  }

  private addLine(p: number[], half: number, major: boolean, road: boolean): void {
    for (let i = 0; i + 3 < p.length; i += 2) {
      const s: Seg = { ax: p[i], az: p[i + 1], bx: p[i + 2], bz: p[i + 3], half, major, road };
      const pad = half + MAX_ROAD;
      const x0 = Math.floor((Math.min(s.ax, s.bx) - pad) / CELL), x1 = Math.floor((Math.max(s.ax, s.bx) + pad) / CELL);
      const z0 = Math.floor((Math.min(s.az, s.bz) - pad) / CELL), z1 = Math.floor((Math.max(s.az, s.bz) + pad) / CELL);
      for (let cx = x0; cx <= x1; cx++)
        for (let cz = z0; cz <= z1; cz++) {
          const k = cx + "," + cz;
          const l = this.segs.get(k);
          if (l) l.push(s);
          else this.segs.set(k, [s]);
        }
    }
  }

  /** Nearest street to (x,z), its direction, and whether the point is inside any clearance zone. */
  private probe(x: number, z: number): { dist: number; tx: number; tz: number; blocked: boolean; margin: number } {
    let best = Infinity, tx = 1, tz = 0, blocked = false, margin = Infinity;
    for (const s of this.segs.get(Math.floor(x / CELL) + "," + Math.floor(z / CELL)) ?? []) {
      const dx = s.bx - s.ax, dz = s.bz - s.az, l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / l2));
      const d = Math.hypot(x - (s.ax + dx * t), z - (s.az + dz * t));
      const clear = s.half + (s.road ? (s.major ? FOOTPATH_MAJOR : FOOTPATH_MINOR) : 2);
      if (d < clear) blocked = true;
      if (d - clear < margin) margin = d - clear;
      if (s.road && d - s.half < best) {
        best = d - s.half;
        const l = Math.sqrt(l2);
        tx = dx / l;
        tz = dz / l;
      }
    }
    return { dist: best, tx, tz, blocked, margin };
  }

  /** The tile's own buildings plus infill for its empty lots. */
  extend(i: number, j: number, d: TileData): TileData {
    const add = this.lots(i, j, d);
    return add.length ? { ...d, buildings: [...d.buildings, ...add] } : d;
  }

  lots(i: number, j: number, d: TileData): BuildingData[] {
    const S = this.data.tile, x0 = i * S, z0 = j * S;
    const r = rng(tileSeed(i, j) ^ 0x9e3779b9);
    // mapped buildings, bucketed, for overlap tests
    const B = 20, near = new Map<string, number[][]>();
    for (const b of d.buildings) {
      const bb = bbox(b.p);
      for (let gx = Math.floor(bb.minX / B); gx <= Math.floor(bb.maxX / B); gx++)
        for (let gz = Math.floor(bb.minZ / B); gz <= Math.floor(bb.maxZ / B); gz++) {
          const k = gx + "," + gz;
          const l = near.get(k);
          if (l) l.push(b.p);
          else near.set(k, [b.p]);
        }
    }
    const inBuilding = (x: number, z: number) => (near.get(Math.floor(x / B) + "," + Math.floor(z / B)) ?? []).some((p) => pointInPoly(x, z, p));
    const vertsInside = (rect: number[]) => {
      const bb = bbox(rect);
      for (let gx = Math.floor(bb.minX / B); gx <= Math.floor(bb.maxX / B); gx++)
        for (let gz = Math.floor(bb.minZ / B); gz <= Math.floor(bb.maxZ / B); gz++)
          for (const p of near.get(gx + "," + gz) ?? [])
            for (let k = 0; k < p.length; k += 2) if (pointInPoly(p[k], p[k + 1], rect)) return true;
      return false;
    };
    const inArea = (x: number, z: number) =>
      d.parks.some((a) => pointInPoly(x, z, a.p)) || d.water.some((a) => pointInPoly(x, z, a.p)) ||
      (this.areas.get(Math.floor(x / CELL) + "," + Math.floor(z / CELL)) ?? []).some(({ p, box }) => x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ && pointInPoly(x, z, p));
    const nearSpot = (x: number, z: number) => (this.spots.get(Math.floor(x / CELL) + "," + Math.floor(z / CELL)) ?? []).some((s) => Math.abs(s.x - x) < 45 && Math.abs(s.z - z) < 45);

    const out: BuildingData[] = [];
    for (let gz = 0; gz < S / STEP; gz++)
      for (let gx = 0; gx < S / STEP; gx++) {
        const cx = x0 + (gx + 0.5) * STEP, cz = z0 + (gz + 0.5) * STEP;
        const roll = r(), hRoll = r(), wRoll = r(), dRoll = r();
        if (roll > 0.9) continue; // the odd vacant plot, courtyard or building site
        if (cx >= x0 + S || cz >= z0 + S) continue;
        if (inBuilding(cx, cz)) continue;
        const pr = this.probe(cx, cz);
        if (pr.blocked || pr.dist > MAX_ROAD || inArea(cx, cz) || nearSpot(cx, cz)) continue;
        // square to the nearest street, kept inside its lattice cell so neighbours never overlap. The
        // footprint is scaled to the room the cell has at this angle, so on streets that run with the
        // lattice blocks stand shoulder to shoulder in rows, and frontage, depth and set-back all vary.
        const ux = pr.tx, uz = pr.tz, vx = -uz, vz = ux;
        const fa = 0.45 + wRoll * 0.55, fb = 0.45 + dRoll * 0.55; // frontage and depth, relative
        const ex = Math.abs(ux) * fa + Math.abs(vx) * fb, ez = Math.abs(uz) * fa + Math.abs(vz) * fb;
        const k = (STEP / 2 - 0.15) / Math.max(ex, ez);
        const a = fa * k, b = fb * k;
        // slide into whatever slack is left, towards or away from the street
        const sx = STEP / 2 - 0.15 - ex * k, sz = STEP / 2 - 0.15 - ez * k;
        const ox = (fract(roll * 7.31) * 2 - 1) * sx, oz = (fract(roll * 13.7) * 2 - 1) * sz;
        const rect: number[] = [];
        for (const [sa, sb] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) rect.push(cx + ox + ux * a * sa + vx * b * sb, cz + oz + uz * a * sa + vz * b * sb);
        let ok = true;
        for (let k = 0; k < 8 && ok; k += 2) {
          const px = rect[k], pz = rect[k + 1];
          // corners lie inside the cell, within STEP/√2 of its centre, so a roomy centre clears them without probing
          if ((pr.margin < STEP * 0.72 && this.probe(px, pz).blocked) || inBuilding(px, pz) || inArea(px, pz)) ok = false;
        }
        if (!ok || vertsInside(rect)) continue;
        const floors = hRoll < 0.15 ? 2 : hRoll < 0.85 ? 3 + Math.floor((hRoll - 0.15) * 7) : 8 + Math.floor((hRoll - 0.85) * 20);
        out.push({ h: Math.round(floors * 3.2 * 10) / 10, p: rect, k: "f" });
      }
    return out;
  }
}

const fract = (x: number) => x - Math.floor(x);

function push<T>(m: Map<string, T[]>, k: string, v: T): void {
  const l = m.get(k);
  if (l) l.push(v);
  else m.set(k, [v]);
}

const shared = new WeakMap<MapIndex, Filler>();
/** One filler per city index, shared by the 3D world and the 2D map. */
export function fillerFor(data: MapIndex): Filler {
  let f = shared.get(data);
  if (!f) shared.set(data, (f = new Filler(data)));
  return f;
}
