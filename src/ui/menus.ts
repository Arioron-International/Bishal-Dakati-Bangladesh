import "./ui.css";
import type { Settings } from "../core/settings";
import type { Blip, CityMap } from "./map";
import { formatClock, formatMoney } from "./format";

const LOGO = (cls = "") => `
  <div class="logo ${cls}">
    <span class="bnl">বিশাল ডাকাতি</span>
    <span class="en"><i class="flag"></i>Bishal Dakati · Bangladesh</span>
  </div>`;

const TIPS: [string, string][] = [
  ["TIP", "Bangladesh drives on the left. The traffic doesn't care, but the police might."],
  ["টিপস", "রিকশাওয়ালা মামার সাথে ভাড়া নিয়ে তর্ক করবেন না। উনি জিতবেন।"],
  ["TIP", "Potholes on Dhaka roads are real. Hit one at 80 km/h and your suspension will remember it."],
  ["TIP", "Press F, or gamepad Y, next to any vehicle to take it. The driver will have opinions."],
  ["টিপস", "বৃষ্টি হলে রাস্তা পিচ্ছিল। আর হাতিরঝিলের দিকে গেলে সাঁতার জানা ভালো।"],
  ["TIP", "Lose the police by breaking line of sight. Narrow lanes in old neighbourhoods are your friend."],
  ["TIP", "Save at the Hatirjheel hideout with G. Free Roam autosaves your cash and car, and can be resumed from the main menu."],
  ["TIP", "Stop at the Dhanmondi garage to repair a damaged vehicle for 500 taka. Press G or click the right stick."],
  ["TIP", "In Free Roam, look for the teal R at Karwan Bazar. Start the timed street race in a stopped vehicle."],
  ["TIP", "Hold Shift while accelerating for a nitro burst. Boost recharges while you cruise."],
  ["TIP", "Tab (gamepad RB) switches between Mushfiq and Meherin when you're not on a job."],
  ["TIP", "CNGs are small, nippy and fit through traffic. Buses are big, slow and win every argument."],
  ["টিপস", "ট্রাফিক সিগন্যাল সাজানোর জন্য। কেউ মানে না। তবুও সাবধান।"],
  ["TIP", "Open the map with M or gamepad Back, then click anywhere to set a GPS waypoint."],
  ["TIP", "The city is built from real OpenStreetMap data of central Dhaka. Your neighbourhood might be in here."],
];

const CONTROLS = `
  <div class="keys">
    <h3>ON FOOT</h3>
    <div>Move<span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd></span></div>
    <div>Sprint<span><kbd>Shift</kbd></span></div>
    <div>Jump<span><kbd>Space</kbd></span></div>
    <div>Punch<span><kbd>LMB</kbd></span></div>
    <div>Enter / steal vehicle<span><kbd>F</kbd></span></div>
    <div>Switch character<span><kbd>Tab</kbd></span></div>
    <h3>DRIVING</h3>
    <div>Accelerate / reverse<span><kbd>W</kbd><kbd>S</kbd></span></div>
    <div>Steer<span><kbd>A</kbd><kbd>D</kbd></span></div>
    <div>Handbrake<span><kbd>Space</kbd></span></div>
    <div>Nitro boost<span><kbd>Shift</kbd></span></div>
    <div>Horn<span><kbd>H</kbd></span></div>
    <div>Exit vehicle<span><kbd>F</kbd></span></div>
    <div>Flip / reset<span><kbd>R</kbd></span></div>
    <div>Toggle hood / chase camera<span><kbd>V</kbd></span></div>
    <div>Repair at Dhanmondi garage<span><kbd>G</kbd></span></div>
    <div>Look behind<span><kbd>C</kbd></span></div>
    <div>Siren (police)<span><kbd>E</kbd></span></div>
    <h3>GENERAL</h3>
    <div>Camera<span>Mouse</span></div>
    <div>Map<span><kbd>M</kbd></span></div>
    <div>Pause<span><kbd>Esc</kbd></span></div>
    <div>Save / repair / start street race<span><kbd>G</kbd></span></div>
    <div>Skip cutscene<span><kbd>Enter</kbd></span></div>
    <h3>GAMEPAD CONTROLS</h3>
    <div>Move / steer<span><kbd>Left stick</kbd></span></div>
    <div>Look around<span><kbd>Right stick</kbd></span></div>
    <div>Jump / handbrake<span><kbd>A</kbd></span></div>
    <div>Enter / exit vehicle<span><kbd>Y</kbd></span></div>
    <div>Punch<span><kbd>X</kbd></span></div>
    <div>Flip / reset vehicle<span><kbd>B</kbd></span></div>
    <div>Toggle hood / chase camera<span><kbd>D-pad ↓</kbd></span></div>
    <div>Repair at Dhanmondi garage<span><kbd>RS click</kbd></span></div>
    <div>Accelerate / reverse<span><kbd>RT</kbd><kbd>LT</kbd></span></div>
    <div>Nitro boost<span><kbd>LS click</kbd></span></div>
    <div>Horn / switch character<span><kbd>LB</kbd><kbd>RB</kbd></span></div>
    <div>Map / pause<span><kbd>Back</kbd><kbd>Start</kbd></span></div>
    <div>Sprint<span><kbd>LS click</kbd></span></div>
    <div>Save / repair / start street race<span><kbd>RS click</kbd></span></div>
  </div>`;

