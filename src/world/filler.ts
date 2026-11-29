import type { BuildingData, MapIndex, TileData } from "./city";
import { centroid, pointInPoly, rng } from "./geo";
import { intrudesLandmark, landmarkOfFootprint, PLACED, type Placed } from "./landmarks";
import { bbox, tileSeed, type Box } from "./tiles";

/**
 * Infill for the city blocks OpenStreetMap leaves blank. Dhaka is built up wall to wall, but large
 * stretches of it have no mapped footprints, which reads as open dirt in a game. This places plain
 * walk-up blocks along streets wherever a lot is empty: never on a road, its footpath, a park, water, a
 * railway or a canal, never over a mapped building or on a landmark's site, and only within reach of a
 * street (open fields far from any road stay open).
 *
 * It also drops the few mapped footprints that cannot stand in the game: ones a carriageway runs
 * through (OSM and the street centrelines disagree by a lane or two in places), and ones inside the
 * walls, halls and gates of a hand-built landmark model.
 *
 * Deterministic per tile, and pure: the 3D city and the 2D map both call it on the same tile data, so
 * what you see on the map is what stands in the world.
 */

const CELL = 40; // spatial hash for line features
const STEP = 16; // lattice spacing of candidate lots
const MAX_ROAD = 48; // furthest a lot sits from a street
const FOOTPATH_MAJOR = 5.4; // carriageway edge to building line on main roads (footpath + wall)
const FOOTPATH_MINOR = 2.2;

interface Seg { ax: number; az: number; bx: number; bz: number; half: number; major: boolean; road: boolean; carriage: boolean }

const MAJOR = new Set(["motorway", "trunk", "primary", "secondary", "tertiary"]);

export class Filler {
  private readonly segs = new Map<string, Seg[]>();
  private readonly areas = new Map<string, { p: number[]; box: Box }[]>();
  private readonly spots = new Map<string, { x: number; z: number }[]>();
  private readonly sites = new Map<string, Placed[]>();
  /** Main roads at grade, whose frontage gets a continuous row of buildings. */
  private readonly mains: { p: number[]; half: number; box: Box; idx: number }[] = [];

  constructor(private readonly data: MapIndex) {
    for (const r of data.roads) {
      if (r.e?.some((y) => y > 2)) continue; // flyovers leave the ground free underneath
      this.addLine(r.p, r.w / 2, MAJOR.has(r.t.replace("_link", "")), true, r.t !== "service");
      if (MAJOR.has(r.t)) this.mains.push({ p: r.p, half: r.w / 2, box: bbox(r.p), idx: this.mains.length });
    }
    for (const r of data.rails) this.addLine(r.p, 4, false, false, false);
    for (const c of data.canals) this.addLine(c.p, (c.w ?? 8) / 2 + 2, false, false, false);
    for (const a of [...data.parks, ...data.water]) {
      const box = bbox(a.p);
      for (let cx = Math.floor(box.minX / CELL); cx <= Math.floor(box.maxX / CELL); cx++)
        for (let cz = Math.floor(box.minZ / CELL); cz <= Math.floor(box.maxZ / CELL); cz++) push(this.areas, cx + "," + cz, { p: a.p, box });
    }
    // the ground a hand-built landmark model stands on, plus its forecourt
    for (const pl of PLACED)
      for (let cx = Math.floor(pl.minX / CELL); cx <= Math.floor(pl.maxX / CELL); cx++)
        for (let cz = Math.floor(pl.minZ / CELL); cz <= Math.floor(pl.maxZ / CELL); cz++) push(this.sites, cx + "," + cz, pl);
    // and 45 m around the other named monuments and sites on the map
    for (const l of data.landmarks)
      for (let cx = Math.floor((l.x - 45) / CELL); cx <= Math.floor((l.x + 45) / CELL); cx++)
        for (let cz = Math.floor((l.z - 45) / CELL); cz <= Math.floor((l.z + 45) / CELL); cz++) push(this.spots, cx + "," + cz, l);
  }

