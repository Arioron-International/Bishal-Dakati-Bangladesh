import * as THREE from "three";
import { rng } from "./geo";

export const BN_FONT = "'Noto Sans Bengali','Hind Siliguri','Kalpurush','SolaimanLipi','Vrinda',sans-serif";

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

function tex(c: HTMLCanvasElement, repeat = true, srgb = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

function noise(g: CanvasRenderingContext2D, w: number, h: number, n: number, r: () => number, alpha: number, lo: number, hi: number): void {
  for (let i = 0; i < n; i++) {
    const v = (lo + r() * (hi - lo)) | 0;
    g.fillStyle = `rgba(${v},${v},${v},${alpha})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
}

/** Worn Dhaka asphalt: patches, cracks, dusty edges, faded centre dashes. u across road, v along. */
export function asphaltTexture(dashes = true): THREE.CanvasTexture {
  const [c, g] = canvas(512, 1024);
  const r = rng(11);
  g.fillStyle = "#6b6f73"; // a touch cool, so it still reads grey under the warm dust haze
  g.fillRect(0, 0, 512, 1024);
  noise(g, 512, 1024, 60000, r, 0.3, 60, 140);
  // The road ribbon maps U across the carriageway (about 37 px/m on a main road) and 64 px/m along
  // it, so everything here is drawn small: half-metre crack runs, not five-metre scribbles.
  // rectangular repair patches, a shade off the surrounding tar
  for (let i = 0; i < 11; i++) {
    const dark = r() < 0.65;
    const w = 40 + r() * 110, h = 50 + r() * 120, x = 30 + r() * 360, y = r() * 1024;
    g.fillStyle = dark ? "rgba(38,38,40,0.32)" : "rgba(128,126,120,0.26)";
    g.fillRect(x, y, w, h);
    // the cut edge of the patch shows as a thin seam
    g.strokeStyle = dark ? "rgba(25,25,27,0.35)" : "rgba(70,70,70,0.25)";
    g.lineWidth = 1.5;
    g.strokeRect(x, y, w, h);
  }
  // hairline cracks
  g.strokeStyle = "rgba(35,35,36,0.38)";
  for (let i = 0; i < 26; i++) {
    g.lineWidth = 0.6 + r() * 0.6;
    g.beginPath();
    let x = r() * 512, y = r() * 1024;
    g.moveTo(x, y);
    for (let k = 0; k < 5; k++) {
      x += (r() - 0.5) * 12;
      y += (r() - 0.5) * 16;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  // a narrow grey gutter of dust and grit at each kerb
  for (const side of [0, 1]) {
    const grad = g.createLinearGradient(side ? 512 : 0, 0, side ? 488 : 24, 0);
    grad.addColorStop(0, "rgba(128,124,116,0.55)");
    grad.addColorStop(1, "rgba(128,124,116,0)");
    g.fillStyle = grad;
    g.fillRect(side ? 488 : 0, 0, 24, 1024);
  }
  // faded centre dashes (lanes and gullies have none)
  g.fillStyle = "rgba(225,220,200,0.55)";
  if (dashes) for (let y = 0; y < 1024; y += 256) g.fillRect(250, y + 20, 12, 130);
  // small oil drips down the middle of the lanes
  for (let i = 0; i < 12; i++) {
    g.fillStyle = "rgba(15,15,18,0.12)";
    g.beginPath();
    g.ellipse((r() < 0.5 ? 128 : 384) + (r() - 0.5) * 60, r() * 1024, 4 + r() * 6, 8 + r() * 14, 0, 0, Math.PI * 2);
    g.fill();
  }
  return tex(c);
}

/** Painted kerb: alternating black and yellow blocks, 1 m each along the road (v), dirty edges. */
export function kerbTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(32, 128);
  const r = rng(13);
  g.fillStyle = "#e2b62f";
  g.fillRect(0, 0, 32, 64);
  g.fillStyle = "#26262a";
  g.fillRect(0, 64, 32, 64);
  g.fillStyle = "rgba(255,255,255,0.12)";
  g.fillRect(0, 0, 32, 3);
  g.fillRect(0, 64, 32, 3);
  noise(g, 32, 128, 900, r, 0.3, 60, 160);
  return tex(c);
}

export function paverTexture(): THREE.CanvasTexture {
  // terracotta footpath bricks in running bond, with grey grout and dust
  const [c, g] = canvas(256, 256);
  const r = rng(3);
  g.fillStyle = "#7d736a";
  g.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 8; row++)
    for (let col = -1; col < 5; col++) {
      const x = col * 64 + (row % 2) * 32, y = row * 32;
      const v = r();
      const [cr, cg, cb] = v < 0.12 ? [150, 140, 128] : [134 + r() * 28, 84 + r() * 18, 72 + r() * 14];
      g.fillStyle = `rgb(${cr | 0},${cg | 0},${cb | 0})`;
      g.fillRect(x + 2, y + 2, 60, 28);
    }
  for (let i = 0; i < 14; i++) {
    g.fillStyle = "rgba(120,110,96,0.22)";
    g.beginPath();
    g.ellipse(r() * 256, r() * 256, 10 + r() * 40, 8 + r() * 26, r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  noise(g, 256, 256, 6000, r, 0.2, 40, 150);
  return tex(c);
}

export function groundTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(512, 512);
  const r = rng(5);
  g.fillStyle = "#86888a";
  g.fillRect(0, 0, 512, 512);
  // poured concrete in 4 m bays (the texture repeats every 64 m: 8 px/m), the way courtyards, lanes and
  // forecourts between Dhaka's buildings are surfaced, so open ground has scale instead of reading as flat sand
  for (let y = 0; y < 512; y += 32)
    for (let x = 0; x < 512; x += 32) {
      const v = r();
      g.fillStyle = `rgba(${v < 0.5 ? "70,66,60" : "190,186,176"},${0.03 + r() * 0.07})`;
      g.fillRect(x + 1, y + 1, 30, 30);
    }
  g.strokeStyle = "rgba(60,56,50,0.22)";
  g.lineWidth = 1;
  for (let k = 0; k <= 512; k += 32) {
    g.beginPath(); g.moveTo(k + 0.5, 0); g.lineTo(k + 0.5, 512); g.stroke();
    g.beginPath(); g.moveTo(0, k + 0.5); g.lineTo(512, k + 0.5); g.stroke();
  }
  // packed dirt, broken concrete and dust
  for (let i = 0; i < 120; i++) {
    const v = r();
    g.fillStyle = v < 0.4 ? "rgba(118,104,84,0.3)" : v < 0.8 ? "rgba(160,154,142,0.28)" : "rgba(92,86,76,0.25)";
    g.beginPath();
    g.ellipse(r() * 512, r() * 512, 15 + r() * 60, 15 + r() * 50, r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 30; i++) {
    // old slab edges
    g.strokeStyle = "rgba(70,64,56,0.25)";
    g.lineWidth = 1 + r();
    const x = r() * 512, y = r() * 512;
    g.strokeRect(x, y, 40 + r() * 90, 40 + r() * 90);
  }
  // the odd weedy patch: open land in the city is dust and broken slab, not lawn
  for (let i = 0; i < 9; i++) {
    const x = r() * 512, y = r() * 512, rx = 10 + r() * 30, ry = 8 + r() * 22, a = r() * 3;
    for (let k = 0; k < 3; k++) {
      g.fillStyle = `rgba(${104 + k * 6},${114 + k * 8},${70 + k * 4},${0.10 + k * 0.06})`;
      g.beginPath();
      g.ellipse(x, y, rx * (1 - k * 0.22), ry * (1 - k * 0.22), a, 0, Math.PI * 2);
      g.fill();
    }
  }
  noise(g, 512, 512, 36000, r, 0.25, 60, 170);
  return tex(c);
}

/**
 * Weathered cast concrete for flyover fascias, soffits and piers. One repeat spans an 8 m panel (u) and
 * the face's full height (v, 0 at the bottom): a joint at each panel end, monsoon rain streaks running
 * down from the top, and grime and splash collecting low on the face.
 */
export function concreteTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(512, 256);
  const r = rng(41);
  g.fillStyle = "#b9b5ad";
  g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 70; i++) {
    g.fillStyle = r() < 0.5 ? "rgba(120,116,108,0.12)" : "rgba(220,216,206,0.12)";
    g.beginPath();
    g.ellipse(r() * 512, r() * 256, 20 + r() * 60, 10 + r() * 30, 0, 0, Math.PI * 2);
    g.fill();
  }
  // rain streaks from the top edge (canvas y=0 is the top of the face: v=1 after the flip)
  for (let i = 0; i < 150; i++) {
    const x = r() * 512, len = 30 + r() * 200, w = 1 + r() * 5;
    const grad = g.createLinearGradient(0, 0, 0, len);
    grad.addColorStop(0, `rgba(60,58,54,${0.12 + r() * 0.2})`);
    grad.addColorStop(1, "rgba(60,58,54,0)");
    g.fillStyle = grad;
    g.fillRect(x, 0, w, len);
  }
  // grime and splash low on the face
  const low = g.createLinearGradient(0, 256, 0, 150);
  low.addColorStop(0, "rgba(58,54,46,0.55)");
  low.addColorStop(1, "rgba(58,54,46,0)");
  g.fillStyle = low;
  g.fillRect(0, 150, 512, 106);
  // expansion joint at the panel end, formwork tie holes in rows
  g.fillStyle = "rgba(40,38,34,0.6)";
  g.fillRect(0, 0, 3, 256);
  g.fillStyle = "rgba(50,48,44,0.35)";
  for (let y = 40; y < 256; y += 70) for (let x = 32; x < 512; x += 64) g.fillRect(x, y, 3, 3);
  noise(g, 512, 256, 20000, r, 0.2, 70, 200);
  return tex(c);
}

/**
 * A clump of leaves on a transparent ground, for alpha-tested foliage cards. Near-white greens so the
 * per-tree instance colour sets the species tint; leaves near the top are lighter, the way light falls.
 */
export function leafTexture(opaque = false): THREE.CanvasTexture {
  const [c, g] = canvas(256, 256);
  const r = rng(opaque ? 32 : 31);
  if (opaque) {
    // the shaded inside of a crown: dense leaves over deep shadow, tiled over the core
    g.fillStyle = "rgb(92,104,70)";
    g.fillRect(0, 0, 256, 256);
  } else g.clearRect(0, 0, 256, 256);
  for (let i = 0; i < (opaque ? 1400 : 700); i++) {
    // denser toward the middle, ragged at the edge
    const a = r() * Math.PI * 2, d = opaque ? 0 : Math.sqrt(r()) * 116;
    const x = opaque ? r() * 256 : 128 + Math.cos(a) * d, y = opaque ? r() * 256 : 128 + Math.sin(a) * d * 0.9;
    const light = 0.55 + (1 - y / 256) * 0.35 + r() * 0.2;
    const v = Math.min(255, 200 * light);
    g.fillStyle = `rgb(${(v * (0.82 + r() * 0.12)) | 0},${v | 0},${(v * (0.62 + r() * 0.14)) | 0})`;
    g.beginPath();
    g.ellipse(x, y, 6 + r() * 6, 3 + r() * 3, r() * Math.PI, 0, Math.PI * 2);
    g.fill();
    // a darker vein side gives each leaf some form
    g.fillStyle = "rgba(40,50,30,0.25)";
    g.beginPath();
    g.ellipse(x + 1.5, y + 1.5, 4 + r() * 3, 1.5 + r() * 1.5, r() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  return tex(c, opaque);
}

export function grassTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 256);
  const r = rng(9);
  g.fillStyle = "#4d6b32";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) {
    const v = r();
    g.fillStyle = `rgba(${50 + v * 60},${80 + v * 60},${30 + v * 20},0.5)`;
    g.fillRect(r() * 256, r() * 256, 1, 2 + r() * 3);
  }
  for (let i = 0; i < 20; i++) {
    g.fillStyle = "rgba(120,100,70,0.3)";
    g.beginPath();
    g.ellipse(r() * 256, r() * 256, 8 + r() * 20, 6 + r() * 14, 0, 0, Math.PI * 2);
    g.fill();
  }
  return tex(c);
}

/**
 * Dhaka apartment-block facade: 8 bays x 4 floors (24 m x 12.8 m), plaster first. Grilled windows under
 * concrete sunshades (chajja), recessed balconies with parapets, bathroom vents, pilasters, split ACs,
 * and rain streaks and grime below every ledge. Near-white so each building's vertex colour tints it.
 * Returns colour map + emissive map (lit windows at night) + roughness, all on the same grid.
 */
export function facadeTextures(brick = false): { map: THREE.CanvasTexture; emissive: THREE.CanvasTexture; rough: THREE.CanvasTexture } {
  const W = 1024, H = 512;
  const [c, g] = canvas(W, H);
  const [ce, ge] = canvas(W, H);
  const [cr, gr] = canvas(W, H);
  const r = rng(brick ? 22 : 21);
  g.fillStyle = "#f4f1ea";
  g.fillRect(0, 0, W, H);
  if (brick) {
    // exposed red brick infill in running bond, behind the same plastered frames and sunshades
    g.fillStyle = "#b9a898";
    g.fillRect(0, 0, W, H);
    const bw = 13, bh = 5;
    for (let y = 0, row = 0; y < H; y += bh + 1, row++)
      for (let x = (row % 2) * -7; x < W; x += bw + 1) {
        const v = r();
        const R = 150 + v * 40, G = 66 + v * 26 + r() * 8, B = 46 + v * 18;
        g.fillStyle = `rgb(${R | 0},${G | 0},${B | 0})`;
        g.fillRect(x, y, bw, bh);
      }
  }
  ge.fillStyle = "#000";
  ge.fillRect(0, 0, W, H);
  gr.fillStyle = "#dadada"; // matt plaster
  gr.fillRect(0, 0, W, H);
  // uneven plaster and old damp patches
  for (let i = 0; i < 90; i++) {
    const x = r() * W, y = r() * H, rad = 10 + r() * 60;
    const gg = g.createRadialGradient(x, y, 0, x, y, rad);
    gg.addColorStop(0, r() < 0.7 ? "rgba(70,62,48,0.07)" : "rgba(255,255,255,0.08)");
    gg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gg;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  noise(g, W, H, 26000, r, 0.06, 150, 240);

  const bayW = W / 8, floorH = H / 4;
  const streak = (x: number, y: number, w: number, len: number, a: number) => {
    const sg = g.createLinearGradient(0, y, 0, y + len);
    sg.addColorStop(0, `rgba(55,48,38,${a})`);
    sg.addColorStop(1, "rgba(55,48,38,0)");
    g.fillStyle = sg;
    g.fillRect(x, y, w, len);
  };
  const grill = (x: number, y: number, w: number, h: number) => {
    g.strokeStyle = "rgba(28,36,32,0.9)";
    g.lineWidth = 1.6;
    for (let gx = x + 7; gx < x + w - 2; gx += 8) {
      g.beginPath();
      g.moveTo(gx, y);
      g.lineTo(gx, y + h);
      g.stroke();
    }
    for (let gy = y + 14; gy < y + h - 2; gy += 16) {
      g.beginPath();
      g.moveTo(x, gy);
      g.lineTo(x + w, gy);
      g.stroke();
    }
    g.lineWidth = 3;
    g.strokeRect(x, y, w, h);
  };
  const glass = (x: number, y: number, w: number, h: number, lit: boolean) => {
    const wg = g.createLinearGradient(0, y, 0, y + h);
    // glass catches the pale hazy sky at the top and darkens toward the sill
    wg.addColorStop(0, "#c2d0d2");
    wg.addColorStop(0.5, "#8d9ea4");
    wg.addColorStop(1, "#5e6c72");
    g.fillStyle = wg;
    g.fillRect(x, y, w, h);
    gr.fillStyle = "#303030";
    gr.fillRect(x, y, w, h);
    if (r() < 0.3) {
      // faded curtain behind the glass
      const cols = ["#8c5a52", "#6f7f5a", "#5d6c84", "#9a8457", "#7f6378", "#b8b2a4"];
      g.fillStyle = cols[(r() * cols.length) | 0];
      g.globalAlpha = 0.35;
      g.fillRect(x + 2, y + 2, w * (0.3 + r() * 0.5), h - 4);
      g.globalAlpha = 1;
    }
    if (lit) {
      ge.fillStyle = r() < 0.75 ? "#ffd58a" : "#e4f3ff";
      ge.globalAlpha = 0.5 + r() * 0.5;
      ge.fillRect(x, y, w, h);
      ge.globalAlpha = 1;
    }
  };

  for (let fy = 0; fy < 4; fy++) {
    const y0 = fy * floorH;
    for (let bx = 0; bx < 8; bx++) {
      const x0 = bx * bayW;
      const kind = r();
      if (kind < 0.5) {
        // grilled window under a sunshade
        const ww = 70 + r() * 24, wh = 62;
        const wx = x0 + (bayW - ww) / 2, wy = y0 + 34;
        g.fillStyle = "#e4dfd5";
        g.fillRect(wx - 5, wy - 5, ww + 10, wh + 10);
        glass(wx, wy, ww, wh, r() < 0.5);
        grill(wx, wy, ww, wh);
        // chajja: thin concrete ledge with its shadow
        g.fillStyle = "#fbf9f4";
        g.fillRect(wx - 14, wy - 18, ww + 28, 8);
        const sh = g.createLinearGradient(0, wy - 10, 0, wy + 6);
        sh.addColorStop(0, "rgba(30,26,20,0.45)");
        sh.addColorStop(1, "rgba(30,26,20,0)");
        g.fillStyle = sh;
        g.fillRect(wx - 14, wy - 10, ww + 28, 16);
        // sill and the rain streaks under it
        g.fillStyle = "#ebe6dc";
        g.fillRect(wx - 6, wy + wh + 5, ww + 12, 4);
        for (let k = 0; k < 3; k++) streak(wx + r() * ww, wy + wh + 9, 3 + r() * 6, 20 + r() * 40, 0.1 + r() * 0.12);
        if (r() < 0.3) {
          // split AC hung under the window
          g.fillStyle = "#e9e9e6";
          g.fillRect(wx + ww - 40, wy + wh + 12, 38, 16);
          g.fillStyle = "#a3a7aa";
          g.fillRect(wx + ww - 36, wy + wh + 16, 28, 8);
          streak(wx + ww - 22, wy + wh + 28, 3, 30, 0.22);
        }
      } else if (kind < 0.75) {
        // recessed balcony: dark interior, door, plastered parapet with a grill on top
        const bx0 = x0 + 6, bw = bayW - 12, by0 = y0 + 14;
        g.fillStyle = "#6d675e";
        g.fillRect(bx0, by0, bw, floorH - 22);
        const lit = r() < 0.45;
        g.fillStyle = lit ? "#3a3630" : "#2b2926";
        g.fillRect(bx0 + bw * 0.25, by0 + 12, bw * 0.4, floorH - 40);
        if (lit) {
          ge.fillStyle = "#ffcf85";
          ge.globalAlpha = 0.45 + r() * 0.4;
          ge.fillRect(bx0 + bw * 0.25, by0 + 12, bw * 0.4, floorH - 40);
          ge.globalAlpha = 1;
        }
        // ceiling shadow
        g.fillStyle = "rgba(0,0,0,0.3)";
        g.fillRect(bx0, by0, bw, 10);
        // laundry line
        if (r() < 0.45) {
          const cols = ["#a7463d", "#3f5f86", "#c7a447", "#5c7f4c", "#b7b0a2", "#7b4f73"];
          for (let k = 0; k < 4; k++) {
            g.fillStyle = cols[(r() * cols.length) | 0];
            g.fillRect(bx0 + 8 + k * 26, by0 + 22, 18, 22 + r() * 14);
          }
        }
        const py = y0 + floorH - 52;
        g.fillStyle = "#f1ede5";
        g.fillRect(bx0 - 4, py, bw + 8, 44);
        g.fillStyle = "rgba(255,255,255,0.5)";
        g.fillRect(bx0 - 4, py, bw + 8, 4);
        grill(bx0, py - 20, bw, 20);
        if (r() < 0.5) {
          g.fillStyle = "#4f7a3a"; // potted plants
          for (let k = 0; k < 3; k++) g.fillRect(bx0 + 10 + k * 18 + r() * 6, py - 12, 12, 12);
        }
        for (let k = 0; k < 2; k++) streak(bx0 + r() * bw, py + 44, 4 + r() * 6, 30 + r() * 30, 0.12);
      } else if (kind < 0.88) {
        // bathroom vent: small louvred window high in a blank bay
        const vx = x0 + bayW / 2 - 18, vy = y0 + 30;
        g.fillStyle = "#e3ded4";
        g.fillRect(vx - 4, vy - 4, 44, 32);
        g.fillStyle = "#3d4347";
        g.fillRect(vx, vy, 36, 24);
        g.fillStyle = "rgba(200,200,195,0.6)";
        for (let k = 0; k < 4; k++) g.fillRect(vx, vy + 3 + k * 6, 36, 2);
        streak(vx + 10, vy + 28, 14, 50, 0.12);
      } else {
        // pipe run down a blank bay
        g.fillStyle = "#cfc9bd";
        g.fillRect(x0 + bayW / 2 - 4, y0, 8, floorH);
        g.fillStyle = "rgba(0,0,0,0.12)";
        g.fillRect(x0 + bayW / 2 + 4, y0, 3, floorH);
      }
    }
    // floor band: slab edge, its shadow and the dirt that collects on it
    const by = y0 + floorH - 8;
    g.fillStyle = "#faf8f3";
    g.fillRect(0, by, W, 8);
    g.fillStyle = "rgba(30,26,20,0.22)";
    g.fillRect(0, by + 8 >= H ? by - 3 : by + 8, W, 3);
    for (let x = 0; x < W; x += 6) if (r() < 0.25) streak(x, (by + 8) % H, 4, 12 + r() * 30, 0.08);
  }
  // pilasters every second bay
  for (let bx = 0; bx <= 8; bx += 2) {
    const x = (bx * bayW) % W;
    g.fillStyle = "rgba(255,255,255,0.35)";
    g.fillRect(x - 6, 0, 10, H);
    g.fillStyle = "rgba(40,34,26,0.14)";
    g.fillRect(x + 4, 0, 3, H);
  }
  return { map: tex(c), emissive: tex(ce), rough: tex(cr, true, false) };
}

/** Modern commercial / office curtain-wall facade (4 bays x 4 floors). */
export function glassFacadeTextures(): { map: THREE.CanvasTexture; emissive: THREE.CanvasTexture; rough: THREE.CanvasTexture } {
  const W = 512, H = 512;
  const [c, g] = canvas(W, H);
  const [ce, ge] = canvas(W, H);
  const [cr, gr] = canvas(W, H);
  const r = rng(99);
  g.fillStyle = "#d8e2ea";
  g.fillRect(0, 0, W, H);
  ge.fillStyle = "#000";
  ge.fillRect(0, 0, W, H);
  gr.fillStyle = "#505050";
  gr.fillRect(0, 0, W, H);

  const bayW = W / 4, floorH = H / 4;
  for (let fy = 0; fy < 4; fy++) {
    // spandrel band at floor slab
    g.fillStyle = "#c4ced8";
    g.fillRect(0, fy * floorH + floorH - 26, W, 26);
    gr.fillStyle = "#909090";
    gr.fillRect(0, fy * floorH + floorH - 26, W, 26);
    for (let bx = 0; bx < 4; bx++) {
      const x0 = bx * bayW + 4, y0 = fy * floorH + 4;
      const gw = bayW - 8, gh = floorH - 32;
      const grad = g.createLinearGradient(x0, y0, x0 + gw, y0 + gh);
      grad.addColorStop(0, "#7ab0d4");
      grad.addColorStop(0.5, "#4d82a8");
      grad.addColorStop(1, "#376485");
      g.fillStyle = grad;
      g.fillRect(x0, y0, gw, gh);
      gr.fillStyle = "#1c1c1c"; // glossy glass
      gr.fillRect(x0, y0, gw, gh);
      // mullion crossbars
      g.fillStyle = "#cfd8e0";
      g.fillRect(x0 + gw * 0.5 - 1.5, y0, 3, gh);
      if (r() < 0.6) {
        ge.fillStyle = r() < 0.4 ? "#ffe5a3" : "#d8f0ff";
        ge.globalAlpha = 0.45 + r() * 0.45;
        ge.fillRect(x0 + 2, y0 + 2, gw - 4, gh - 4);
        ge.globalAlpha = 1;
      }
    }
  }
  return { map: tex(c), emissive: tex(ce), rough: tex(cr, true, false) };
}

/**
 * Flat concrete roof slab, one repeat per 32 m (16 px/m): grey cement, black monsoon mould spreading from
 * the low corners and drains, patched and re-screeded areas, and the odd tar-sealed crack.
 */
export function roofTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(512, 512);
  const r = rng(31);
  g.fillStyle = "#a6a7a5";
  g.fillRect(0, 0, 512, 512);
  // re-screeded patches, lighter and darker
  for (let i = 0; i < 26; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(200,198,190,${0.15 + r() * 0.2})` : `rgba(130,128,120,${0.12 + r() * 0.15})`;
    g.fillRect(r() * 512, r() * 512, 30 + r() * 120, 30 + r() * 120);
  }
  // monsoon mould: soft dark blooms
  for (let i = 0; i < 30; i++) {
    const x = r() * 512, y = r() * 512, rad = 15 + r() * 60;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad);
    gr.addColorStop(0, `rgba(58,60,54,${0.1 + r() * 0.16})`);
    gr.addColorStop(1, "rgba(48,50,44,0)");
    g.fillStyle = gr;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // tar-sealed cracks
  g.strokeStyle = "rgba(40,40,38,0.28)";
  for (let i = 0; i < 8; i++) {
    g.lineWidth = 0.8;
    g.beginPath();
    let x = r() * 512, y = r() * 512;
    g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 28; y += (r() - 0.5) * 28; g.lineTo(x, y); }
    g.stroke();
  }
  noise(g, 512, 512, 30000, r, 0.16, 90, 210);
  return tex(c);
}