const CREDITS = `
  <div class="credits">
    ${LOGO("small")}
    <h3>A VORTARZ GAMES PRODUCTION</h3>
    <p>Arioron International</p>
    <h3>MAP DATA</h3>
    <p>Streets, buildings, water and parks of central Dhaka: © OpenStreetMap contributors, available under the Open Database License (ODbL). openstreetmap.org/copyright</p>
    <h3>TECHNOLOGY</h3>
    <p>Three.js (MIT) · Rapier physics by Dimforge (Apache-2.0) · Vite · TypeScript</p>
    <h3>NOTICE</h3>
    <p>This is a work of fiction. All characters, businesses, brands, political parties, posters and events in this game are fictional. Any resemblance to real persons or organisations is coincidental. Real place names are used for geography only.</p>
    <p>Rated 18+. Contains strong language, violence and crime. Please don't drive like this in real life — Dhaka has enough of that already.</p>
  </div>`;

/** Painted Dhaka-at-dusk skyline for the loading screen. */
function paintSkyline(c: HTMLCanvasElement): void {
  const W = (c.width = innerWidth * Math.min(devicePixelRatio, 1.5));
  const H = (c.height = innerHeight * Math.min(devicePixelRatio, 1.5));
  const g = c.getContext("2d")!;
  // flat poster-style sky bands, like a rickshaw-art backboard
  const bands: [number, string][] = [[0, "#2b2340"], [0.3, "#5a2e55"], [0.48, "#b8443f"], [0.62, "#e8803f"], [0.74, "#f3b45a"]];
  for (let i = 0; i < bands.length; i++) {
    const y0 = bands[i][0] * H, y1 = (bands[i + 1]?.[0] ?? 1) * H;
    g.fillStyle = bands[i][1];
    g.fillRect(0, y0, W, y1 - y0 + 1);
  }
  // flat sun disc
  g.fillStyle = "#ffe2a0";
  g.beginPath();
  g.arc(W * 0.68, H * 0.62, H * 0.07, 0, Math.PI * 2);
  g.fill();
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const layer = (base: number, maxH: number, col: string, details: boolean) => {
    g.fillStyle = col;
    let x = -20;
    while (x < W + 20) {
      const w = 30 + r() * 90;
      const h = maxH * (0.35 + r() * 0.65);
      const top = base - h;
      g.fillRect(x, top, w, H - top);
      if (details) {
        // water tanks, dish antennas, rebar
        if (r() < 0.6) g.fillRect(x + w * 0.2, top - 12, 14, 12);
        if (r() < 0.4) g.fillRect(x + w * 0.6, top - 22, 2, 22);
        if (r() < 0.15) {
          // mosque dome + minaret
          g.beginPath();
          g.arc(x + w / 2, top, w * 0.32, Math.PI, 0);
          g.fill();
          g.fillRect(x + w * 0.85, top - 70, 6, 70);
          g.beginPath();
          g.arc(x + w * 0.85 + 3, top - 70, 6, Math.PI, 0);
          g.fill();
        }
        // lit windows
        g.fillStyle = "rgba(255,200,120,.55)";
        for (let wy = top + 10; wy < base; wy += 14)
          for (let wx = x + 5; wx < x + w - 6; wx += 11) if (r() < 0.16) g.fillRect(wx, wy, 5, 7);
        g.fillStyle = col;
      }
      x += w + r() * 4;
    }
  };
  layer(H * 0.74, H * 0.32, "#5a2747", false);
  layer(H * 0.82, H * 0.36, "#2b1428", true);
  layer(H * 0.93, H * 0.22, "#120912", true);
  // tangled electric wires
  g.strokeStyle = "rgba(0,0,0,.85)";
  for (let i = 0; i < 9; i++) {
    g.lineWidth = 1 + r() * 2;
    g.beginPath();
    const y0 = H * (0.55 + r() * 0.2);
    g.moveTo(-10, y0);
    g.quadraticCurveTo(W * (0.3 + r() * 0.4), y0 + 40 + r() * 80, W + 10, y0 + (r() - 0.5) * 60);
    g.stroke();
  }
  // crows
  g.fillStyle = "#000";
  for (let i = 0; i < 14; i++) {
    const bx = W * (0.35 + r() * 0.6), by = H * (0.15 + r() * 0.3), s = 4 + r() * 6;
    g.beginPath();
    g.moveTo(bx - s, by - s * 0.4);
    g.quadraticCurveTo(bx - s / 2, by - s * 0.2, bx, by);
    g.quadraticCurveTo(bx + s / 2, by - s * 0.2, bx + s, by - s * 0.4);
    g.quadraticCurveTo(bx, by + s * 0.25, bx - s, by - s * 0.4);
    g.fill();
  }
}

