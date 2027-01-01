import type { MapIndex, TileData } from "../world/city";
import { fillerFor } from "../world/filler";
import { DISTRICTS } from "../world/places";
import { bbox, cellsOf, tileKey, type Box } from "../world/tiles";
import { BN_FONT } from "../world/textures";

export interface Blip {
  x: number;
  z: number;
  kind: "mission" | "hideout" | "garage" | "race" | "police" | "waypoint" | "target" | "vehicle" | "start";
  label?: string;
}

/*
 * Aerial "atlas" rendering of the real Dhaka data, in three levels of detail:
 *  - overview: the whole city in one small image (built once),
 *  - mid: 1600 m cells, roads + water + parks + a building texture from per-tile building counts,
 *  - detail: 400 m cells (one per baked world tile) with every building footprint, roof colour and shadow.
 * Detail cells fetch their world tiles themselves, so the whole map is detailed, not only where the
 * player has been. Cells are rendered once into canvases and reused, so frames only blit images.
 */
const PX = 0.8; // map px per metre (the unit drawMini/drawFull scale against)
const CELL = 400; // detail cell = baked world tile (MapIndex.tile)
const CELL_PX = CELL * PX;
const MID = 1600;
const MID_K = 0.3;
const MID_PX = MID * MID_K;
const OVERVIEW_PX = 0.12;
const DETAIL_ABOVE = 0.62; // screen px per metre where detail cells take over
const MID_ABOVE = 0.2;
const MAX_CELLS = 90;
const MAX_MID = 28;
const SUN: [number, number] = [0.55, 0.83]; // shadow direction in the x/z plane (light from the north-west)

// ---------------------------------------------------------------- palette
const LAND = "#a19f7f";
const URBAN: [number, number, number] = [178, 170, 156];
const WATER = "#3d6670";
const WATER_DEEP = "#30565f";
const SHORE = "#b0a88e";
const PARK = "#5e7a3b";
const CANOPY = ["#46652a", "#517233", "#3c5a24", "#5b7d38"];
// mostly weathered concrete, some brick, rusted tin and the odd blue tarp or painted roof
const ROOFS = [
  "#d2cdc3", "#c3bcb0", "#b2aa9c", "#dcd7cd", "#a39b8e", "#cac3b5", "#bdb4a4", "#c8c2b6", "#b9b2a5", "#d6d0c4",
  "#aea596", "#c1b9a9", "#e2ddd2", "#9d958a", "#b06c4d", "#9a7a62", "#8f5c45", "#7f8c90", "#c9b99a", "#6f8796",
];
const ROAD_FILL: Record<string, string> = {
  motorway: "#3b3a3a", trunk: "#3f3e3d", primary: "#454443", secondary: "#4b4a48", tertiary: "#53514e",
  residential: "#5e5b57", unclassified: "#5e5b57", living_street: "#67635d", service: "#76716a",
};
const ROAD_SCALE: Record<string, number> = {
  motorway: 1.25, trunk: 1.2, primary: 1.15, secondary: 1.1, tertiary: 1.05, residential: 1, unclassified: 1, living_street: 1, service: 0.9,
};
const KERB = "#cfc8b8";
const ORDER = ["service", "living_street", "residential", "unclassified", "tertiary", "secondary", "primary", "trunk", "motorway"];
const base = (t: string) => t.replace("_link", "");
const rank = (t: string) => ORDER.indexOf(base(t));