export function waterTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 256);
  const r = rng(41);
  g.fillStyle = "#3e5a52";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i++) {
    g.strokeStyle = `rgba(200,220,210,${0.04 + r() * 0.08})`;
    g.beginPath();
    const x = r() * 256, y = r() * 256;
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 8, y - 3, x + 16, y);
    g.stroke();
  }
  return tex(c);
}

// ---------------------------------------------------------------------------
// Street atlas: shop signs, posters, shopfronts, banners (all fictional)
// ---------------------------------------------------------------------------
export const ATLAS = 2048;
export interface AtlasRect {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
}
function rect(x: number, y: number, w: number, h: number): AtlasRect {
  // canvas y down -> uv v up (flipY default true)
  return { u0: x / ATLAS, u1: (x + w) / ATLAS, v0: 1 - (y + h) / ATLAS, v1: 1 - y / ATLAS };
}

const SIGNS: [string, string, string, string][] = [
  ["মায়ের দোয়া স্টোর", "MAYER DOA STORE", "#1f7a3a", "#fff"],
  ["বিসমিল্লাহ হোটেল এন্ড রেস্টুরেন্ট", "BISMILLAH HOTEL & RESTAURANT", "#b71c1c", "#ffeb3b"],
  ["আল্লাহর দান ফার্মেসি", "ALLAHR DAN PHARMACY", "#0d47a1", "#fff"],
  ["ভাই ভাই টেলিকম", "BHAI BHAI TELECOM", "#f9a825", "#212121"],
  ["নিউ মডার্ন টেইলার্স", "NEW MODERN TAILORS", "#4a148c", "#fff"],
  ["বিসমিল্লাহ বিরিয়ানি ঘর", "BISMILLAH BIRIYANI GHAR", "#e65100", "#fff"],
  ["জনতা চা স্টল", "JONOTA TEA STALL", "#33691e", "#fff59d"],
  ["সোনার বাংলা হার্ডওয়্যার", "SONAR BANGLA HARDWARE", "#c62828", "#fff"],
  ["মা ফ্যাশন হাউস", "MAA FASHION HOUSE", "#ad1457", "#fff"],
  ["রহমান ইলেকট্রনিক্স", "RAHMAN ELECTRONICS", "#01579b", "#ffeb3b"],
  ["দুলাল মিষ্টান্ন ভান্ডার", "DULAL MISHTANNO BHANDAR", "#fbc02d", "#b71c1c"],
  ["আদর্শ লাইব্রেরি", "ADARSHA LIBRARY", "#2e7d32", "#fff"],
  ["স্মার্ট মোবাইল জোন", "SMART MOBILE ZONE", "#212121", "#4fc3f7"],
  ["নিউ সুন্দরবন ক্লথ স্টোর", "NEW SUNDARBAN CLOTH STORE", "#6d4c41", "#fff"],
  ["কাশেম অপটিক্যাল", "KASHEM OPTICAL", "#00838f", "#fff"],
  ["মদিনা হেয়ার কাটিং সেলুন", "MODINA HAIR CUTTING SALOON", "#1565c0", "#fff"],
];