export class LoadingScreen {
  private readonly el: HTMLDivElement;
  private tipTimer = 0;
  private tipI = Math.floor(Math.random() * TIPS.length);
  private iv = 0;

  constructor() {
    this.el = document.createElement("div");
    this.el.id = "loading";
    this.el.className = "screen";
    this.el.innerHTML = `<canvas class="art" aria-hidden="true"></canvas>
      <div class="logo-wrap">${LOGO()}<div class="edition">AN OPEN-WORLD STORY IN DHAKA</div></div>
      <div class="location"><span class="overline">DHAKA · BANGLADESH</span><strong>Dhaka</strong><small>23.81 N / 90.41 E</small></div>
      <div class="bottom"><div class="tip"></div>
        <div class="progress-copy"><span class="label"></span><span class="percent">0%</span></div>
        <div class="progress" role="progressbar" aria-label="Loading the game" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
      </div><div class="spinner" aria-hidden="true"></div>`;
    document.body.appendChild(this.el);
  }

  show(): void {
    paintSkyline(this.el.querySelector("canvas")!);
    this.el.classList.add("on");
    this.nextTip();
    this.iv = window.setInterval(() => {
      this.tipTimer++;
      if (this.tipTimer % 6 === 0) this.nextTip();
    }, 1000);
  }

  private nextTip(): void {
    const [h, t] = TIPS[this.tipI++ % TIPS.length];
    this.el.querySelector(".tip")!.innerHTML = `<b>${h}</b>${t}`;
  }

