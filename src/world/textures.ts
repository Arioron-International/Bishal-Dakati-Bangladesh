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
export function asphaltTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(512, 1024);
  const r = rng(11);
  g.fillStyle = "#47464a";
  g.fillRect(0, 0, 512, 1024);
  noise(g, 512, 1024, 60000, r, 0.35, 30, 95);
  // repair patches (darker and lighter tar)
  for (let i = 0; i < 14; i++) {
    g.fillStyle = r() < 0.5 ? "rgba(25,25,28,0.55)" : "rgba(95,92,88,0.4)";
    const w = 40 + r() * 160, h = 40 + r() * 220;
    g.fillRect(r() * 512 - 20, r() * 1024, w, h);
  }
  // cracks
  g.strokeStyle = "rgba(18,18,18,0.75)";
  for (let i = 0; i < 40; i++) {
    g.lineWidth = 0.8 + r() * 1.4;
    g.beginPath();
    let x = r() * 512, y = r() * 1024;
    g.moveTo(x, y);
    for (let k = 0; k < 8; k++) {
      x += (r() - 0.5) * 40;
      y += (r() - 0.5) * 40;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  // dusty edges (brown dirt creeping in)
  for (const side of [0, 1]) {
    const grad = g.createLinearGradient(side ? 512 : 0, 0, side ? 430 : 82, 0);
    grad.addColorStop(0, "rgba(140,115,85,0.85)");
    grad.addColorStop(1, "rgba(140,115,85,0)");
    g.fillStyle = grad;
    g.fillRect(side ? 430 : 0, 0, 82, 1024);
  }
  // faded centre dashes
  g.fillStyle = "rgba(225,220,200,0.55)";
  for (let y = 0; y < 1024; y += 256) g.fillRect(250, y + 20, 12, 130);
  // oil stains
  for (let i = 0; i < 10; i++) {
    g.fillStyle = "rgba(10,10,12,0.25)";
    g.beginPath();
    g.ellipse(150 + r() * 212, r() * 1024, 10 + r() * 25, 20 + r() * 40, r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  return tex(c);
}

export function paverTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 256);
  const r = rng(3);
  g.fillStyle = "#8d877c";
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32)
    for (let x = 0; x < 256; x += 32) {
      const v = 120 + r() * 40;
      g.fillStyle = `rgb(${v},${v - 6},${v - 14})`;
      g.fillRect(x + 1, y + 1, 30, 30);
    }
  noise(g, 256, 256, 6000, r, 0.25, 40, 120);
  return tex(c);
}

export function groundTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(512, 512);
  const r = rng(5);
  g.fillStyle = "#7d7362";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 80; i++) {
    g.fillStyle = r() < 0.5 ? "rgba(90,105,60,0.25)" : "rgba(120,100,75,0.3)";
    g.beginPath();
    g.ellipse(r() * 512, r() * 512, 20 + r() * 60, 20 + r() * 60, 0, 0, Math.PI * 2);
    g.fill();
  }
  noise(g, 512, 512, 30000, r, 0.25, 50, 140);
  return tex(c);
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

/** Facade tile: 4 bays x 4 floors (12m x 12.8m). White base so vertex colours tint it.
 *  Returns colour map + emissive map (lit windows at night). */