const POSTERS: [string, string, string, string, string][] = [
  ["কলা মার্কায়", "ভোট দিন", "জননেতা আলহাজ্ব কুদ্দুস মিয়া", "#fff8e1", "#1b5e20"],
  ["টু-লেট", "ফ্ল্যাট ভাড়া হবে", "২ বেড, ১ বাথ — ০১৭XX-XXXXXX", "#ffffff", "#c62828"],
  ["বিশাল ডাকাতি", "শীঘ্রই আসছে!", "সিনেমা হলে — বাংলা অ্যাকশন", "#1a1a1a", "#ffca28"],
  ["জিপিএ ৫", "গ্যারান্টি!", "আইডিয়াল কোচিং সেন্টার", "#e3f2fd", "#0d47a1"],
  ["এখানে প্রস্রাব", "করা নিষেধ", "আদেশক্রমে — কর্তৃপক্ষ", "#f5f5f5", "#b71c1c"],
  ["হারানো প্রেম", "ফিরে পান!", "পীর বাবা — ১০০% গ্যারান্টি", "#fff3e0", "#6a1b9a"],
  ["শুভ জন্মদিন", "বড় ভাই", "শুভেচ্ছান্তে — এলাকাবাসী", "#e8f5e9", "#2e7d32"],
  ["ছাতা মার্কায়", "ভোট দিন", "আপনাদের প্রিয় মজনু ভাই", "#e1f5fe", "#01579b"],
  ["চাকরি!", "চাকরি! চাকরি!", "বেতন ২০,০০০+ — অভিজ্ঞতা লাগবে না", "#fffde7", "#d84315"],
  ["মালয়েশিয়া", "দুবাই ভিসা", "দ্রুত প্রসেসিং — খালেক ট্রাভেলস", "#ede7f6", "#4527a0"],
  ["খুনি বাবা", "বাংলা সিনেমা", "আজ থেকে মধুমিতা হলে", "#212121", "#e53935"],
  ["হারানো", "বিজ্ঞপ্তি", "মোবাইল হারাইছে, পাইলে ফোন দেন", "#fafafa", "#424242"],
  ["রক নাইট", "কনসার্ট", "টিএসসি — শুক্রবার সন্ধ্যা", "#000000", "#00e5ff"],
  ["যৌন দুর্বলতা?", "চিন্তা নাই!", "হাকিম কবিরাজ — গোপন চিকিৎসা", "#fff8e1", "#bf360c"],
  ["মাদককে", "না বলুন", "সুস্থ সমাজ গড়ি", "#e8f5e9", "#1b5e20"],
  ["মোবাইল", "সার্ভিসিং", "সব ধরনের সেট মেরামত", "#fff", "#0277bd"],
];