  progress(f: number, label: string): void {
    const percent = Math.round(Math.max(0, Math.min(1, f)) * 100);
    this.el.querySelector<HTMLElement>(".progress i")!.style.width = `${percent}%`;
    this.el.querySelector(".progress")!.setAttribute("aria-valuenow", String(percent));
    this.el.querySelector(".percent")!.textContent = `${percent}%`;
    this.el.querySelector(".label")!.textContent = label;
  }

  hide(): void {
    clearInterval(this.iv);
    this.el.classList.remove("on");
  }
}

export interface MenuActions {
  continueStory(): void;
  newStory(): void;
  continueFreeRoam(): void;
  freeRoam(): void;
  settingsChanged(s: Settings, needsReload: boolean): void;
  uiSound(kind: "hover" | "select" | "back"): void;
}

/** Settings / controls / credits overlay used by both the main and pause menus. */
export class Panels {
  private readonly el: HTMLDivElement;
  onClose: (() => void) | null = null;

  constructor(private readonly settings: Settings, private readonly actions: MenuActions) {
    this.el = document.createElement("div");
    this.el.className = "panel";
    document.body.appendChild(this.el);
    this.el.addEventListener("click", (e) => {
      if (e.target === this.el) this.close();
    });
  }

  get open(): boolean {
    return this.el.classList.contains("on");
  }

  close(): void {
    if (!this.open) return;
    this.el.classList.remove("on");
    this.actions.uiSound("back");
    this.onClose?.();
  }

  controls(): void {
    this.show(`<h2>Controls<small>নিয়ন্ত্রণ</small></h2>${CONTROLS}<div class="btns"><button class="btn primary" data-close>Back</button></div>`);
  }

  credits(): void {
    this.show(`${CREDITS}<div class="btns"><button class="btn primary" data-close>Back</button></div>`);
  }

  settingsPanel(): void {
    const s = this.settings;
    const original = s.quality;
    this.show(`<h2>Settings<small>সেটিংস</small></h2>
      <div class="row"><label>Graphics quality<small>Changing quality reloads the city</small></label>
        <select data-k="quality"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="ultra">Ultra</option></select></div>
      <div class="row"><label>Master volume</label><input type="range" min="0" max="1" step="0.05" data-k="volume"></div>
      <div class="row"><label>Music volume</label><input type="range" min="0" max="1" step="0.05" data-k="music"></div>
      <div class="row"><label>Mouse sensitivity</label><input type="range" min="0.2" max="3" step="0.1" data-k="sensitivity"></div>
      <div class="row"><label>Invert look Y</label><input type="checkbox" data-k="invertY"></div>
      <div class="row"><label>Traffic &amp; crowd density<small>Lower this on slower machines</small></label><input type="range" min="0.3" max="1.6" step="0.1" data-k="traffic"></div>
      <div class="row"><label>Subtitles</label><select data-k="subtitles"><option value="both">বাংলা + English</option><option value="bn">বাংলা only</option><option value="en">English only</option></select></div>
      <div class="row"><label>Profanity filter<small>Replaces Bangla gaali with milder lines</small></label><input type="checkbox" data-k="profanityFilter"></div>
      <div class="row"><label>Show FPS</label><input type="checkbox" data-k="showFps"></div>
      <div class="btns"><button class="btn primary" data-close>Done</button></div>`);
    this.el.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[data-k]").forEach((inp) => {
      const k = inp.dataset.k as keyof Settings;
      const v = s[k];
      if (inp instanceof HTMLInputElement && inp.type === "checkbox") inp.checked = v as boolean;
      else inp.value = String(v);
      inp.addEventListener("input", () => {
        const rec = s as unknown as Record<string, unknown>;
        if (inp instanceof HTMLInputElement && inp.type === "checkbox") rec[k] = inp.checked;
        else if (inp instanceof HTMLInputElement && inp.type === "range") rec[k] = Number(inp.value);
        else rec[k] = inp.value;
        this.actions.settingsChanged(s, s.quality !== original);
      });
    });
  }

  private show(html: string): void {
    this.el.innerHTML = `<div class="card">${html}</div>`;
    this.el.classList.add("on");
    this.el.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => this.close()));
    this.actions.uiSound("select");
  }
}