interface AreaRef {
  p: number[];
  kind: "park" | "water" | "canal";
  w: number;
}
interface Grid {
  roads: Map<string, number[]>;
  areas: Map<string, AreaRef[]>;
  rails: Map<string, number[]>;
}
interface RoadLabel {
  box: Box;
  text: string;
  rank: number;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export class CityMap {
  readonly minX: number;
  readonly minZ: number;
  readonly w: number;
  readonly h: number;
  private readonly overview: HTMLCanvasElement;
  private readonly density: HTMLCanvasElement;
  private readonly dens0: [number, number];
  private readonly grain: CanvasPattern;
  private readonly cells = new Map<string, HTMLCanvasElement>();
  private readonly mids = new Map<string, HTMLCanvasElement>();
  private readonly fine: Grid;
  private readonly coarse: Grid;
  private readonly tileAreas = new Map<string, AreaRef[]>();
  private readonly bldgCells = new Map<string, Footprint[]>();
  private readonly requested = new Set<string>();
  private readonly tileBldgs = new Map<string, Footprint[]>();
  private readonly loaded = new Set<string>();
  private readonly midDone = new Set<string>();
  private inflight = 0;
  /** Cache sizes, raised to whatever is on screen at once so cells in view are never evicted. */
  private cellCap = MAX_CELLS;
  private midCap = MAX_MID;
  private readonly labels: { x: number; z: number; en: string; bn: string; tier: number }[] = [];
  private readonly roadLabels: RoadLabel[] = [];

  constructor(readonly data: MapIndex, private readonly tileBase = "") {
    const { minX, maxX, minZ, maxZ } = data.bounds;
    this.minX = minX - 60;
    this.minZ = minZ - 60;
    this.w = Math.ceil((maxX - minX + 120) * PX);
    this.h = Math.ceil((maxZ - minZ + 120) * PX);

    this.fine = this.index(CELL);
    this.coarse = this.index(MID);

    for (const p of data.places) if (p.k !== "village") this.labels.push({ x: p.x, z: p.z, en: p.n, bn: p.bn, tier: p.k === "suburb" || p.k === "town" ? 0 : 1 });
    for (const d of DISTRICTS) this.labels.push({ ...d, tier: 1 });
    for (const l of data.landmarks) this.labels.push({ x: l.x, z: l.z, en: l.n, bn: l.bn, tier: 2 });
    this.collectRoadLabels();

    // Urban density: one pixel per world tile, from the building counts in the index; drawn smoothed
    // it tints built-up land grey and fields green-brown, the same way at every zoom level.
    let i0 = Infinity, j0 = Infinity, i1 = -Infinity, j1 = -Infinity;
    for (const key of Object.keys(data.tiles)) {
      const [i, j] = key.split("_").map(Number);
      i0 = Math.min(i0, i); j0 = Math.min(j0, j); i1 = Math.max(i1, i); j1 = Math.max(j1, j);
    }
    if (!isFinite(i0)) i0 = j0 = i1 = j1 = 0;
    this.dens0 = [i0 - 1, j0 - 1];
    this.density = document.createElement("canvas");
    this.density.width = i1 - i0 + 3;
    this.density.height = j1 - j0 + 3;
    const dctx = this.density.getContext("2d")!;
    const img = dctx.createImageData(this.density.width, this.density.height);
    for (const [key, n] of Object.entries(data.tiles)) {
      const [i, j] = key.split("_").map(Number);
      const o = ((j - this.dens0[1]) * this.density.width + (i - this.dens0[0])) * 4;
      img.data[o] = URBAN[0];
      img.data[o + 1] = URBAN[1];
      img.data[o + 2] = URBAN[2];
      img.data[o + 3] = Math.round(255 * Math.min(1, Math.sqrt(n / 700)) * 0.95);
    }
    dctx.putImageData(img, 0, 0);

    this.grain = makeGrain();

    this.overview = document.createElement("canvas");
    this.overview.width = Math.ceil((this.w / PX) * OVERVIEW_PX);
    this.overview.height = Math.ceil((this.h / PX) * OVERVIEW_PX);
    const octx = this.overview.getContext("2d")!;
    const W = this.overview.width / OVERVIEW_PX, H = this.overview.height / OVERVIEW_PX;
    octx.setTransform(OVERVIEW_PX, 0, 0, OVERVIEW_PX, -this.minX * OVERVIEW_PX, -this.minZ * OVERVIEW_PX);
    const all = (m: Map<string, number[]>) => [...new Set([...m.values()].flat())];
    const areas: AreaRef[] = [
      ...data.parks.map((a) => ({ p: a.p, kind: "park" as const, w: 0 })),
      ...data.water.map((a) => ({ p: a.p, kind: "water" as const, w: 0 })),
      ...data.canals.map((c) => ({ p: c.p, kind: "canal" as const, w: c.w ?? 6 })),
    ];
    const roads = all(this.coarse.roads).sort((a, b) => rank(data.roads[a].t) - rank(data.roads[b].t));
    this.render(octx, OVERVIEW_PX, this.minX, this.minZ, W, H, areas, roads, all(this.coarse.rails), null);
  }

  toPx(x: number, z: number): [number, number] {
    return [(x - this.minX) * PX, (z - this.minZ) * PX];
  }

  get centre(): { x: number; z: number } {
    const b = this.data.bounds;
    return { x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 };
  }

  private index(size: number): Grid {
    const g: Grid = { roads: new Map(), areas: new Map(), rails: new Map() };
    const d = this.data;
    const order = d.roads.map((_, i) => i).sort((a, b) => rank(d.roads[a].t) - rank(d.roads[b].t));
    for (const i of order) for (const k of cellsOf(pad(bbox(d.roads[i].p), 14), size)) push(g.roads, k, i);
    d.rails.forEach((r, i) => {
      if (r.t === "proposed" || r.t === "station" || r.p.length < 4) return;
      for (const k of cellsOf(pad(bbox(r.p), 8), size)) push(g.rails, k, i);
    });
    for (const a of d.parks) for (const k of cellsOf(bbox(a.p), size)) push(g.areas, k, { p: a.p, kind: "park", w: 0 });
    for (const a of d.water) for (const k of cellsOf(pad(bbox(a.p), 8), size)) push(g.areas, k, { p: a.p, kind: "water", w: 0 });
    for (const c of d.canals) for (const k of cellsOf(pad(bbox(c.p), 12), size)) push(g.areas, k, { p: c.p, kind: "canal", w: c.w ?? 6 });
    return g;
  }

  private collectRoadLabels(): void {
    const seen = new Set<string>();
    this.data.roads.forEach((r) => {
      const rk = rank(r.t);
      const text = r.n || r.bn;
      if (!text || rk < 2 || r.p.length < 4) return;
      let best = 0, bi = 0;
      for (let i = 0; i + 3 < r.p.length; i += 2) {
        const l = Math.hypot(r.p[i + 2] - r.p[i], r.p[i + 3] - r.p[i + 1]);
        if (l > best) { best = l; bi = i; }
      }
      if (best < 45) return;
      // one label per name per ~600 m neighbourhood is plenty
      const mx = (r.p[bi] + r.p[bi + 2]) / 2, mz = (r.p[bi + 1] + r.p[bi + 3]) / 2;
      const key = `${text}|${Math.round(mx / 600)}|${Math.round(mz / 600)}`;
      if (seen.has(key)) return;
      seen.add(key);
      this.roadLabels.push({ box: bbox(r.p), text, rank: rk, x0: r.p[bi], z0: r.p[bi + 1], x1: r.p[bi + 2], z1: r.p[bi + 3] });
    });
    this.roadLabels.sort((a, b) => b.rank - a.rank);
  }

  // ---------------------------------------------------------------- tile fetching
  private want(i: number, j: number): void {
    const key = tileKey(i, j);
    if (this.requested.has(key) || !(key in this.data.tiles) || this.inflight >= 8) return;
    this.requested.add(key);
    this.inflight++;
    fetch(`${this.tileBase}t/${key}.json`)
      .then((r) => r.json() as Promise<TileData>)
      .then((t) => {
        const [i, j] = key.split("_").map(Number);
        this.addTile(key, fillerFor(this.data).extend(i, j, t));
      })
      .catch(() => this.requested.delete(key))
      .finally(() => this.inflight--);
  }

  private addTile(key: string, t: TileData): void {
    const touched = new Set<string>();
    const own: Footprint[] = [];
    this.tileBldgs.set(key, own);
    this.loaded.add(key);
    for (const b of t.buildings) {
      if (b.p.length < 6) continue;
      const p: Footprint = Object.assign(b.p.slice(), { h: b.h });
      own.push(p);
      for (const k of cellsOf(pad(bbox(b.p), Math.min(b.h, 70) * 0.32), CELL)) {
        push(this.bldgCells, k, p);
        touched.add(k);
      }
    }
    for (const a of t.parks) for (const k of cellsOf(bbox(a.p), CELL)) { push(this.tileAreas, k, { p: a.p, kind: "park", w: 0 }); touched.add(k); }
    for (const a of t.water) for (const k of cellsOf(pad(bbox(a.p), 8), CELL)) { push(this.tileAreas, k, { p: a.p, kind: "water", w: 0 }); touched.add(k); }
    for (const k of touched) this.cells.delete(k);
  }

  // ---------------------------------------------------------------- rendering
  private trace(ctx: CanvasRenderingContext2D | Path2D, p: number[]): void {
    ctx.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
  }

  private line(ctx: CanvasRenderingContext2D, p: number[]): void {
    ctx.beginPath();
    this.trace(ctx, p);
  }

  /**
   * Draw world rect [x0, x0+W] x [z0, z0+H] into ctx, which is already scaled to k px per metre.
   * bldgs = real footprints (detail level) or null for the building-count texture.
   */
  private render(
    ctx: CanvasRenderingContext2D, k: number, x0: number, z0: number, W: number, H: number,
    areas: AreaRef[], roads: number[], rails: number[], bldgs: Footprint[] | null,
  ): void {
    const detail = bldgs !== null;
    ctx.lineCap = ctx.lineJoin = "round";

    // ground
    ctx.fillStyle = LAND;
    ctx.fillRect(x0, z0, W, H);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.density, this.dens0[0] * CELL - CELL / 2, this.dens0[1] * CELL - CELL / 2, this.density.width * CELL, this.density.height * CELL);
    this.grain.setTransform(new DOMMatrix().scale(1.6 / k));
    ctx.fillStyle = this.grain;
    ctx.fillRect(x0, z0, W, H);

    if (!detail) this.speckle(ctx, k, x0, z0, W, H);

    // canal banks, parks, water
    ctx.strokeStyle = SHORE;
    for (const a of areas) {
      if (a.kind !== "canal") continue;
      ctx.lineWidth = Math.max(3 / k, a.w + 6);
      this.line(ctx, a.p);
      ctx.stroke();
    }
    for (const a of areas) {
      if (a.kind !== "park") continue;
      ctx.fillStyle = PARK;
      this.line(ctx, a.p);
      ctx.fill();
      if (detail) this.canopy(ctx, a.p);
    }
    ctx.strokeStyle = SHORE;
    ctx.lineWidth = Math.max(2 / k, 9);
    for (const a of areas) {
      if (a.kind !== "water") continue;
      this.line(ctx, a.p);
      ctx.closePath();
      ctx.stroke();
    }
    for (const a of areas) {
      if (a.kind !== "water") continue;
      const b = bbox(a.p);
      const g = ctx.createLinearGradient(b.minX, b.minZ, b.maxX, b.maxZ);
      g.addColorStop(0, WATER);
      g.addColorStop(0.5, WATER_DEEP);
      g.addColorStop(1, WATER);
      ctx.fillStyle = g;
      this.line(ctx, a.p);
      ctx.fill();
    }
    ctx.strokeStyle = WATER;
    for (const a of areas) {
      if (a.kind !== "canal") continue;
      ctx.lineWidth = Math.max(1.6 / k, a.w);
      this.line(ctx, a.p);
      ctx.stroke();
    }

    if (bldgs) this.buildings(ctx, k, bldgs);

    // railways: ballast, rails, sleepers
    const RL = this.data.rails;
    if (rails.length) {
      ctx.strokeStyle = "#8a7f72";
      ctx.lineWidth = Math.max(2.2 / k, 7);
      for (const i of rails) { this.line(ctx, RL[i].p); ctx.stroke(); }
      ctx.strokeStyle = "#3a3632";
      ctx.lineWidth = Math.max(1 / k, 2.2);
      for (const i of rails) { this.line(ctx, RL[i].p); ctx.stroke(); }
      if (k >= 0.5) {
        ctx.strokeStyle = "#5b524a";
        ctx.lineWidth = 6;
        ctx.lineCap = "butt";
        ctx.setLineDash([1.2, 2.4]);
        for (const i of rails) { this.line(ctx, RL[i].p); ctx.stroke(); }
        ctx.setLineDash([]);
        ctx.lineCap = "round";
      }
    }

    // roads: kerbs/pavements, asphalt, bridges on top, lane markings
    const R = this.data.roads;
    const casing = k >= 0.25;
    const width = (i: number) => Math.max((casing ? 1.6 : 1.1) / k, R[i].w * (ROAD_SCALE[base(R[i].t)] ?? 1));
    const ground = roads.filter((i) => !R[i].b);
    const bridges = roads.filter((i) => R[i].b);
    const pass = (list: number[], kerb: string) => {
      if (casing) {
        ctx.strokeStyle = kerb;
        for (const i of list) {
          ctx.lineWidth = width(i) + Math.max(1.4 / k, rank(R[i].t) >= 4 ? 4 : 2.4);
          this.line(ctx, R[i].p);
          ctx.stroke();
        }
      }
      for (const i of list) {
        const rk = rank(R[i].t);
        ctx.strokeStyle = casing ? ROAD_FILL[base(R[i].t)] ?? "#5e5b57" : rk >= 5 ? "#ece3c9" : `rgba(235,229,214,${rk >= 3 ? 0.75 : 0.42})`;
        ctx.lineWidth = width(i);
        this.line(ctx, R[i].p);
        ctx.stroke();
      }
    };
    pass(ground, KERB);
    if (bridges.length) {
      if (casing) {
        ctx.strokeStyle = "rgba(0,0,0,.28)";
        for (const i of bridges) {
          ctx.lineWidth = width(i) + 8;
          ctx.save();
          ctx.translate(SUN[0] * 5, SUN[1] * 5);
          this.line(ctx, R[i].p);
          ctx.stroke();
          ctx.restore();
        }
      }
      pass(bridges, "#9a958b");
    }
    if (k >= 0.5) {
      ctx.lineCap = "butt";
      for (const i of roads) {
        const rk = rank(R[i].t);
        if (rk < 4) continue;
        ctx.strokeStyle = rk >= 7 ? "rgba(236,196,80,.8)" : "rgba(240,236,226,.55)";
        ctx.lineWidth = rk >= 7 ? 0.5 : 0.35;
        ctx.setLineDash(rk >= 7 ? [] : [4, 5]);
        this.line(ctx, R[i].p);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.lineCap = "round";
    }
  }

  /** Building texture for zoomed-out levels: one small roof per counted building, deterministic per tile. */
  private speckle(ctx: CanvasRenderingContext2D, k: number, x0: number, z0: number, W: number, H: number): void {
    const cw = Math.ceil(W * k), ch = Math.ceil(H * k);
    const tmp = document.createElement("canvas");
    tmp.width = cw;
    tmp.height = ch;
    const tctx = tmp.getContext("2d")!;
    const img = tctx.createImageData(cw, ch);
    const d = img.data;
    // muted towards the urban grey: at this size single roofs read as texture, not confetti
    const roofs = ROOFS.map(hexRgb).map((c) => c.map((v, n) => v * 0.45 + URBAN[n] * 0.55) as [number, number, number]);
    const sz = Math.max(1, Math.round(10 * k));
    for (let j = Math.floor(z0 / CELL); j <= Math.floor((z0 + H) / CELL); j++) {
      for (let i = Math.floor(x0 / CELL); i <= Math.floor((x0 + W) / CELL); i++) {
        const n = this.data.tiles[tileKey(i, j)];
        if (!n) continue;
        const rnd = mulberry(i * 7919 + j * 104729);
        const count = Math.min(n, Math.round(((CELL * k) ** 2 / (sz * sz)) * 0.55));
        for (let c = 0; c < count; c++) {
          const px = Math.floor(((i + rnd()) * CELL - x0) * k), py = Math.floor(((j + rnd()) * CELL - z0) * k);
          const col = roofs[Math.floor(rnd() * roofs.length)];
          const s = sz + (rnd() < 0.3 ? 1 : 0);
          const shade = 0.82 + rnd() * 0.25;
          for (let y = py; y < py + s; y++) {
            if (y < 0 || y >= ch) continue;
            for (let x = px; x < px + s; x++) {
              if (x < 0 || x >= cw) continue;
              const o = (y * cw + x) * 4;
              d[o] = col[0] * shade;
              d[o + 1] = col[1] * shade;
              d[o + 2] = col[2] * shade;
              d[o + 3] = 235;
            }
          }
        }
      }
    }
    tctx.putImageData(img, 0, 0);
    ctx.drawImage(tmp, x0, z0, cw / k, ch / k);
  }

  /** Tree crowns inside a park polygon. */
  private canopy(ctx: CanvasRenderingContext2D, p: number[]): void {
    const b = bbox(p);
    const area = (b.maxX - b.minX) * (b.maxZ - b.minZ);
    const n = Math.min(900, Math.round(area / 70));
    const rnd = mulberry(Math.round(p[0] * 13 + p[1] * 7));
    ctx.save();
    this.line(ctx, p);
    ctx.clip();
    const crowns: [number, number, number, string][] = [];
    for (let i = 0; i < n; i++) {
      crowns.push([b.minX + rnd() * (b.maxX - b.minX), b.minZ + rnd() * (b.maxZ - b.minZ), 2.5 + rnd() * 3.5, CANOPY[Math.floor(rnd() * CANOPY.length)]]);
    }
    ctx.fillStyle = "rgba(20,30,10,.35)";
    for (const [x, z, r] of crowns) {
      ctx.beginPath();
      ctx.arc(x + SUN[0] * r * 0.6, z + SUN[1] * r * 0.6, r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const [x, z, r, c] of crowns) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(x, z, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Footprints with cast shadows (extruded by height), varied roof colours and a dark edge. */
  private buildings(ctx: CanvasRenderingContext2D, k: number, list: Footprint[]): void {
    const shadow = new Path2D();
    for (const p of list) {
      const h = Math.min(p.h, 70);
      const dx = SUN[0] * h * 0.32, dz = SUN[1] * h * 0.32;
      const n = p.length;
      const ccw = signedArea(p) > 0;
      for (let i = 0; i < n; i += 2) {
        const ax = p[i], az = p[i + 1], bx = p[(i + 2) % n], bz = p[(i + 3) % n];
        // every sub-path gets the same winding, so a nonzero fill unions them without holes
        let q = [ax, az, bx, bz, bx + dx, bz + dz, ax + dx, az + dz];
        if (signedArea(q) > 0 !== ccw) q = [ax, az, ax + dx, az + dz, bx + dx, bz + dz, bx, bz];
        this.trace(shadow, q);
        shadow.closePath();
      }
    }
    ctx.fillStyle = "rgba(38,34,28,.42)";
    ctx.fill(shadow, "nonzero");

    const byColour = ROOFS.map(() => new Path2D());
    const edges = new Path2D();
    for (const p of list) {
      const c = Math.imul(Math.abs(Math.round(p[0] * 31 + p[1] * 17)), 2654435761) >>> 0;
      const path = byColour[c % ROOFS.length];
      this.trace(path, p);
      path.closePath();
      this.trace(edges, p);
      edges.closePath();
    }
    byColour.forEach((path, i) => {
      ctx.fillStyle = ROOFS[i];
      ctx.fill(path);
    });
    ctx.strokeStyle = "rgba(60,52,44,.55)";
    ctx.lineWidth = Math.max(0.7 / k, 0.6);
    ctx.stroke(edges);
  }

  private cell(i: number, j: number): HTMLCanvasElement {
    const key = tileKey(i, j);
    let c = this.cells.get(key);
    if (c) {
      this.cells.delete(key);
      this.cells.set(key, c);
      return c;
    }
    c = document.createElement("canvas");
    c.width = c.height = CELL_PX;
    const ctx = c.getContext("2d")!;
    ctx.setTransform(PX, 0, 0, PX, -i * CELL * PX, -j * CELL * PX);
    const areas = [...(this.fine.areas.get(key) ?? []), ...(this.tileAreas.get(key) ?? [])];
    this.render(ctx, PX, i * CELL, j * CELL, CELL, CELL, areas, this.fine.roads.get(key) ?? [], this.fine.rails.get(key) ?? [], this.bldgCells.get(key) ?? []);
    this.cells.set(key, c);
    while (this.cells.size > this.cellCap) this.cells.delete(this.cells.keys().next().value!);
    return c;
  }

  private mid(i: number, j: number): HTMLCanvasElement {
    const key = tileKey(i, j);
    let c = this.mids.get(key);
    if (c) {
      this.mids.delete(key);
      this.mids.set(key, c);
      return c;
    }
    c = document.createElement("canvas");
    c.width = c.height = MID_PX;
    const ctx = c.getContext("2d")!;
    ctx.setTransform(MID_K, 0, 0, MID_K, -i * MID * MID_K, -j * MID * MID_K);
    // real footprints once every world tile under this cell has arrived; the building-count texture until then
    const done = this.midComplete(i, j);
    const bldgs = done ? this.midTiles(i, j).flatMap((t) => this.tileBldgs.get(t) ?? []) : null;
    this.render(ctx, MID_K, i * MID, j * MID, MID, MID, this.coarse.areas.get(key) ?? [], this.coarse.roads.get(key) ?? [], this.coarse.rails.get(key) ?? [], bldgs);
    if (done) this.midDone.add(key);
    this.mids.set(key, c);
    while (this.mids.size > this.midCap) {
      const old = this.mids.keys().next().value!;
      this.mids.delete(old);
      this.midDone.delete(old);
    }
    return c;
  }

  private midTiles(i: number, j: number): string[] {
    const n = MID / CELL, out: string[] = [];
    for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) out.push(tileKey(i * n + a, j * n + b));
    return out;
  }

  private midComplete(i: number, j: number): boolean {
    return this.midTiles(i, j).every((t) => !(t in this.data.tiles) || this.loaded.has(t));
  }

  /** Paint world rect [x0,x1]x[z0,z1] into ctx (set up in map px); pxPerM picks the level of detail. */
  private paint(ctx: CanvasRenderingContext2D, x0: number, z0: number, x1: number, z1: number, pxPerM: number, budget: number): void {
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.overview, 0, 0, this.w, this.h);
    if (pxPerM < MID_ABOVE) return;
    const detail = pxPerM >= DETAIL_ABOVE;
    const size = detail ? CELL : MID;
    const have = detail ? this.cells : this.mids;
    const visible = (Math.floor(x1 / size) - Math.floor(x0 / size) + 1) * (Math.floor(z1 / size) - Math.floor(z0 / size) + 1);
    if (detail) this.cellCap = Math.max(MAX_CELLS, visible + 12);
    else this.midCap = Math.max(MAX_MID, visible + 6);
    // fetch world tiles for what is on screen, nearest the middle first
    const want: [number, number][] = [];
    for (let j = Math.floor(z0 / size); j <= Math.floor(z1 / size); j++) {
      for (let i = Math.floor(x0 / size); i <= Math.floor(x1 / size); i++) {
        const n = size / CELL, pad = detail ? 1 : 0;
        for (let b = -pad; b < n + pad; b++) for (let a = -pad; a < n + pad; a++) want.push([i * n + a, j * n + b]);
      }
    }
    const cx = (x0 + x1) / 2 / CELL - 0.5, cz = (z0 + z1) / 2 / CELL - 0.5;
    want.sort((p, q) => Math.hypot(p[0] - cx, p[1] - cz) - Math.hypot(q[0] - cx, q[1] - cz));
    for (const [i, j] of want) {
      if (this.inflight >= 8) break;
      this.want(i, j);
    }
    let fresh = 0;
    for (let j = Math.floor(z0 / size); j <= Math.floor(z1 / size); j++) {
      for (let i = Math.floor(x0 / size); i <= Math.floor(x1 / size); i++) {
        const [dx, dy] = this.toPx(i * size, j * size);
        const key = tileKey(i, j);
        let ready = have.has(key);
        if (ready && !detail && !this.midDone.has(key) && this.midComplete(i, j)) {
          // its tiles have all arrived: redraw with real buildings when the budget allows, else keep the old one
          if (fresh < budget) {
            this.mids.delete(key);
            ready = false;
          }
        }
        if (!ready && fresh >= budget) {
          // not rendered yet: a mid cell, if one exists, is a far better stand-in than the overview
          if (detail) {
            const m = this.mids.get(tileKey(Math.floor((i * CELL) / MID), Math.floor((j * CELL) / MID)));
            if (m) {
              const ox = (((i * CELL) % MID) + MID) % MID, oz = (((j * CELL) % MID) + MID) % MID;
              ctx.drawImage(m, ox * MID_K, oz * MID_K, CELL * MID_K, CELL * MID_K, dx, dy, CELL_PX + 0.5, CELL_PX + 0.5);
            }
          }
          continue;
        }
        if (!ready) fresh++;
        const img = detail ? this.cell(i, j) : this.mid(i, j);
        ctx.drawImage(img, dx, dy, size * PX + 0.5, size * PX + 0.5);
      }
    }
  }

  private route(ctx: CanvasRenderingContext2D, route: number[] | null, lw: number): void {
    if (!route || route.length < 4) return;
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath();
    for (let i = 0; i < route.length; i += 2) {
      const [rx, ry] = this.toPx(route[i], route[i + 1]);
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.strokeStyle = "rgba(40,10,60,.75)";
    ctx.lineWidth = lw * 1.6;
    ctx.stroke();
    ctx.strokeStyle = "#c86bff";
    ctx.lineWidth = lw;
    ctx.stroke();
  }

  /**
   * Rectangular radar centred on (x,z), rotating with the camera. heading: camera yaw (0 = looking
   * -z / north). metres: how far ahead is visible. The canvas may be any size; it is 220 CSS px wide.
   */
  drawMini(ctx: CanvasRenderingContext2D, x: number, z: number, heading: number, metres: number, blips: Blip[], route: number[] | null, t: number): void {
    const W = ctx.canvas.width, H = ctx.canvas.height;
    const ui = W / 220; // canvas px per CSS px
    const s = (H * 0.72) / metres / PX;
    const oy = H * 0.16;
    ctx.save();
    ctx.fillStyle = LAND;
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, H / 2 + oy);
    ctx.rotate(heading);
    ctx.scale(s, s);
    const [px, py] = this.toPx(x, z);
    ctx.translate(-px, -py);
    const reach = metres * 1.6;
    this.paint(ctx, x - reach, z - reach, x + reach, z + reach, s * PX, 1);
    this.route(ctx, route, (5 * ui) / s);
    ctx.restore();

    // soft vignette towards the frame
    const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.62);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,.35)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, W, H);