const BANNERS: [string, string, string][] = [
  ["রাস্তা মেরামতের কাজ চলিতেছে — সাময়িক অসুবিধার জন্য আমরা দুঃখিত", "#fdd835", "#212121"],
  ["বিশাল জনসভা — কলা মার্কার প্রার্থী কুদ্দুস মিয়াকে বিজয়ী করুন", "#2e7d32", "#ffffff"],
  ["মাদক মুক্ত সমাজ গড়ি — এলাকাবাসীর পক্ষ থেকে", "#1565c0", "#ffffff"],
  ["ঈদ মোবারক — সকলকে ঈদের শুভেচ্ছা", "#c62828", "#fff59d"],
];

export interface StreetAtlas {
  texture: THREE.CanvasTexture;
  emissive: THREE.CanvasTexture;
  signs: AtlasRect[];
  posters: AtlasRect[];
  shopfronts: AtlasRect[];
  banners: AtlasRect[];
}

export function streetAtlas(): StreetAtlas {
  const [c, g] = canvas(ATLAS, ATLAS);
  const [ce, ge] = canvas(ATLAS, ATLAS);
  ge.fillStyle = "#000";
  ge.fillRect(0, 0, ATLAS, ATLAS);
  const r = rng(77);
  const signs: AtlasRect[] = [], posters: AtlasRect[] = [], shopfronts: AtlasRect[] = [], banners: AtlasRect[] = [];

  // signs: 16 rows of 2048x64
  SIGNS.forEach(([bn, en, bg, fg], i) => {
    const y = i * 64;
    g.fillStyle = bg;
    g.fillRect(0, y, ATLAS, 64);
    g.fillStyle = "rgba(255,255,255,0.15)";
    g.fillRect(0, y, ATLAS, 6);
    g.fillStyle = fg;
    g.textBaseline = "middle";
    g.font = `bold 38px ${BN_FONT}`;
    g.fillText(bn, 30, y + 26);
    g.font = "bold 16px Arial, sans-serif";
    g.fillText(en, 34, y + 53);
    g.font = "bold 18px Arial, sans-serif";
    g.textAlign = "right";
    g.fillText("মোবাইল: ০১৮XX-XXXXXX", ATLAS - 40, y + 32);
    g.textAlign = "left";
    // weathering
    g.fillStyle = "rgba(0,0,0,0.18)";
    for (let k = 0; k < 30; k++) g.fillRect(r() * ATLAS, y + r() * 64, 20 + r() * 80, 2 + r() * 6);
    // backlit at night
    ge.fillStyle = bg;
    ge.globalAlpha = 0.6;
    ge.fillRect(0, y, ATLAS, 64);
    ge.globalAlpha = 1;
    ge.fillStyle = "#fff";
    ge.font = `bold 38px ${BN_FONT}`;
    ge.textBaseline = "middle";
    ge.fillText(bn, 30, y + 26);
    signs.push(rect(0, y, ATLAS, 64));
  });

  // posters: 8x2 at 256 in y 1024..1536
  POSTERS.forEach(([t1, t2, t3, bg, fg], i) => {
    const x = (i % 8) * 256, y = 1024 + Math.floor(i / 8) * 256;
    g.fillStyle = bg;
    g.fillRect(x + 4, y + 4, 248, 248);
    g.strokeStyle = fg;
    g.lineWidth = 6;
    g.strokeRect(x + 10, y + 10, 236, 236);
    g.fillStyle = fg;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `bold 42px ${BN_FONT}`;
    g.fillText(t1, x + 128, y + 70);
    g.font = `bold 34px ${BN_FONT}`;
    g.fillText(t2, x + 128, y + 125);
    g.font = `16px ${BN_FONT}`;
    g.fillText(t3, x + 128, y + 200);
    g.textAlign = "left";
    // torn corner + glue wrinkles
    g.fillStyle = "rgba(0,0,0,0.25)";
    g.beginPath();
    g.moveTo(x + 256, y + 256);
    g.lineTo(x + 200, y + 256);
    g.lineTo(x + 256, y + 190);
    g.fill();
    for (let k = 0; k < 6; k++) {
      g.fillStyle = "rgba(0,0,0,0.06)";
      g.fillRect(x + r() * 230, y, 3, 256);
    }
    posters.push(rect(x, y, 256, 256));
  });

  // shopfronts: 8 at 256 in y 1536..1792
  for (let i = 0; i < 8; i++) {
    const x = i * 256, y = 1536;
    const open = i % 2 === 1;
    if (!open) {
      // rolling shutter with graffiti
      g.fillStyle = "#7a7d80";
      g.fillRect(x, y, 256, 256);
      for (let k = 0; k < 256; k += 8) {
        g.fillStyle = k % 16 ? "#6c6f72" : "#8a8d90";
        g.fillRect(x, y + k, 256, 4);
      }
      g.fillStyle = ["#c62828", "#1565c0", "#2e7d32", "#f9a825"][i % 4];
      g.font = `bold 30px ${BN_FONT}`;
      g.fillText(["ভাই ভাই", "জয় বাংলা", "চিকা মারা নিষেধ", "টু-লেট"][i / 2], x + 30, y + 140);
      g.fillStyle = "rgba(90,60,30,0.35)";
      g.fillRect(x, y + 200, 256, 56);
    } else {
      // open shop: shutter rolled up under the lintel, lit cream interior, stocked shelves, counter
      g.fillStyle = "#d9cdb4";
      g.fillRect(x, y, 256, 256);
      const back = g.createLinearGradient(0, y, 0, y + 256);
      back.addColorStop(0, "rgba(60,45,25,0.35)");
      back.addColorStop(1, "rgba(60,45,25,0)");
      g.fillStyle = back;
      g.fillRect(x, y, 256, 256);
      // rolled shutter drum and its shadow
      g.fillStyle = "#6f7276";
      g.fillRect(x, y, 256, 18);
      g.fillStyle = "rgba(0,0,0,0.35)";
      g.fillRect(x, y + 18, 256, 6);
      // side pillars
      g.fillStyle = "#b9b2a4";
      g.fillRect(x, y, 10, 256);
      g.fillRect(x + 246, y, 10, 256);
      // shelves: each holds one kind of stock in a couple of related tones
      const stock = [
        ["#a8453a", "#c9a24a"], ["#3f6e8c", "#d8d2c4"], ["#5f7d3f", "#b78a3c"], ["#8a5a3a", "#d3b58a"],
        ["#c0c0b8", "#7d8a96"], ["#b3523f", "#e0c36a"], ["#4d4a7a", "#c9c1b0"],
      ];
      // five shelves of small, mixed stock in shadowed bays, so a shop reads as packed rather than as a few big boxes
      for (let sh = 0; sh < 5; sh++) {
        const sy = y + 34 + sh * 31;
        g.fillStyle = "rgba(70,52,32,0.35)"; // the dim bay behind the stock
        g.fillRect(x + 12, sy + 2, 232, 24);
        const [c1, c2] = stock[(r() * stock.length) | 0];
        const [c3] = stock[(r() * stock.length) | 0];
        let px = x + 14;
        while (px < x + 240) {
          const w = 3 + r() * 6, h = 9 + r() * 14;
          const q = r();
          g.fillStyle = q < 0.45 ? c1 : q < 0.8 ? c2 : c3;
          g.fillRect(px, sy + 26 - h, Math.min(w, x + 242 - px), h);
          g.fillStyle = "rgba(255,255,255,0.22)";
          g.fillRect(px, sy + 26 - h, Math.min(w, x + 242 - px), 2);
          g.fillStyle = "rgba(0,0,0,0.18)";
          g.fillRect(px + w - 1, sy + 26 - h, 1, h);
          px += w + (r() < 0.15 ? 3 + r() * 5 : 0.5);
        }
        g.fillStyle = "#6e5638";
        g.fillRect(x + 12, sy + 26, 232, 3);
        g.fillStyle = "rgba(0,0,0,0.25)";
        g.fillRect(x + 12, sy + 29, 232, 2);
      }
      // strips of snack packets hanging from the lintel
      for (let k = 0; k < 2; k++) {
        const hx = x + 24 + k * 170 + r() * 20;
        for (let j = 0; j < 5; j++) {
          g.fillStyle = ["#d84a3a", "#e0b43c", "#3c7fc0", "#5aa35a"][(r() * 4) | 0];
          g.fillRect(hx, y + 26 + j * 15, 22, 12);
        }
      }
      // counter with a glass display
      g.fillStyle = "#8c7458";
      g.fillRect(x + 10, y + 200, 236, 56);
      g.fillStyle = "rgba(190,215,220,0.55)";
      g.fillRect(x + 18, y + 206, 220, 22);
      g.fillStyle = "rgba(0,0,0,0.25)";
      g.fillRect(x + 10, y + 248, 236, 8);
      ge.fillStyle = "#ffd9a0";
      ge.globalAlpha = 0.35;
      ge.fillRect(x + 10, y + 24, 236, 176);
      ge.globalAlpha = 1;
    }
    shopfronts.push(rect(x, y, 256, 256));
  }

  // banners: 4 rows of 2048x64 at y 1792..2048
  BANNERS.forEach(([text, bg, fg], i) => {
    const y = 1792 + i * 64;
    g.fillStyle = bg;
    g.fillRect(0, y, ATLAS, 64);
    g.fillStyle = fg;
    g.font = `bold 34px ${BN_FONT}`;
    g.textBaseline = "middle";
    g.textAlign = "center";
    g.fillText(text, ATLAS / 2, y + 33);
    g.textAlign = "left";
    banners.push(rect(0, y, ATLAS, 64));
  });

  const t = tex(c, false);
  const te = tex(ce, false);
  return { texture: t, emissive: te, signs, posters, shopfronts, banners };
}