export class MainMenu {
  private readonly el: HTMLDivElement;

  constructor(
    private readonly actions: MenuActions,
    private readonly panels: Panels,
    hasSave: () => boolean,
    hasFreeSave: () => boolean,
  ) {
    this.el = document.createElement("div");
    this.el.id = "menu";
    this.el.className = "screen";
    this.el.innerHTML = `
      <div class="side-panel">
      ${LOGO()}
      <div class="menu-intro">
        <span class="overline">VORTARZ GAMES PRESENTS</span>
        <h1>ঢাকার রাস্তা,<br><span>তোমার গল্প।</span></h1>
        <p>Explore a living Dhaka. Make your own story.</p>
      </div>
      <nav aria-label="Main menu">
        <button class="mi featured" data-a="story">Story Mode<small>গল্প</small></button>
        <div class="sub" data-sub="story">
          <button class="mi" data-a="continue">Continue<small>চালিয়ে যান</small></button>
          <button class="mi" data-a="new">New Game<small>নতুন খেলা</small></button>
        </div>
        <button class="mi" data-a="free">Free Roam<small>ঘুরে বেড়ান</small></button>
        <div class="sub" data-sub="free">
          <button class="mi" data-a="free-continue">Continue Free Roam<small>চালিয়ে যান</small></button>
          <button class="mi" data-a="free-new">New Free Roam<small>নতুন সেশন</small></button>
        </div>
        <button class="mi" data-a="settings">Settings<small>সেটিংস</small></button>
        <button class="mi" data-a="controls">Controls<small>নিয়ন্ত্রণ</small></button>
        <button class="mi" data-a="credits">Credits<small>ক্রেডিট</small></button>
      </nav>
      <div class="foot">v0.9 · Vortarz Games · Arioron International · 18+<br>Map data © OpenStreetMap contributors (ODbL)</div>
      </div>
      <div class="news"><h4>দৈনিক হট্টগোল <small>আজকের ঢাকা</small></h4>
        <div class="item"><div class="bn">হাতিরঝিলে রহস্যময় ডাকাত দল। পুলিশ বলছে "আমরা কাজ করছি।"</div>
          <div class="en">Mystery crew spotted near Hatirjheel. Police say they are "working on it."</div></div>
        <div class="item"><div class="bn">কারওয়ান বাজারের জ্যাম ১৪ বছরে পা দিল। কেক কাটবেন যাত্রীরা।</div>
          <div class="en">Karwan Bazar traffic jam turns 14. Commuters to cut a cake.</div></div>
      </div>`;
    document.body.appendChild(this.el);
    this.el.querySelectorAll<HTMLButtonElement>(".mi").forEach((b) => {
      b.addEventListener("mouseenter", () => actions.uiSound("hover"));
      b.addEventListener("click", () => this.act(b.dataset.a!));
    });
    this.refresh = () => {
      (this.el.querySelector('[data-a="continue"]') as HTMLButtonElement).disabled = !hasSave();
      (this.el.querySelector('[data-a="free-continue"]') as HTMLButtonElement).disabled = !hasFreeSave();
    };
  }

  private refresh: () => void;

  private act(a: string): void {
    this.actions.uiSound("select");
    switch (a) {
      case "story":
        this.el.querySelector('[data-sub="story"]')!.classList.toggle("on");
        break;
      case "free":
        this.el.querySelector('[data-sub="free"]')!.classList.toggle("on");
        break;
      case "continue":
        this.actions.continueStory();
        break;
      case "new":
        this.actions.newStory();
        break;
      case "free-continue":
        this.actions.continueFreeRoam();
        break;
      case "free-new":
        this.actions.freeRoam();
        break;
      case "settings":
        this.panels.settingsPanel();
        break;
      case "controls":
        this.panels.controls();
        break;
      case "credits":
        this.panels.credits();
        break;
    }
  }

