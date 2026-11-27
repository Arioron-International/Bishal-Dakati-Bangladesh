import type { MapData } from "../world/city";
import { DISTRICTS } from "../world/places";
import { BN_FONT } from "../world/textures";

export interface Blip {
  x: number;
  z: number;
  kind: "mission" | "hideout" | "police" | "waypoint" | "target" | "vehicle" | "start";
  label?: string;
}

const PX = 0.8; // pixels per metre in the baked map image

const ROAD_STYLE: Record<string, [string, number]> = {
  motorway: ["#f2c46b", 1.25], trunk: ["#f2c46b", 1.2], primary: ["#e9e2d0", 1.15], secondary: ["#d8d2c4", 1.1],
  tertiary: ["#c7c3b8", 1.05], residential: ["#9da0a6", 1], unclassified: ["#9da0a6", 1], living_street: ["#8b8e94", 1],
  service: ["#73767c", 0.9],
};

/** Pre-renders the real Dhaka street map once, then draws the minimap and the pause map from it. */
export class CityMap {
  readonly image: HTMLCanvasElement;
  readonly minX: number;
  readonly minZ: number;
  readonly w: number;
  readonly h: number;

  constructor(readonly data: MapData) {
    const { minX, maxX, minZ, maxZ } = data.bounds;
    this.minX = minX - 60;
    this.minZ = minZ - 60;
    this.w = Math.ceil((maxX - minX + 120) * PX);
    this.h = Math.ceil((maxZ - minZ + 120) * PX);
    this.image = document.createElement("canvas");
    this.image.width = this.w;
    this.image.height = this.h;
    this.render();
  }

  toPx(x: number, z: number): [number, number] {
    return [(x - this.minX) * PX, (z - this.minZ) * PX];
  }

  get centre(): { x: number; z: number } {
    const b = this.data.bounds;
    return { x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2 };
  }

  private poly(ctx: CanvasRenderingContext2D, p: number[]): void {
    ctx.beginPath();
    for (let i = 0; i < p.length; i += 2) {
      const [x, y] = this.toPx(p[i], p[i + 1]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  }

  private render(): void {
    const ctx = this.image.getContext("2d")!;
    const g = ctx.createLinearGradient(0, 0, this.w, this.h);
    g.addColorStop(0, "#1d2433");
    g.addColorStop(1, "#262033");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.fillStyle = "#2c5a3a";
    for (const p of this.data.parks) {
      this.poly(ctx, p.p);
      ctx.fill();
    }
    ctx.fillStyle = "#2a5d8a";
    for (const w of this.data.water) {
      this.poly(ctx, w.p);
      ctx.fill();
    }
    ctx.strokeStyle = "#2a5d8a";
    ctx.lineCap = "round";
    for (const c of this.data.canals) {
      ctx.lineWidth = Math.max(2, c.w * PX);
      this.poly(ctx, c.p);
      ctx.stroke();
    }
    ctx.fillStyle = "#343b4b";
    for (const b of this.data.buildings) {
      this.poly(ctx, b.p);
      ctx.fill();
    }
    ctx.lineJoin = "round";
    const order = ["service", "living_street", "residential", "unclassified", "tertiary", "secondary", "primary", "trunk", "motorway"];
    const roads = [...this.data.roads].sort((a, b) => order.indexOf(a.t) - order.indexOf(b.t));
    ctx.strokeStyle = "#11141b";
    for (const r of roads) {
      ctx.lineWidth = Math.max(2.5, r.w * PX * (ROAD_STYLE[r.t]?.[1] ?? 1)) + 2;
      this.poly(ctx, r.p);
      ctx.stroke();
    }
    for (const r of roads) {
      const [col, k] = ROAD_STYLE[r.t] ?? ["#8b8e94", 1];
      ctx.strokeStyle = col;
      ctx.lineWidth = Math.max(1.6, r.w * PX * k);
      this.poly(ctx, r.p);
      ctx.stroke();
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
    ctx.drawImage(this.image, -px, -py);
    if (route && route.length > 3) {
      ctx.strokeStyle = "#c86bff";
      ctx.lineWidth = 7 / s;
      ctx.lineCap = ctx.lineJoin = "round";
      ctx.beginPath();
      for (let i = 0; i < route.length; i += 2) {
        const [rx, ry] = this.toPx(route[i], route[i + 1]);
        if (i === 0) ctx.moveTo(rx - px, ry - py);
        else ctx.lineTo(rx - px, ry - py);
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
    // north marker on the rim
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
    ctx.drawImage(this.image, 0, 0);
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
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const d of DISTRICTS) {
      const [sx, sy] = toScreen(d.x, d.z);
      if (sx < -100 || sy < -40 || sx > W + 100 || sy > H + 40) continue;
      ctx.shadowColor = "#000";
      ctx.shadowBlur = 6;
      ctx.font = `600 ${Math.round(13 + view.zoom * 4)}px ${BN_FONT}`;
      ctx.fillStyle = "rgba(255,255,255,.88)";
      ctx.fillText(d.bn, sx, sy - 9);
      ctx.font = `800 ${Math.round(10 + view.zoom * 2)}px system-ui`;
      ctx.fillStyle = "rgba(255,190,130,.92)";
      ctx.fillText(d.en.toUpperCase(), sx, sy + 9);
      ctx.shadowBlur = 0;
    }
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
  }

  screenToWorld(W: number, H: number, view: { cx: number; cz: number; zoom: number }, sx: number, sy: number): { x: number; z: number } {
    return { x: view.cx + (sx - W / 2) / view.zoom / PX, z: view.cz + (sy - H / 2) / view.zoom / PX };
  }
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