    const c = Math.cos(heading), sn = Math.sin(heading);
    const mx = W / 2 - 9 * ui, my = H / 2 - 9 * ui;
    /** Pull a point outside the frame back to the frame edge, along the ray from the player. */
    const clampRect = (dx: number, dy: number): [number, number] => {
      if (Math.abs(dx) <= mx && Math.abs(dy) <= my) return [dx, dy];
      let lo = 0, hi = 1;
      for (let n = 0; n < 18; n++) {
        const m = (lo + hi) / 2;
        if (Math.abs(dx * m) <= mx && Math.abs(oy + (dy - oy) * m) <= my) lo = m;
        else hi = m;
      }
      return [dx * lo, oy + (dy - oy) * lo];
    };
    for (const b of blips) {
      const dx0 = (b.x - x) * PX * s, dy0 = (b.z - z) * PX * s;
      const [dx, dy] = clampRect(dx0 * c - dy0 * sn, dx0 * sn + dy0 * c + oy);
      drawBlip(ctx, W / 2 + dx, H / 2 + dy, b.kind, t, ui);
    }
    ctx.save();
    ctx.translate(W / 2, H / 2 + oy);
    playerArrow(ctx, ui);
    ctx.restore();
    const [nx, ny] = clampRect(sn * W, -c * W + oy);
    ctx.fillStyle = "rgba(10,10,10,.8)";
    ctx.beginPath();
    ctx.arc(W / 2 + nx, H / 2 + ny, 8 * ui, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,.7)";
    ctx.lineWidth = ui;
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = `bold ${Math.round(10 * ui)}px system-ui`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("N", W / 2 + nx, H / 2 + ny + 0.5);
    ctx.restore();
  }

  /** Full-screen map with pan/zoom. zoom = screen px per map px. */
  drawFull(ctx: CanvasRenderingContext2D, view: { cx: number; cz: number; zoom: number }, player: { x: number; z: number; yaw: number }, blips: Blip[], route: number[] | null, t: number): void {
    const W = ctx.canvas.width, H = ctx.canvas.height;
    ctx.fillStyle = "#5f6a5c";
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(view.zoom, view.zoom);
    const [vx, vy] = this.toPx(view.cx, view.cz);
    ctx.translate(-vx, -vy);
    const hw = W / 2 / view.zoom / PX, hh = H / 2 / view.zoom / PX;
    this.paint(ctx, view.cx - hw, view.cz - hh, view.cx + hw, view.cz + hh, view.zoom * PX, 3);
    this.route(ctx, route, 6 / view.zoom);
    ctx.restore();

    const toScreen = (x: number, z: number): [number, number] => {
      const [mx, my] = this.toPx(x, z);
      return [W / 2 + (mx - vx) * view.zoom, H / 2 + (my - vy) * view.zoom];
    };
    const pxPerM = view.zoom * PX;
    const taken: Box[] = [];
    const free = (b: Box) => {
      if (taken.some((o) => o.minX < b.maxX && o.maxX > b.minX && o.minZ < b.maxZ && o.maxZ > b.minZ)) return false;
      taken.push(b);
      return true;
    };
    const halo = (text: string, x: number, y: number, fill: string, w = 3) => {
      ctx.lineWidth = w;
      ctx.strokeStyle = "rgba(15,14,12,.85)";
      ctx.strokeText(text, x, y);
      ctx.fillStyle = fill;
      ctx.fillText(text, x, y);
    };
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.lineJoin = "round";

    // district and landmark names first, then street names in the gaps
    const maxTier = pxPerM < 0.3 ? 0 : pxPerM < 1.6 ? 1 : 2;
    for (let tier = 0; tier <= maxTier; tier++) {
      for (const l of this.labels) {
        if (l.tier !== tier) continue;
        const [sx, sy] = toScreen(l.x, l.z);
        if (sx < -100 || sy < -40 || sx > W + 100 || sy > H + 40) continue;
        const big = tier === 0 ? 17 : tier === 1 ? 13 : 11;
        const en = l.en.length > 28 ? l.en.slice(0, 27) + "…" : l.en;
        const hw2 = Math.max(en.length * big * 0.34, 30);
        if (!free({ minX: sx - hw2, maxX: sx + hw2, minZ: sy - big * 1.7, maxZ: sy + big * 1.2 })) continue;
        if (tier === 2) {
          ctx.fillStyle = "#f6c21b";
          ctx.strokeStyle = "#111";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(sx, sy - big * 1.25, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        if (l.bn) {
          ctx.font = `700 ${big + 1}px ${BN_FONT}`;
          halo(l.bn, sx, sy - big * 0.55, "#ffffff", 4);
        }
        ctx.font = `800 ${Math.round(big * 0.74)}px system-ui`;
        halo(tier === 2 ? en : en.toUpperCase(), sx, sy + (l.bn ? big * 0.6 : 0), tier === 2 ? "#ffd84a" : "#f3e7cf", 3);
      }
    }
    if (pxPerM >= 0.9) {
      const vb = { minX: view.cx - hw, maxX: view.cx + hw, minZ: view.cz - hh, maxZ: view.cz + hh };
      ctx.font = `700 ${pxPerM > 2 ? 12 : 11}px system-ui`;
      let shown = 0;
      for (const r of this.roadLabels) {
        if (shown > 70) break;
        if (r.box.maxX < vb.minX || r.box.minX > vb.maxX || r.box.maxZ < vb.minZ || r.box.minZ > vb.maxZ) continue;
        if (pxPerM < 1.4 && r.rank < 4) continue;
        const [ax, ay] = toScreen(r.x0, r.z0);
        const [bx, by] = toScreen(r.x1, r.z1);
        const tw = ctx.measureText(r.text).width;
        if (Math.hypot(bx - ax, by - ay) < tw + 16) continue;
        const cx = (ax + bx) / 2, cy = (ay + by) / 2;
        if (cx < 0 || cy < 0 || cx > W || cy > H) continue;
        let ang = Math.atan2(by - ay, bx - ax);
        if (ang > Math.PI / 2) ang -= Math.PI;
        if (ang < -Math.PI / 2) ang += Math.PI;
        const ex = (Math.abs(Math.cos(ang)) * tw) / 2 + 6, ey = (Math.abs(Math.sin(ang)) * tw) / 2 + 7;
        if (!free({ minX: cx - ex, maxX: cx + ex, minZ: cy - ey, maxZ: cy + ey })) continue;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(ang);
        halo(r.text, 0, 0, "#ffffff", 3);
        ctx.restore();
        shown++;
      }
    }

    for (const b of blips) {
      const [sx, sy] = toScreen(b.x, b.z);
      drawBlip(ctx, sx, sy, b.kind, t, 1.3);
    }
    const [sx, sy] = toScreen(player.x, player.z);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-player.yaw);
    playerArrow(ctx, 1.35);
    ctx.restore();

    this.scaleBar(ctx, pxPerM, H);
    this.compass(ctx, W);
    ctx.font = "600 11px system-ui";
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    halo(this.data.attribution, W - 10, H - 8, "rgba(255,255,255,.8)", 3);
  }

  private scaleBar(ctx: CanvasRenderingContext2D, pxPerM: number, H: number): void {
    const steps = [50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000];
    const m = steps.find((s) => s * pxPerM >= 80) ?? 10000;
    const len = m * pxPerM;
    const x = 22, y = H - 54;
    ctx.fillStyle = "rgba(15,14,12,.7)";
    ctx.fillRect(x - 8, y - 22, len + 16, 34);
    ctx.fillStyle = "#fff";
    ctx.fillRect(x, y, len, 4);
    ctx.fillRect(x, y - 6, 2, 10);
    ctx.fillRect(x + len - 2, y - 6, 2, 10);
    ctx.font = "700 11px system-ui";
    ctx.textAlign = "left";
    ctx.textBaseline = "bottom";
    ctx.fillText(m >= 1000 ? `${m / 1000} km` : `${m} m`, x, y - 6);
  }

  private compass(ctx: CanvasRenderingContext2D, W: number): void {
    ctx.save();
    ctx.translate(W - 46, 150);
    ctx.fillStyle = "rgba(15,14,12,.7)";
    ctx.beginPath();
    ctx.arc(0, 0, 22, 0, Math.PI * 2);
    ctx.fill();
    for (const [dir, col] of [[-1, "#e8483b"], [1, "#e9e4d8"]] as const) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, 16 * dir);
      ctx.lineTo(6, 0);
      ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = "#fff";
    ctx.font = "800 10px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("N", 0, -30.5);
    ctx.restore();
  }

  screenToWorld(W: number, H: number, view: { cx: number; cz: number; zoom: number }, sx: number, sy: number): { x: number; z: number } {
    return { x: view.cx + (sx - W / 2) / view.zoom / PX, z: view.cz + (sy - H / 2) / view.zoom / PX };
  }
}