  show(): void {
    this.refresh();
    this.el.classList.add("on");
  }

  hide(): void {
    this.el.classList.remove("on");
    this.el.querySelector('[data-sub="story"]')!.classList.remove("on");
    this.el.querySelector('[data-sub="free"]')!.classList.remove("on");
  }
}

export interface PauseInfo {
  who: string;
  money: number;
  hour: number;
  minute: number;
  district: string;
  mission: { title: string; brief: string } | null;
  log: string[];
  player: { x: number; z: number; yaw: number };
  blips: Blip[];
  route: number[] | null;
  waypoint: { x: number; z: number } | null;
}

export interface PauseActions {
  resume(): void;
  quit(): void;
  setWaypoint(p: { x: number; z: number } | null): void;
}

export class PauseMenu {
  private readonly el: HTMLDivElement;
  private readonly canvas: HTMLCanvasElement;
  private view = { cx: 0, cz: 0, zoom: 1 };
  private info: PauseInfo | null = null;
  private drag: { x: number; y: number; cx: number; cz: number; moved: boolean } | null = null;
  private tab = "map";

  constructor(private readonly map: CityMap, actions: PauseActions, panels: Panels, private readonly uiSound: (k: "hover" | "select" | "back") => void) {
    this.el = document.createElement("div");
    this.el.id = "pause";
    this.el.className = "screen";
    this.el.innerHTML = `
      <header><div class="who"></div><div class="meta"><div class="t"></div><div class="m"></div></div></header>
      <div class="tabs">
        <button class="tab on" data-t="map">Map · মানচিত্র</button>
        <button class="tab" data-t="brief">Brief · বিবরণ</button>
        <button class="tab" data-t="game">Game · খেলা</button>
      </div>
      <div class="body">
        <section data-s="map" class="on"><canvas class="bigmap"></canvas>
          <div class="legend"><div><i style="background:#ffd23f"></i>Mission</div><div><i style="background:#ff5fa8"></i>Hideout</div><div><i style="background:#c86bff"></i>Waypoint</div><div><i style="background:#ff3b3b"></i>Police</div></div>
          <div class="maphint">Click to set a waypoint · right-click to clear · drag to pan · scroll to zoom</div></section>
        <section data-s="brief"><div class="brief"></div></section>
        <section data-s="game"><div class="side">
          <button class="mi" data-a="resume">Resume<small>চালিয়ে যান</small></button>
          <button class="mi" data-a="settings">Settings<small>সেটিংস</small></button>
          <button class="mi" data-a="controls">Controls<small>নিয়ন্ত্রণ</small></button>
          <button class="mi" data-a="credits">Credits<small>ক্রেডিট</small></button>
          <button class="mi" data-a="quit">Quit to Main Menu<small>মেনুতে ফিরুন</small></button>
        </div></section>
      </div>
      <footer><span><kbd>Esc</kbd> Resume</span><span><kbd>M</kbd> Map</span><span><kbd>Q</kbd>/<kbd>E</kbd> Tabs</span></footer>`;
    document.body.appendChild(this.el);
    this.canvas = this.el.querySelector("canvas")!;
    this.el.querySelectorAll<HTMLButtonElement>(".tab").forEach((b) => b.addEventListener("click", () => this.setTab(b.dataset.t!)));
    this.el.querySelectorAll<HTMLButtonElement>(".mi").forEach((b) => {
      b.addEventListener("mouseenter", () => uiSound("hover"));
      b.addEventListener("click", () => {
        uiSound("select");
        const a = b.dataset.a;
        if (a === "resume") actions.resume();
        else if (a === "quit") actions.quit();
        else if (a === "settings") panels.settingsPanel();
        else if (a === "controls") panels.controls();
        else if (a === "credits") panels.credits();
      });
    });
    const c = this.canvas;
    c.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      actions.setWaypoint(null);
      if (this.info) this.info.waypoint = null;
      uiSound("back");
    });
    c.addEventListener("mousedown", (e) => {
      if (e.button === 0) this.drag = { x: e.clientX, y: e.clientY, cx: this.view.cx, cz: this.view.cz, moved: false };
    });
    window.addEventListener("mousemove", (e) => {
      if (!this.drag) return;
      const dx = e.clientX - this.drag.x, dy = e.clientY - this.drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) this.drag.moved = true;
      const k = 1 / this.view.zoom / 0.8;
      this.view.cx = this.drag.cx - dx * k;
      this.view.cz = this.drag.cz - dy * k;
    });
    window.addEventListener("mouseup", (e) => {
      if (!this.drag) return;
      if (!this.drag.moved && this.isOpen) {
        const r = c.getBoundingClientRect();
        const dpr = c.width / r.width;
        const p = map.screenToWorld(c.width, c.height, { ...this.view, zoom: this.view.zoom * dpr }, (e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr);
        actions.setWaypoint(p);
        if (this.info) this.info.waypoint = p;
        uiSound("select");
      }
      this.drag = null;
    });
    c.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.view.zoom = Math.min(6, Math.max(0.06, this.view.zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15)));
    }, { passive: false });
  }

  get isOpen(): boolean {
    return this.el.classList.contains("on");
  }

  setTab(t: string): void {
    this.tab = t;
    this.el.querySelectorAll<HTMLElement>(".tab").forEach((b) => b.classList.toggle("on", b.dataset.t === t));
    this.el.querySelectorAll<HTMLElement>("section").forEach((s) => s.classList.toggle("on", s.dataset.s === t));
    this.uiSound("select");
  }

  cycleTab(dir: number): void {
    const tabs = ["map", "brief", "game"];
    this.setTab(tabs[(tabs.indexOf(this.tab) + dir + tabs.length) % tabs.length]);
  }

  open(info: PauseInfo, tab = "map"): void {
    this.info = info;
    this.view = { cx: info.player.x, cz: info.player.z, zoom: 1.4 };
    this.el.querySelector(".who")!.textContent = info.who;
    this.el.querySelector(".meta .t")!.textContent = `${formatClock(info.hour, info.minute)} · ${info.district}`;
    this.el.querySelector(".meta .m")!.textContent = formatMoney(info.money);
    const b = this.el.querySelector(".brief")!;
    b.innerHTML = info.mission
      ? `<h3>${info.mission.title}</h3><p>${info.mission.brief}</p>`
      : `<h3>Free time · অবসর</h3><p>No active job. Find the yellow <b>M</b> markers on the map to start the next one, or just cause some trouble.</p>`;
    b.innerHTML += `<h3 style="margin-top:20px">Recent · সাম্প্রতিক</h3><div class="log">${info.log.slice(-8).reverse().map((l) => `<p>${l}</p>`).join("") || "<p>Nothing yet.</p>"}</div>`;
    this.el.classList.add("on");
    this.setTab(tab);
    this.resize();
  }

  close(): void {
    this.el.classList.remove("on");
  }

  private resize(): void {
    const r = this.canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.round(r.width * dpr));
    this.canvas.height = Math.max(1, Math.round(r.height * dpr));
  }

  /** Called every frame while open. */
  draw(t: number, blips: Blip[], route: number[] | null): void {
    if (!this.isOpen || this.tab !== "map" || !this.info) return;
    const r = this.canvas.getBoundingClientRect();
    if (Math.abs(r.width * Math.min(devicePixelRatio || 1, 2) - this.canvas.width) > 2) this.resize();
    const ctx = this.canvas.getContext("2d")!;
    this.map.drawFull(ctx, { ...this.view, zoom: this.view.zoom * (this.canvas.width / r.width) }, this.info.player, blips, route, t);
  }
}