/** Rickshaw art panel: bright flowers, birds and borders on tin. */
export function rickshawArt(seed: number): THREE.CanvasTexture {
  const [c, g] = canvas(256, 256);
  const r = rng(seed);
  const bgs = ["#d81b60", "#1e88e5", "#43a047", "#fdd835", "#8e24aa", "#f4511e"];
  g.fillStyle = bgs[(r() * bgs.length) | 0];
  g.fillRect(0, 0, 256, 256);
  // border with dots
  g.strokeStyle = "#fff";
  g.lineWidth = 8;
  g.strokeRect(8, 8, 240, 240);
  for (let i = 0; i < 24; i++) {
    g.fillStyle = bgs[(r() * bgs.length) | 0];
    g.beginPath();
    g.arc(14 + i * 10, 14, 4, 0, Math.PI * 2);
    g.arc(14 + i * 10, 242, 4, 0, Math.PI * 2);
    g.fill();
  }
  // flowers
  for (let f = 0; f < 6; f++) {
    const cx = 40 + r() * 176, cy = 40 + r() * 176, rad = 14 + r() * 18;
    const col = `hsl(${(r() * 360) | 0},90%,60%)`;
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      g.fillStyle = col;
      g.beginPath();
      g.ellipse(cx + Math.cos(a) * rad * 0.7, cy + Math.sin(a) * rad * 0.7, rad * 0.45, rad * 0.22, a, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "#ffeb3b";
    g.beginPath();
    g.arc(cx, cy, rad * 0.25, 0, Math.PI * 2);
    g.fill();
  }
  // a stylised bird (peacock-ish) silhouette
  g.fillStyle = "#0d47a1";
  g.beginPath();
  g.ellipse(128, 150, 30, 18, -0.3, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(150, 120, 10, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#00bfa5";
  for (let k = 0; k < 5; k++) {
    g.beginPath();
    g.ellipse(95 - k * 6, 165 + k * 6, 20, 6, 0.6 + k * 0.15, 0, Math.PI * 2);
    g.fill();
  }
  return tex(c, false);
}

/** Dented local bus livery with a fictional company name. */
export function busLivery(seed: number): THREE.CanvasTexture {
  const [c, g] = canvas(1024, 256);
  const r = rng(seed);
  const schemes = [
    ["#c62828", "#fdd835", "বিশাল পরিবহন"],
    ["#1565c0", "#ffffff", "রাজধানী সিটি সার্ভিস"],
    ["#2e7d32", "#fdd835", "গুলিস্তান-গাবতলী লোকাল"],
    ["#6a1b9a", "#ff8f00", "শিকড় পরিবহন"],
    ["#ef6c00", "#263238", "আলিফ স্পেশাল"],
  ];
  const [base, stripe, name] = schemes[(r() * schemes.length) | 0];
  g.fillStyle = base;
  g.fillRect(0, 0, 1024, 256);
  g.fillStyle = stripe;
  g.fillRect(0, 150, 1024, 26);
  g.fillRect(0, 190, 1024, 8);
  // window band
  g.fillStyle = "#1d2228";
  for (let x = 20; x < 1000; x += 92) g.fillRect(x, 20, 80, 100);
  g.fillStyle = "rgba(255,255,255,0.08)";
  for (let x = 20; x < 1000; x += 92) g.fillRect(x + 4, 24, 20, 92);
  g.fillStyle = stripe;
  g.font = `bold 40px ${BN_FONT}`;
  g.fillText(name, 40, 236);
  // scrapes and rust
  for (let i = 0; i < 60; i++) {
    g.strokeStyle = `rgba(${r() < 0.5 ? "40,30,20" : "200,200,200"},${0.2 + r() * 0.4})`;
    g.lineWidth = 1 + r() * 2;
    g.beginPath();
    const x = r() * 1024, y = 120 + r() * 136;
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 120, y + (r() - 0.5) * 10);
    g.stroke();
  }
  for (let i = 0; i < 12; i++) {
    g.fillStyle = "rgba(120,60,20,0.35)";
    g.beginPath();
    g.ellipse(r() * 1024, 200 + r() * 56, 10 + r() * 30, 6 + r() * 12, 0, 0, Math.PI * 2);
    g.fill();
  }
  return tex(c, false);
}

/** Painted truck back with "Horn Please" and floral art. */
export function truckBack(seed: number): THREE.CanvasTexture {
  const [c, g] = canvas(256, 256);
  const r = rng(seed);
  g.fillStyle = ["#fdd835", "#e53935", "#43a047", "#1e88e5"][(r() * 4) | 0];
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = "#1a237e";
  g.fillRect(0, 0, 256, 50);
  g.fillStyle = "#fff";
  g.font = "bold 30px Arial";
  g.textAlign = "center";
  g.fillText("HORN PLEASE", 128, 36);
  g.font = `bold 26px ${BN_FONT}`;
  g.fillStyle = "#b71c1c";
  g.fillText("আল্লাহ ভরসা", 128, 110);
  g.fillStyle = "#1b5e20";
  g.font = `bold 20px ${BN_FONT}`;
  g.fillText("মায়ের দোয়া", 128, 150);
  g.fillStyle = "#000";
  g.font = "bold 18px Arial";
  g.fillText("USE DIPPER AT NIGHT", 128, 230);
  for (let i = 0; i < 6; i++) {
    g.fillStyle = `hsl(${(r() * 360) | 0},90%,55%)`;
    g.beginPath();
    g.arc(20 + i * 43, 185, 12, 0, Math.PI * 2);
    g.fill();
  }
  return tex(c, false);
}

export function checkPattern(c1: string, c2: string, c3: string, scale = 16): THREE.CanvasTexture {
  const [c, g] = canvas(128, 128);
  g.fillStyle = c1;
  g.fillRect(0, 0, 128, 128);
  g.globalAlpha = 0.55;
  g.fillStyle = c2;
  for (let i = 0; i < 128; i += scale) {
    g.fillRect(i, 0, scale / 2, 128);
    g.fillRect(0, i, 128, scale / 2);
  }
  g.fillStyle = c3;
  g.globalAlpha = 0.6;
  for (let i = scale / 4; i < 128; i += scale) {
    g.fillRect(i, 0, 2, 128);
    g.fillRect(0, i, 128, 2);
  }
  g.globalAlpha = 1;
  return tex(c);
}

export function printPattern(bg: string, fg: string, seed: number): THREE.CanvasTexture {
  const [c, g] = canvas(128, 128);
  const r = rng(seed);
  g.fillStyle = bg;
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 30; i++) {
    g.fillStyle = fg;
    const x = r() * 128, y = r() * 128;
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      g.beginPath();
      g.arc(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 2.5, 0, Math.PI * 2);
      g.fill();
    }
  }
  return tex(c);
}

