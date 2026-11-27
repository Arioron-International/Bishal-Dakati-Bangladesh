import type { BuildingData, MapIndex } from "../world/city";
import { DISTRICTS } from "../world/places";
import { bbox, cellsOf, tileKey, type Box } from "../world/tiles";
import { BN_FONT } from "../world/textures";

export interface Blip {
  x: number;
  z: number;
  kind: "mission" | "hideout" | "police" | "waypoint" | "target" | "vehicle" | "start";
  label?: string;
}

const PX = 0.8; // map px per metre (the unit drawMini/drawFull scale against)
const CELL = 500; // metres per detailed map cell
const CELL_PX = CELL * PX;
const MAX_CELLS = 72; // detailed cells kept in memory (~45 MB)
const OVERVIEW_PX = 0.12; // px per metre of the whole-city overview image
const DETAIL_ABOVE = 0.55; // screen px per metre where detailed cells take over

const ROAD_STYLE: Record<string, [string, number]> = {
  motorway: ["#f2c46b", 1.25], trunk: ["#f2c46b", 1.2], primary: ["#e9e2d0", 1.15], secondary: ["#d8d2c4", 1.1],
  tertiary: ["#c7c3b8", 1.05], residential: ["#9da0a6", 1], unclassified: ["#9da0a6", 1], living_street: ["#8b8e94", 1],
  service: ["#73767c", 0.9],
};
const ORDER = ["service", "living_street", "residential", "unclassified", "tertiary", "secondary", "primary", "trunk", "motorway"];
const rank = (t: string) => ORDER.indexOf(t.replace("_link", ""));

/**
 * The real Dhaka street map for the minimap and the pause map. The whole city is too big for one
 * canvas, so it keeps a small overview image plus detailed 500 m cells drawn on demand.
 * Building footprints appear as their tiles stream in around the player.
 */
export class CityMap {
  readonly minX: number;
  readonly minZ: number;
  readonly w: number;
  readonly h: number;
  private readonly overview: HTMLCanvasElement;
  private readonly cells = new Map<string, HTMLCanvasElement>();
  private readonly roadCells = new Map<string, number[]>();
  private readonly areaCells = new Map<string, { p: number[]; kind: "park" | "water" | "canal"; w: number }[]>();
  private readonly bldgCells = new Map<string, number[][]>();
  private readonly labels: { x: number; z: number; en: string; bn: string; tier: number }[] = [];

  constructor(readonly data: MapIndex) {
    const { minX, maxX, minZ, maxZ } = data.bounds;
    this.minX = minX - 60;
    this.minZ = minZ - 60;
    this.w = Math.ceil((maxX - minX + 120) * PX);
    this.h = Math.ceil((maxZ - minZ + 120) * PX);

    const order = data.roads.map((_, i) => i).sort((a, b) => rank(data.roads[a].t) - rank(data.roads[b].t));
    for (const i of order) for (const k of cellsOf(pad(bbox(data.roads[i].p), 12), CELL)) push(this.roadCells, k, i);
    for (const a of data.parks) for (const k of cellsOf(bbox(a.p), CELL)) push(this.areaCells, k, { p: a.p, kind: "park", w: 0 });
    for (const a of data.water) for (const k of cellsOf(bbox(a.p), CELL)) push(this.areaCells, k, { p: a.p, kind: "water", w: 0 });
    for (const c of data.canals) for (const k of cellsOf(pad(bbox(c.p), 10), CELL)) push(this.areaCells, k, { p: c.p, kind: "canal", w: c.w ?? 6 });

    for (const p of data.places) if (p.k !== "village") this.labels.push({ x: p.x, z: p.z, en: p.n, bn: p.bn, tier: p.k === "suburb" || p.k === "town" ? 0 : 1 });
    for (const d of DISTRICTS) this.labels.push({ ...d, tier: 1 });
    for (const l of data.landmarks) this.labels.push({ x: l.x, z: l.z, en: l.n, bn: l.bn, tier: 2 });

    this.overview = document.createElement("canvas");
    this.overview.width = Math.ceil((this.w / PX) * OVERVIEW_PX);
    this.overview.height = Math.ceil((this.h / PX) * OVERVIEW_PX);
    this.renderOverview();
  }