export function facadeTextures(): { map: THREE.CanvasTexture; emissive: THREE.CanvasTexture; rough: THREE.CanvasTexture } {
  const W = 512, H = 512;
  const [c, g] = canvas(W, H);
  const [ce, ge] = canvas(W, H);
  const [cr, gr] = canvas(W, H);
  const r = rng(21);
  g.fillStyle = "#faf7f2";
  g.fillRect(0, 0, W, H);
  ge.fillStyle = "#000";
  ge.fillRect(0, 0, W, H);
  gr.fillStyle = "#d4d4d4"; // clean painted plaster
  gr.fillRect(0, 0, W, H);
  noise(g, W, H, 14000, r, 0.07, 180, 245);
  const bayW = W / 4, floorH = H / 4;
  for (let fy = 0; fy < 4; fy++) {
    for (let bx = 0; bx < 4; bx++) {
      const x0 = bx * bayW, y0 = fy * floorH;
      const kind = r();
      const wx = x0 + 18, wy = y0 + 22, ww = bayW - 36, wh = floorH - 52;
      // window frame / sill
      g.fillStyle = "#e6e1d8";
      g.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
      // sky-reflective tinted glass
      const wg = g.createLinearGradient(0, wy, 0, wy + wh);
      wg.addColorStop(0, "#5c7e96");
      wg.addColorStop(0.55, "#3d566b");
      wg.addColorStop(1, "#2a3b4a");
      g.fillStyle = wg;
      g.fillRect(wx, wy, ww, wh);
      gr.fillStyle = "#262626";
      gr.fillRect(wx, wy, ww, wh);
      // curtains (colourful, very Dhaka)
      if (r() < 0.6) {
        const cols = ["#d9534f", "#f0ad4e", "#428bca", "#5cb85c", "#e07a9f", "#f5d042", "#9b89d9"];
        g.fillStyle = cols[(r() * cols.length) | 0];
        g.globalAlpha = 0.72;
        g.fillRect(wx + 2, wy + 2, ww * (0.28 + r() * 0.55), wh - 4);
        g.globalAlpha = 1;
      }
      // lit window at night
      if (r() < 0.52) {
        const warm = r() < 0.72;
        ge.fillStyle = warm ? "#ffd27d" : "#dff2ff";
        ge.globalAlpha = 0.55 + r() * 0.45;
        ge.fillRect(wx, wy, ww, wh);
        ge.globalAlpha = 1;
      }
      // subtle window grill / mullions
      g.strokeStyle = "rgba(55,60,68,0.65)";
      g.lineWidth = 1.5;
      for (let gx = wx + 12; gx < wx + ww; gx += 14) {
        g.beginPath();
        g.moveTo(gx, wy);
        g.lineTo(gx, wy + wh);
        g.stroke();
      }
      g.strokeRect(wx, wy, ww, wh);
      if (kind < 0.32) {
        // balcony slab + railing + potted plants / laundry
        g.fillStyle = "#ece7de";
        g.fillRect(x0 + 6, wy + wh, bayW - 12, 10);
        g.fillStyle = "rgba(75,78,84,0.85)";
        for (let gx = x0 + 8; gx < x0 + bayW - 8; gx += 8) g.fillRect(gx, wy + wh - 20, 2, 20);
        g.fillRect(x0 + 6, wy + wh - 22, bayW - 12, 3);
        if (r() < 0.65) {
          // green balcony plants + colourful laundry
          g.fillStyle = "#4c9a3e";
          g.fillRect(x0 + 10, wy + wh - 14, 16, 12);
          g.fillStyle = "#e85d4a";
          g.fillRect(x0 + 13, wy + wh - 17, 5, 5);
          const cols = ["#e53935", "#1e88e5", "#fdd835", "#43a047", "#f06292", "#fff"];
          for (let k = 0; k < 3; k++) {
            g.fillStyle = cols[(r() * cols.length) | 0];
            g.fillRect(x0 + 32 + k * 20, wy + wh - 38, 13, 16 + r() * 8);
          }
        }
      } else if (kind < 0.48) {
        // split AC unit
        g.fillStyle = "#f2f2f2";
        g.fillRect(wx + ww - 36, wy + wh + 4, 34, 18);
        g.fillStyle = "#9aa0a6";
        g.fillRect(wx + ww - 30, wy + wh + 8, 22, 10);
      }
    }
    // crisp floor slab line
    g.fillStyle = "rgba(0,0,0,0.08)";
    g.fillRect(0, fy * floorH + floorH - 5, W, 5);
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

export function roofTexture(): THREE.CanvasTexture {
  const [c, g] = canvas(256, 256);
  const r = rng(31);
  g.fillStyle = "#bcb4a8";
  g.fillRect(0, 0, 256, 256);
  noise(g, 256, 256, 6000, r, 0.14, 150, 220);
  g.strokeStyle = "rgba(90,82,74,0.12)";
  g.lineWidth = 1;
  for (let i = 0; i < 256; i += 32) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.stroke();
    g.beginPath(); g.moveTo(0, i); g.lineTo(256, i); g.stroke();
  }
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
      // open shop: warm interior, shelves of colourful goods
      g.fillStyle = "#3a2a1a";
      g.fillRect(x, y, 256, 256);
      for (let s = 0; s < 4; s++) {
        g.fillStyle = "#5d4630";
        g.fillRect(x + 10, y + 40 + s * 50, 236, 6);
        for (let k = 0; k < 18; k++) {
          g.fillStyle = `hsl(${(r() * 360) | 0},70%,55%)`;
          g.fillRect(x + 14 + k * 13, y + 14 + s * 50, 10, 24);
        }
      }
      g.fillStyle = "#c8b08a";
      g.fillRect(x, y + 216, 256, 40); // counter
      ge.fillStyle = "#ffcf8a";
      ge.globalAlpha = 0.3;
      ge.fillRect(x + 14, y + 40, 228, 170);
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