/** Yellow-on-black style number plate (fictional numbers). */
export function plateTexture(seed: number): THREE.CanvasTexture {
  const [c, g] = canvas(256, 96);
  const r = rng(seed);
  g.fillStyle = "#f5f5f5";
  g.fillRect(0, 0, 256, 96);
  g.strokeStyle = "#111";
  g.lineWidth = 4;
  g.strokeRect(3, 3, 250, 90);
  g.fillStyle = "#111";
  g.textAlign = "center";
  g.font = `bold 26px ${BN_FONT}`;
  g.fillText("ঢাকা মেট্রো-গ", 128, 36);
  const digits = "০১২৩৪৫৬৭৮৯";
  let num = "";
  for (let i = 0; i < 6; i++) num += digits[(r() * 10) | 0] + (i === 1 ? "-" : "");
  g.font = `bold 32px ${BN_FONT}`;
  g.fillText(num, 128, 80);
  return tex(c, false);
}

/** Iron compound railing: vertical bars with top and bottom rails on transparent ground; u = metres. */
export function railingTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(64, 64);
  g.clearRect(0, 0, 64, 64);
  g.fillStyle = "#ffffff";
  g.fillRect(0, 2, 64, 5);
  g.fillRect(0, 56, 64, 5);
  for (let x = 2; x < 64; x += 8) g.fillRect(x, 0, 3, 64);
  return tex(c);
}