  private addLine(p: number[], half: number, major: boolean, road: boolean, carriage: boolean): void {
    for (let i = 0; i + 3 < p.length; i += 2) {
      const s: Seg = { ax: p[i], az: p[i + 1], bx: p[i + 2], bz: p[i + 3], half, major, road, carriage };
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

  /** Line features whose clearance zones come within `pad` of the box. */
  private segsNear(minX: number, maxX: number, minZ: number, maxZ: number): Set<Seg> {
    const out = new Set<Seg>();
    for (let cx = Math.floor(minX / CELL); cx <= Math.floor(maxX / CELL); cx++)
      for (let cz = Math.floor(minZ / CELL); cz <= Math.floor(maxZ / CELL); cz++) for (const s of this.segs.get(cx + "," + cz) ?? []) out.add(s);
    return out;
  }

  /** True when the quad keeps out of every road, footpath, railway and canal clearance zone. */
  private quadClear(rect: number[]): boolean {
    const bb = bbox(rect);
    for (const s of this.segsNear(bb.minX, bb.maxX, bb.minZ, bb.maxZ)) {
      const clear = s.half + (s.road ? (s.major ? FOOTPATH_MAJOR : FOOTPATH_MINOR) : 2);
      if (segPolyDist(s.ax, s.az, s.bx, s.bz, rect) < clear) return false;
    }
    return true;
  }

  /** True when a carriageway's centreline runs through the footprint, more than a metre inside it. */
  roadThrough(poly: number[]): boolean {
    const bb = bbox(poly);
    for (const s of this.segsNear(bb.minX, bb.maxX, bb.minZ, bb.maxZ)) {
      if (!s.carriage) continue;
      const L = Math.hypot(s.bx - s.ax, s.bz - s.az), n = Math.max(1, Math.ceil(L / 0.75));
      for (let k = 0; k <= n; k++) {
        const x = s.ax + ((s.bx - s.ax) * k) / n, z = s.az + ((s.bz - s.az) * k) / n;
        if (x < bb.minX || x > bb.maxX || z < bb.minZ || z > bb.maxZ || !pointInPoly(x, z, poly)) continue;
        if (polyEdgeDist(x, z, poly) > 1) return true;
      }
    }
    return false;
  }

  /** True when a mapped footprint can stand in the game (see the class comment). */
  keeps(b: BuildingData): boolean {
    const [cx, cz] = centroid(b.p);
    if (landmarkOfFootprint(b.n, cx, cz)) return true; // drawn as the landmark model instead
    return !this.roadThrough(b.p) && !intrudesLandmark(b.p);
  }

  /** The tile's own buildings, less the ones that cannot stand, plus infill for its empty lots. */
  extend(i: number, j: number, d: TileData): TileData {
    const kept = d.buildings.filter((b) => this.keeps(b));
    const base = kept.length === d.buildings.length ? d : { ...d, buildings: kept };
    const add = this.lots(i, j, base);
    return add.length ? { ...base, buildings: [...base.buildings, ...add] } : base;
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
    const onSite = (rect: number[]) => {
      const bb = bbox(rect), seen = new Set<Placed>();
      for (let cx = Math.floor(bb.minX / CELL); cx <= Math.floor(bb.maxX / CELL); cx++)
        for (let cz = Math.floor(bb.minZ / CELL); cz <= Math.floor(bb.maxZ / CELL); cz++)
          for (const pl of this.sites.get(cx + "," + cz) ?? []) {
            if (seen.has(pl)) continue;
            seen.add(pl);
            if (quadsOverlap(rect, pl.quad)) return true;
          }
      return false;
    };

    const out: BuildingData[] = [];
    // the whole lot, not just its corners, has to keep off roads (a lane can pass between two corners)
    const rectOk = (rect: number[], margin = 0) => {
      for (let k = 0; k < 8; k += 2) if (inBuilding(rect[k], rect[k + 1]) || inArea(rect[k], rect[k + 1])) return false;
      if (margin < STEP * 0.72 && !this.quadClear(rect)) return false;
      return !vertsInside(rect) && !onSite(rect);
    };

    // 1. main-road frontage: a near-continuous row of shophouses right behind the footpath, the way
    //    Dhaka's arterials look, instead of lattice lots that can stand back up to a cell's width
    const front: number[][] = [];
    const fnear = new Map<string, number[][]>();
    const hitsFront = (rect: number[]) => {
      const bb = bbox(rect);
      for (let gx = Math.floor(bb.minX / B); gx <= Math.floor(bb.maxX / B); gx++)
        for (let gz = Math.floor(bb.minZ / B); gz <= Math.floor(bb.maxZ / B); gz++)
          for (const o of fnear.get(gx + "," + gz) ?? []) if (quadsOverlap(rect, o)) return true;
      return false;
    };
    const addFront = (rect: number[], h: number) => {
      front.push(rect);
      const bb = bbox(rect);
      for (let gx = Math.floor(bb.minX / B); gx <= Math.floor(bb.maxX / B); gx++)
        for (let gz = Math.floor(bb.minZ / B); gz <= Math.floor(bb.maxZ / B); gz++) push(fnear, gx + "," + gz, rect);
      out.push({ h, p: rect, k: "f" });
    };
    for (const m of this.mains) {
      if (m.box.maxX < x0 - 20 || m.box.minX > x0 + S + 20 || m.box.maxZ < z0 - 20 || m.box.minZ > z0 + S + 20) continue;
      const p = m.p;
      let along = 0;
      for (let q = 0; q + 3 < p.length; q += 2) {
        const ax = p[q], az = p[q + 1], dx = p[q + 2] - ax, dz = p[q + 3] - az, L = Math.hypot(dx, dz);
        const reach = m.half + FOOTPATH_MAJOR + 20; // a lot never reaches further than this from the road
        if (L < 1 || Math.max(ax, ax + dx) < x0 - reach || Math.min(ax, ax + dx) > x0 + S + reach ||
          Math.max(az, az + dz) < z0 - reach || Math.min(az, az + dz) > z0 + S + reach) { along += L; continue; }
        const ux = dx / L, uz = dz / L;
        // lots are laid out on a road-wide grid of 4 m slots so tiles agree on where they start
        let s0 = Math.ceil(along / 4) * 4 - along;
        for (; s0 < L; s0 += 4) {
          const slot = Math.round((along + s0) / 4);
          for (const side of [1, -1]) {
            const rr = rng(((m.idx * 73856093) ^ (slot * 19349663) ^ (side > 0 ? 83492791 : 2654435761)) >>> 0);
            if (rr() > 0.62) continue; // not every slot starts a lot; the rest is gaps and gullies
            const w = 6 + rr() * 8, depth = 9 + rr() * 9;
            if (s0 + w > L) continue;
            const nx = -uz * side, nz = ux * side; // away from the road
            const off = m.half + FOOTPATH_MAJOR + 0.3;
            const fx = ax + ux * s0 + nx * off, fz = az + uz * s0 + nz * off;
            const rect = [fx, fz, fx + ux * w, fz + uz * w, fx + ux * w + nx * depth, fz + uz * w + nz * depth, fx + nx * depth, fz + nz * depth];
            const [cx, cz] = [(rect[0] + rect[4]) / 2, (rect[1] + rect[5]) / 2];
            const bb = bbox(rect);
            if (bb.minX < x0 || bb.maxX >= x0 + S || bb.minZ < z0 || bb.maxZ >= z0 + S) continue; // whole lot in this tile
            if (inBuilding(cx, cz) || nearSpot(cx, cz) || !rectOk(rect) || hitsFront(rect)) continue;
            const hr = rr();
            const floors = hr < 0.1 ? 2 : hr < 0.8 ? 3 + Math.floor((hr - 0.1) * 8) : 9 + Math.floor((hr - 0.8) * 25);
            addFront(rect, Math.round(floors * 3.2 * 10) / 10);
          }
        }
        along += L;
      }
    }

    // 2. lattice infill behind and between the streets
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
        // corners lie inside the cell, within STEP/√2 of its centre, so a roomy centre clears them without probing
        if (!rectOk(rect, pr.margin) || (front.length && hitsFront(rect))) continue;
        const floors = hRoll < 0.15 ? 2 : hRoll < 0.85 ? 3 + Math.floor((hRoll - 0.15) * 7) : 8 + Math.floor((hRoll - 0.85) * 20);
        out.push({ h: Math.round(floors * 3.2 * 10) / 10, p: rect, k: "f" });
      }
    return out;
  }
}

const fract = (x: number) => x - Math.floor(x);

/** Distance from (x,z) to segment a-b. */
function pointSegDist(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

/** Distance from a point inside a polygon to its nearest edge. */
function polyEdgeDist(x: number, z: number, p: number[]): number {
  let d = Infinity;
  for (let k = 0; k < p.length; k += 2) {
    const q = (k + 2) % p.length;
    d = Math.min(d, pointSegDist(x, z, p[k], p[k + 1], p[q], p[q + 1]));
  }
  return d;
}

function segsCross(ax: number, az: number, bx: number, bz: number, cx: number, cz: number, dx: number, dz: number): boolean {
  const o = (px: number, pz: number, qx: number, qz: number, rx: number, rz: number) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
  const d1 = o(cx, cz, dx, dz, ax, az), d2 = o(cx, cz, dx, dz, bx, bz), d3 = o(ax, az, bx, bz, cx, cz), d4 = o(ax, az, bx, bz, dx, dz);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/** Distance between segment a-b and a polygon (0 when the segment touches or enters it). */
function segPolyDist(ax: number, az: number, bx: number, bz: number, p: number[]): number {
  if (pointInPoly(ax, az, p) || pointInPoly(bx, bz, p)) return 0;
  let d = Infinity;
  for (let k = 0; k < p.length; k += 2) {
    const q = (k + 2) % p.length;
    if (segsCross(ax, az, bx, bz, p[k], p[k + 1], p[q], p[q + 1])) return 0;
    d = Math.min(d, pointSegDist(p[k], p[k + 1], ax, az, bx, bz), pointSegDist(ax, az, p[k], p[k + 1], p[q], p[q + 1]), pointSegDist(bx, bz, p[k], p[k + 1], p[q], p[q + 1]));
  }
  return d;
}

/** Separating-axis test for two convex quads given as [x,z] x4 (touching does not count). */
function quadsOverlap(a: number[], b: number[]): boolean {
  for (const P of [a, b])
    for (let i = 0; i < 8; i += 2) {
      const j = (i + 2) % 8, ax = -(P[j + 1] - P[i + 1]), az = P[j] - P[i];
      let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
      for (let k = 0; k < 8; k += 2) {
        const pa = a[k] * ax + a[k + 1] * az, pb = b[k] * ax + b[k + 1] * az;
        a0 = Math.min(a0, pa); a1 = Math.max(a1, pa); b0 = Math.min(b0, pb); b1 = Math.max(b1, pb);
      }
      const eps = 1e-6 * (Math.abs(ax) + Math.abs(az));
      if (a1 <= b0 + eps || b1 <= a0 + eps) return false;
    }
  return true;
}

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