  toPx(x: number, z: number): [number, number] {
    return [(x - this.minX) * PX, (z - this.minZ) * PX];
  }

  get centre(): { x: number; z: number } {
    const b = this.data.bounds;
    return { x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 };
  }

  /** Footprints from a tile that just streamed in. */
  addBuildings(list: BuildingData[]): void {
    const touched = new Set<string>();
    for (const b of list) {
      for (const k of cellsOf(bbox(b.p), CELL)) {
        push(this.bldgCells, k, b.p);
        touched.add(k);
      }
    }
    for (const k of touched) this.cells.delete(k);
  }

  private trace(ctx: CanvasRenderingContext2D, p: number[]): void {
    ctx.beginPath();
    ctx.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
  }

  /** Draw roads/areas in world metres (ctx already scaled to k px per metre). */
  private drawLayers(
    ctx: CanvasRenderingContext2D, k: number,
    areas: Iterable<{ p: number[]; kind: string; w: number }>, roads: Iterable<number>, bldgs: Iterable<number[]>,
  ): void {
    ctx.lineCap = ctx.lineJoin = "round";
    const al = [...areas];
    for (const a of al) {
      if (a.kind === "canal") continue;
      ctx.fillStyle = a.kind === "park" ? "#2c5a3a" : "#2a5d8a";
      this.trace(ctx, a.p);
      ctx.fill();
    }
    ctx.strokeStyle = "#2a5d8a";
    for (const a of al) {
      if (a.kind !== "canal") continue;
      ctx.lineWidth = Math.max(2 / k, a.w);
      this.trace(ctx, a.p);
      ctx.stroke();
    }
    ctx.fillStyle = "#343b4b";
    for (const p of bldgs) {
      this.trace(ctx, p);
      ctx.fill();
    }
    const R = this.data.roads;
    const list = [...roads];
    ctx.strokeStyle = "#11141b";
    for (const i of list) {
      const r = R[i];
      ctx.lineWidth = Math.max(2.5 / k, r.w * (ROAD_STYLE[r.t.replace("_link", "")]?.[1] ?? 1)) + 2 / k;
      this.trace(ctx, r.p);
      ctx.stroke();
    }
    for (const i of list) {
      const r = R[i];
      const [col, s] = ROAD_STYLE[r.t.replace("_link", "")] ?? ["#8b8e94", 1];
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1.6 / k, r.w * s);
      this.trace(ctx, r.p);
      ctx.stroke();
    }
  }

  private renderOverview(): void {
    const ctx = this.overview.getContext("2d")!;
    const k = OVERVIEW_PX;
    ctx.fillStyle = "#1f2433";
    ctx.fillRect(0, 0, this.overview.width, this.overview.height);
    ctx.setTransform(k, 0, 0, k, -this.minX * k, -this.minZ * k);
    const areas = [
      ...this.data.parks.map((a) => ({ p: a.p, kind: "park", w: 0 })),
      ...this.data.water.map((a) => ({ p: a.p, kind: "water", w: 0 })),
      ...this.data.canals.map((c) => ({ p: c.p, kind: "canal", w: c.w ?? 6 })),
    ];
    const roads = this.data.roads.map((_, i) => i).sort((a, b) => rank(this.data.roads[a].t) - rank(this.data.roads[b].t));
    this.drawLayers(ctx, k, areas, roads, []);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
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
    ctx.fillStyle = "#1f2433";
    ctx.fillRect(0, 0, CELL_PX, CELL_PX);
    ctx.setTransform(PX, 0, 0, PX, -i * CELL * PX, -j * CELL * PX);
    this.drawLayers(ctx, PX, this.areaCells.get(key) ?? [], this.roadCells.get(key) ?? [], this.bldgCells.get(key) ?? []);
    this.cells.set(key, c);
    while (this.cells.size > MAX_CELLS) this.cells.delete(this.cells.keys().next().value!);
    return c;
  }

  /** Paint world rect [x0,x1]x[z0,z1] into ctx (set up in map px); pxPerM picks overview or detail. */
  private paint(ctx: CanvasRenderingContext2D, x0: number, z0: number, x1: number, z1: number, pxPerM: number): void {
    ctx.imageSmoothingEnabled = true;
    if (pxPerM < DETAIL_ABOVE) {
      ctx.drawImage(this.overview, 0, 0, this.w, this.h);
      return;
    }
    let fresh = 0;
    for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) {
        const [dx, dy] = this.toPx(i * CELL, j * CELL);
        const ready = this.cells.has(tileKey(i, j));
        if (ready || fresh < 4) {
          if (!ready) fresh++;
          ctx.drawImage(this.cell(i, j), dx, dy, CELL_PX + 0.5, CELL_PX + 0.5);
        } else {
          const o = OVERVIEW_PX;
          ctx.drawImage(this.overview, (i * CELL - this.minX) * o, (j * CELL - this.minZ) * o, CELL * o, CELL * o, dx, dy, CELL_PX, CELL_PX);
        }
      }
    }
  }

  /** Circular, rotating minimap centred on (x,z). heading: camera yaw (0 = looking -z / north). */
  drawMini(ctx: CanvasRenderingContext2D, x: number, z: number, heading: number, metres: number, blips: Blip[], route: number[] | null, t: number): void {
    const W = ctx.canvas.width, H = ctx.canvas.height;
    const s = W / (metres * 2) / PX;
    const oy = H * 0.12;
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, W / 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "#1d2433";
    ctx.fillRect(0, 0, W, H);
    ctx.translate(W / 2, H / 2 + oy);
    ctx.rotate(heading);
    ctx.scale(s, s);
    const [px, py] = this.toPx(x, z);
    ctx.translate(-px, -py);
    const reach = metres * 1.5;
    this.paint(ctx, x - reach, z - reach, x + reach, z + reach, s * PX);
    if (route && route.length > 3) {
      ctx.strokeStyle = "#c86bff";
      ctx.lineWidth = 7 / s;
      ctx.lineCap = ctx.lineJoin = "round";
      ctx.beginPath();
      for (let i = 0; i < route.length; i += 2) {
        const [rx, ry] = this.toPx(route[i], route[i + 1]);
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.stroke();
    }
    ctx.restore();
    const R = W / 2 - 9;
    const c = Math.cos(heading), sn = Math.sin(heading);
    for (const b of blips) {
      const dx0 = (b.x - x) * PX * s, dy0 = (b.z - z) * PX * s;
      let dx = dx0 * c - dy0 * sn, dy = dx0 * sn + dy0 * c + oy;
      const d = Math.hypot(dx, dy);
      if (d > R) {
        dx *= R / d;
        dy *= R / d;
      }
      drawBlip(ctx, W / 2 + dx, H / 2 + dy, b.kind, t);
    }
    ctx.save();
    ctx.translate(W / 2, H / 2 + oy);
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6.5, 7);
    ctx.lineTo(0, 3.5);
    ctx.lineTo(-6.5, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    let nx = sn * R, ny = -c * R + oy;
    const nd = Math.hypot(nx, ny);
    if (nd > R) {
      nx *= R / nd;
      ny *= R / nd;
    }
    ctx.fillStyle = "rgba(0,0,0,.75)";
    ctx.beginPath();
    ctx.arc(W / 2 + nx, H / 2 + ny, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 11px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("N", W / 2 + nx, H / 2 + ny + 0.5);
  }

  /** Full-screen map with pan/zoom. zoom = screen px per map px. */
  drawFull(ctx: CanvasRenderingContext2D, view: { cx: number; cz: number; zoom: number }, player: { x: number; z: number; yaw: number }, blips: Blip[], route: number[] | null, t: number): void {
    const W = ctx.canvas.width, H = ctx.canvas.height;
    ctx.fillStyle = "#151a25";
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(view.zoom, view.zoom);
    const [vx, vy] = this.toPx(view.cx, view.cz);
    ctx.translate(-vx, -vy);
    const hw = W / 2 / view.zoom / PX, hh = H / 2 / view.zoom / PX;
    this.paint(ctx, view.cx - hw, view.cz - hh, view.cx + hw, view.cz + hh, view.zoom * PX);
    if (route && route.length > 3) {
      ctx.strokeStyle = "#c86bff";
      ctx.lineWidth = 6 / view.zoom;
      ctx.lineCap = ctx.lineJoin = "round";
      ctx.beginPath();
      for (let i = 0; i < route.length; i += 2) {
        const [rx, ry] = this.toPx(route[i], route[i + 1]);
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.stroke();
    }
    ctx.restore();
    const toScreen = (x: number, z: number): [number, number] => {
      const [mx, my] = this.toPx(x, z);
      return [W / 2 + (mx - vx) * view.zoom, H / 2 + (my - vy) * view.zoom];
    };
    const pxPerM = view.zoom * PX;
    const maxTier = pxPerM < 0.3 ? 0 : pxPerM < 1.6 ? 1 : 2;
    const taken: Box[] = [];
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "#000";
    ctx.shadowBlur = 5;
    for (let tier = 0; tier <= maxTier; tier++) {
      for (const l of this.labels) {
        if (l.tier !== tier) continue;
        const [sx, sy] = toScreen(l.x, l.z);
        if (sx < -100 || sy < -40 || sx > W + 100 || sy > H + 40) continue;
        const big = tier === 0 ? 15 : tier === 1 ? 12 : 10;
        const en = l.en.length > 28 ? l.en.slice(0, 27) + "…" : l.en;
        const hw2 = Math.max(en.length * big * 0.3, 30);
        const b = { minX: sx - hw2, maxX: sx + hw2, minZ: sy - big * 1.6, maxZ: sy + big * 1.2 };
        if (taken.some((o) => o.minX < b.maxX && o.maxX > b.minX && o.minZ < b.maxZ && o.maxZ > b.minZ)) continue;
        taken.push(b);
        if (tier === 2) {
          ctx.fillStyle = "#f6c21b";
          ctx.beginPath();
          ctx.arc(sx, sy - big, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        if (l.bn) {
          ctx.font = `600 ${big + 1}px ${BN_FONT}`;
          ctx.fillStyle = "rgba(255,255,255,.9)";
          ctx.fillText(l.bn, sx, sy - big * 0.55);
        }
        ctx.font = `800 ${Math.round(big * 0.72)}px system-ui`;
        ctx.fillStyle = tier === 2 ? "rgba(246,194,27,.95)" : "rgba(255,190,130,.92)";
        ctx.fillText(tier === 2 ? en : en.toUpperCase(), sx, sy + (l.bn ? big * 0.55 : 0));
      }
    }
    ctx.shadowBlur = 0;
    for (const b of blips) {
      const [sx, sy] = toScreen(b.x, b.z);
      drawBlip(ctx, sx, sy, b.kind, t, 1.3);
    }
    const [sx, sy] = toScreen(player.x, player.z);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-player.yaw);
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(8, 9);
    ctx.lineTo(0, 4);
    ctx.lineTo(-8, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.font = "600 11px system-ui";
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillStyle = "rgba(255,255,255,.55)";
    ctx.fillText(this.data.attribution, W - 10, H - 8);
  }

  screenToWorld(W: number, H: number, view: { cx: number; cz: number; zoom: number }, sx: number, sy: number): { x: number; z: number } {
    return { x: view.cx + (sx - W / 2) / view.zoom / PX, z: view.cz + (sy - H / 2) / view.zoom / PX };
  }
}

const pad = (b: Box, d: number): Box => ({ minX: b.minX - d, minZ: b.minZ - d, maxX: b.maxX + d, maxZ: b.maxZ + d });

function push<V>(m: Map<string, V[]>, k: string, v: V): void {
  const l = m.get(k);
  if (l) l.push(v);
  else m.set(k, [v]);
}

const BLIP_COL: Record<Blip["kind"], string> = {
  mission: "#ffd23f", hideout: "#ff5fa8", police: "#ff3b3b", waypoint: "#c86bff", target: "#ffd23f", vehicle: "#4fc3ff", start: "#ffd23f",
};

function drawBlip(ctx: CanvasRenderingContext2D, x: number, y: number, kind: Blip["kind"], t: number, k = 1): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  let col = BLIP_COL[kind];
  if (kind === "police") col = Math.floor(t * 5) % 2 ? "#ff3b3b" : "#3b7bff";
  ctx.fillStyle = col;
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 2;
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
  ctx.stroke();
  if (kind === "mission" || kind === "start") {
    ctx.fillStyle = "#000";
    ctx.font = "bold 10px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("M", 0, 0.5);
  }
  ctx.restore();
}