/** Zebra crossing bars on transparent ground, worn at the edges; u = metres across the road. */
export function zebraTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(64, 64);
  const r = rng(31);
  g.clearRect(0, 0, 64, 64);
  g.fillStyle = "#f2efe6";
  g.fillRect(4, 0, 30, 64);
  // wear: chipped paint
  g.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 60; i++) g.fillRect(4 + r() * 30, r() * 64, 1 + r() * 3, 1 + r() * 3);
  g.globalCompositeOperation = "source-over";
  return tex(c);
}

// Roadside hoardings: 2x4 grid of 512x256 billboard faces, all made-up brands
const HOARDINGS: [string, string, string, string, string][] = [
  ["ঝলক মোবাইল", "৫জি এখন সারা দেশে", "#d81b60", "#ffffff", "#ffd54f"],
  ["সোনালী চা", "এক কাপেই চাঙ্গা", "#1b5e20", "#fff8e1", "#ffca28"],
  ["নদী সিমেন্ট", "মজবুত বাড়ির ভিত", "#0d47a1", "#ffffff", "#90caf9"],
  ["তারা বিস্কুট", "মুচমুচে স্বাদ", "#e65100", "#fffde7", "#ffeb3b"],
  ["বৃষ্টি পেইন্ট", "রঙে রঙে নতুন ঘর", "#6a1b9a", "#ffffff", "#ce93d8"],
  ["সবুজ ব্যাংক", "সঞ্চয়ে নিশ্চিন্ত ভবিষ্যৎ", "#00695c", "#ffffff", "#a5d6a7"],
  ["আলো এলইডি", "বিদ্যুৎ বাঁচান", "#212121", "#ffeb3b", "#fff59d"],
  ["মেঘনা সাবান", "ঝকঝকে পরিষ্কার", "#0277bd", "#ffffff", "#b3e5fc"],
];