/** A building outline [x,z,...] carrying its height. */
type Footprint = number[] & { h: number };

const pad = (b: Box, d: number): Box => ({ minX: b.minX - d, minZ: b.minZ - d, maxX: b.maxX + d, maxZ: b.maxZ + d });

function push<V>(m: Map<string, V[]>, k: string, v: V): void {
  const l = m.get(k);
  if (l) l.push(v);
  else m.set(k, [v]);
}

function signedArea(p: number[]): number {
  let a = 0;
  for (let i = 0; i < p.length; i += 2) {
    const j = (i + 2) % p.length;
    a += p[i] * p[j + 1] - p[j] * p[i + 1];
  }
  return a / 2;
}

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Tileable ground grain: soft light and dark blotches plus fine speckle, mostly transparent. */
function makeGrain(): CanvasPattern {
  const S = 256;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const ctx = c.getContext("2d")!;
  const rnd = mulberry(1337);
  for (let i = 0; i < 160; i++) {
    const x = rnd() * S, y = rnd() * S, r = 6 + rnd() * 26;
    const dark = rnd() < 0.55;
    for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {
      const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      g.addColorStop(0, dark ? "rgba(60,55,30,.10)" : "rgba(255,250,230,.07)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
  const img = ctx.getImageData(0, 0, S, S);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (rnd() < 0.5) continue;
    const a = rnd() * 0.09;
    const v = rnd() < 0.5 ? 255 : 0;
    // composite a faint light or dark speck over what is already there
    const a0 = d[i + 3] / 255, out = a + a0 * (1 - a);
    for (let ch = 0; ch < 3; ch++) d[i + ch] = out > 0 ? (v * a + d[i + ch] * a0 * (1 - a)) / out : 0;
    d[i + 3] = Math.round(out * 255);
  }
  ctx.putImageData(img, 0, 0);
  return ctx.createPattern(c, "repeat")!;
}

function playerArrow(ctx: CanvasRenderingContext2D, k: number): void {
  ctx.scale(k, k);
  ctx.fillStyle = "rgba(0,0,0,.35)";
  ctx.beginPath();
  ctx.arc(0, 1, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#111";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6.5, 7);
  ctx.lineTo(0, 3.5);
  ctx.lineTo(-6.5, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

const BLIP_COL: Record<Blip["kind"], string> = {
  mission: "#ffd23f", hideout: "#ff5fa8", garage: "#53d6c5", race: "#53d6c5", police: "#ff3b3b", waypoint: "#c86bff", target: "#ffd23f", vehicle: "#4fc3ff", start: "#ffd23f",
};

function drawBlip(ctx: CanvasRenderingContext2D, x: number, y: number, kind: Blip["kind"], t: number, k = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  let col = BLIP_COL[kind];
  if (kind === "police") col = Math.floor(t * 5) % 2 ? "#ff3b3b" : "#3b7bff";
  ctx.fillStyle = col;
  ctx.strokeStyle = "#111";
  ctx.lineWidth = 2;
  ctx.shadowColor = "rgba(0,0,0,.5)";
  ctx.shadowBlur = 4;
  ctx.beginPath();
  if (kind === "hideout") {
    ctx.moveTo(0, -8);
    ctx.lineTo(8, -1);
    ctx.lineTo(6, -1);
    ctx.lineTo(6, 7);
    ctx.lineTo(-6, 7);
    ctx.lineTo(-6, -1);
    ctx.lineTo(-8, -1);
    ctx.closePath();
  } else if (kind === "waypoint") {
    ctx.moveTo(0, 8);
    ctx.lineTo(-7, -2);
    ctx.arc(0, -3, 7, Math.PI, 0);
    ctx.closePath();
  } else if (kind === "police") {
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
  } else {
    ctx.arc(0, 0, kind === "target" ? 6 + Math.sin(t * 6) : 7, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.stroke();
  if (kind === "mission" || kind === "start") {
    ctx.fillStyle = "#000";
    ctx.font = "bold 10px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("M", 0, 0.5);
  } else if (kind === "garage" || kind === "race") {
    ctx.fillStyle = "#000";
    ctx.font = "bold 10px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(kind === "garage" ? "G" : "R", 0, 0.5);
  }
  ctx.restore();
}