export function hoardingTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(1024, 1024);
  const r = rng(77);
  HOARDINGS.forEach(([t1, t2, bg, fg, acc], i) => {
    const x = (i % 2) * 512, y = Math.floor(i / 2) * 256;
    g.fillStyle = bg;
    g.fillRect(x, y, 512, 256);
    // a bold diagonal band and a round "product" badge
    g.fillStyle = acc;
    g.beginPath();
    g.moveTo(x + 330, y);
    g.lineTo(x + 420, y);
    g.lineTo(x + 340, y + 256);
    g.lineTo(x + 250, y + 256);
    g.fill();
    g.beginPath();
    g.arc(x + 430, y + 128, 62, 0, Math.PI * 2);
    g.fillStyle = fg;
    g.fill();
    g.beginPath();
    g.arc(x + 430, y + 128, 46, 0, Math.PI * 2);
    g.fillStyle = bg;
    g.fill();
    g.fillStyle = fg;
    g.textBaseline = "middle";
    g.font = `bold 58px ${BN_FONT}`;
    g.fillText(t1, x + 24, y + 92);
    g.font = `bold 30px ${BN_FONT}`;
    g.fillText(t2, x + 26, y + 168);
    // sun-faded patches and grime streaks
    for (let k = 0; k < 14; k++) {
      g.fillStyle = `rgba(255,255,255,${0.03 + r() * 0.05})`;
      g.fillRect(x + r() * 480, y + r() * 220, 20 + r() * 60, 10 + r() * 40);
    }
    for (let k = 0; k < 10; k++) {
      g.fillStyle = "rgba(0,0,0,0.07)";
      g.fillRect(x + r() * 510, y + 200 + r() * 40, 2, 56);
    }
    // steel frame edge
    g.strokeStyle = "#3a3a3a";
    g.lineWidth = 8;
    g.strokeRect(x + 4, y + 4, 504, 248);
  });
  return tex(c, false);
}

// Real business names from OpenStreetMap, painted onto one sign sheet per tile. Colours follow the kind
// of business so a pharmacy, a bank and a sweet shop read differently from across the road.
const SIGN_COLOURS: Record<string, [string, string]> = {
  pharmacy: ["#1b7a3e", "#ffffff"], hospital: ["#ffffff", "#c62828"], clinic: ["#ffffff", "#1565c0"],
  bank: ["#0d3b66", "#ffffff"], atm: ["#0d3b66", "#ffd54f"], restaurant: ["#b71c1c", "#fff3e0"],
  fast_food: ["#e65100", "#ffffff"], cafe: ["#4e342e", "#ffe0b2"], clothes: ["#6a1b9a", "#ffffff"],
  jewelry: ["#7b5800", "#fff8e1"], mobile_phone: ["#00838f", "#ffffff"], electronics: ["#263238", "#80deea"],
  supermarket: ["#2e7d32", "#ffeb3b"], convenience: ["#f9a825", "#3e2723"], bakery: ["#ffcc80", "#4e342e"],
  confectionery: ["#ad1457", "#fff"], school: ["#283593", "#fff"], fuel: ["#c62828", "#fff"],
  metro: ["#006a4e", "#ffffff"], bus: ["#0b5d57", "#ffffff"], street: ["#0a5c36", "#ffffff"],
  building: ["#f4f2ea", "#0d2f5e"], mosque: ["#f4f2ea", "#1b5e20"],
};
const SIGN_FALLBACK: [string, string][] = [["#fdd835", "#b71c1c"], ["#ffffff", "#1a237e"], ["#c62828", "#ffffff"], ["#1e88e5", "#ffffff"], ["#2e7d32", "#ffffff"]];

/** One 512x64 cell per name, two cells per row. Returns the texture, its glow map and each cell's uv rect. */
export function nameSignSheet(names: { en: string; bn: string; kind: string }[]): { map: THREE.CanvasTexture; glow: THREE.CanvasTexture; cells: AtlasRect[] } {
  const rows = Math.max(1, Math.ceil(names.length / 2));
  const H = Math.min(2048, 1 << Math.ceil(Math.log2(rows * 64)));
  const [c, g] = canvas(1024, H);
  const [ce, ge] = canvas(1024, H);
  ge.fillStyle = "#000";
  ge.fillRect(0, 0, 1024, H);
  const cells: AtlasRect[] = [];
  names.forEach(({ en, bn, kind }, i) => {
    const x = (i % 2) * 512, y = Math.floor(i / 2) * 64;
    if (y + 64 > H) return;
    let h = 0;
    for (const ch of en) h = (h * 31 + ch.charCodeAt(0)) | 0;
    const [bg, fg] = SIGN_COLOURS[kind] ?? SIGN_FALLBACK[Math.abs(h) % SIGN_FALLBACK.length];
    g.fillStyle = bg;
    g.fillRect(x, y, 512, 64);
    g.fillStyle = "rgba(255,255,255,0.14)";
    g.fillRect(x, y, 512, 5);
    g.fillStyle = fg;
    g.textBaseline = "middle";
    const fit = (text: string, font: (px: number) => string, px: number, max: number) => {
      let s = px;
      g.font = font(s);
      while (s > 10 && g.measureText(text).width > max) g.font = font(--s);
    };
    // official boards (streets, stations, institutions) centre their lettering; shop boards run from the left
    const centred = kind === "street" || kind === "building" || kind === "mosque" || kind === "metro" || kind === "bus";
    g.textAlign = centred ? "center" : "left";
    const tx = centred ? x + 256 : x + 12;
    if (bn && !en) {
      fit(bn, (px) => `bold ${px}px ${BN_FONT}`, 38, 490);
      g.fillText(bn, tx, y + 33);
    } else if (bn) {
      fit(bn, (px) => `bold ${px}px ${BN_FONT}`, 34, 490);
      g.fillText(bn, tx, y + 25);
      fit(en, (px) => `bold ${px}px Arial, sans-serif`, 15, 490);
      g.fillText(en, centred ? tx : x + 14, y + 53);
    } else {
      fit(en, (px) => `bold ${px}px Arial, sans-serif`, 36, 490);
      g.fillText(en, tx, y + 34);
    }
    g.textAlign = "left";
    g.strokeStyle = "rgba(0,0,0,0.35)";
    g.lineWidth = 3;
    g.strokeRect(x + 1.5, y + 1.5, 509, 61);
    ge.fillStyle = bg;
    ge.globalAlpha = 0.55;
    ge.fillRect(x, y, 512, 64);
    ge.globalAlpha = 1;
    cells.push({ u0: x / 1024, u1: (x + 512) / 1024, v0: 1 - (y + 64) / H, v1: 1 - y / H });
  });
  return { map: tex(c, false), glow: tex(ce, false), cells };
}
