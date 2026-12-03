import "./ui.css";
import { formatClock, formatMoney } from "./format";
import type { Blip, CityMap } from "./map";

export interface HudFrame {
  x: number;
  z: number;
  camYaw: number;
  health: number; // 0..1
  armor: number; // 0..1
  money: number;
  wanted: number;
  wantedFlash: boolean;
  wantedSearching: boolean;
  wantedCooling: boolean;
  hour: number;
  minute: number;
  speedKmh: number | null;
  vehicleHealth: number; // 0..1
  nitro: number | null; // 0..1
  blips: Blip[];
  route: number[] | null;
  timer: number | null;
  t: number;
  fps: number | null;
  speedMap: number;
}

export type ResultKind = "wasted" | "busted" | "passed" | "failed";

const STAMPS: Record<ResultKind, string> = {
  wasted: "খতম · FINISHED",
  busted: "গ্রেফতার · ARRESTED",
  passed: "সফল · MISSION PASSED",
  failed: "ব্যর্থ · MISSION FAILED",
};

/** Satirical front-page lines for the fictional "Daily Hullabaloo". */
const HEADLINES: Record<ResultKind, [string, string][]> = {
  wasted: [
    ["রাস্তায় আরেকজন বীর শহীদ, জ্যাম যথারীতি অটুট", "Another road hero falls; the traffic jam survives unharmed"],
    ["হাসপাতালের বিল দেখে রোগী আবার অজ্ঞান", "Patient sees hospital bill, faints a second time"],
    ["প্রত্যক্ষদর্শী: \"আমি তো শুধু ভিডিও করতেছিলাম\"", "Eyewitness: \"I was only filming it\""],
  ],
  busted: [
    ["থানায় চা-নাস্তার খরচ বাড়ল, আসামি হতাশ", "Cost of 'tea money' at the thana goes up; suspect disappointed"],
    ["পুলিশ: \"অপরাধী ধরা পড়েছে, জ্যাম এখনো পলাতক\"", "Police: \"Suspect caught. The traffic jam is still at large\""],
    ["গ্রেফতারের পর আসামির প্রথম প্রশ্ন: \"ওয়াইফাই আছে?\"", "Suspect's first question after arrest: \"Is there Wi-Fi?\""],
  ],
  passed: [
    ["শহরে রহস্যময় দলের নতুন কাণ্ড, পুলিশ বলছে \"তদন্ত চলছে\"", "Mystery crew strikes again; police say \"investigation ongoing\""],
    ["এলাকাবাসী: \"আমরা কিছু দেখি নাই, কিছু শুনি নাই\"", "Locals: \"We saw nothing, we heard nothing\""],
    ["বিশাল ভাই খুশি, এলাকায় মিষ্টি বিতরণ", "Bishal bhai pleased; sweets handed out in the neighbourhood"],
  ],
  failed: [
    ["পরিকল্পনা ছিল, বাস্তবায়ন ছিল না", "There was a plan. There was no execution"],
    ["বিশাল ভাই ফোন ধরছেন না", "Bishal bhai is not picking up the phone"],
  ],
};

const el = <T extends HTMLElement = HTMLElement>(root: ParentNode, sel: string) => root.querySelector(sel) as T;

/** The in-game heads-up display. All DOM, drawn over the WebGL canvas. */
export class Hud {
  readonly root: HTMLDivElement;
  private readonly mini: HTMLCanvasElement;
  private readonly mctx: CanvasRenderingContext2D;
  private readonly big: HTMLDivElement;
  private readonly letterbox: HTMLDivElement;
  private readonly title: HTMLDivElement;
  private readonly fade: HTMLDivElement;
  private fadeT = 0;
  private fadeMid: (() => void) | null = null;
  private shownMoney = 0;
  private lastMoney = -1;
  private deltaTimer = 0;
  private subTimer = 0;
  private helpTimer = 0;
  private areaTimer = 0;
  private vehTimer = 0;
  private switchTimer = 0;
  private hurt = 0;
  private bigTimer = 0;
  private titleTimer = 0;
  private lastArea = "";

  constructor(private readonly map: CityMap) {
    this.root = document.createElement("div");
    this.root.id = "hud";
    this.root.className = "hidden";
    this.root.innerHTML = `
      <div class="hurt"></div>
      <div class="help fade"></div>
      <div class="tr">
        <div class="clock"></div>
        <div class="money"></div>
        <div class="money-delta fade"></div>
        <div class="stars">${"<span>★</span>".repeat(5)}</div>
        <div class="timer fade"></div>
        <div class="gauge fade"><span></span><div><i></i></div></div>
      </div>
      <div class="mini-wrap">
        <div class="mini"><canvas width="440" height="300"></canvas></div>
        <div class="bars"><div class="bar hp"><i></i></div><div class="bar ar"><i></i></div></div>
      </div>
      <div class="area fade"><div class="en"></div><div class="bn"></div><div class="street"></div></div>
      <div class="vehname fade"><div class="en"></div><div class="bn"></div></div>
      <div class="speedo fade"><b>0</b><small>KM/H</small><div class="dmg"><i></i></div><div class="nitro"><span>N₂O</span><i></i></div></div>
      <div class="objective fade"></div>
      <div class="subs fade"><div class="bn"></div><div class="en"></div></div>
      <div class="prompt fade"></div>
      <div class="switch"></div>
      <div class="wp"><i class="pt"></i><div class="d"></div><div class="e"></div></div>
      <div class="fps"></div>`;
    document.body.appendChild(this.root);
    this.mini = el<HTMLCanvasElement>(this.root, ".mini canvas");
    this.mctx = this.mini.getContext("2d")!;

    this.big = document.createElement("div");
    this.big.id = "big";
    document.body.appendChild(this.big);
    this.letterbox = document.createElement("div");
    this.letterbox.id = "letterbox";
    document.body.appendChild(this.letterbox);
    this.title = document.createElement("div");
    this.title.id = "titlecard";
    document.body.appendChild(this.title);
    this.fade = document.createElement("div");
    this.fade.id = "fade";
    document.body.appendChild(this.fade);
    // the subtitles rewrap at a new width: the objective may need to move again
    addEventListener("resize", () => this.clearSubs());
  }

  set visible(v: boolean) {
    this.root.classList.toggle("hidden", !v);
  }

  /**
   * The GPS destination marker: a diamond over the spot while it's on screen, an arrow pinned to the
   * screen edge pointing toward it when it isn't, with distance and rough time underneath. null hides it.
   */
  waypoint(w: { x: number; y: number; off: boolean; angle: number; text: string; eta: string } | null): void {
    const wp = el(this.root, ".wp");
    if (!w) {
      wp.classList.remove("on");
      return;
    }
    wp.classList.add("on");
    wp.classList.toggle("off", w.off);
    wp.style.transform = `translate(${Math.round(w.x)}px, ${Math.round(w.y)}px)`;
    el(wp, ".pt").style.transform = w.off ? `rotate(${w.angle.toFixed(1)}deg)` : "rotate(45deg)";
    el(wp, ".d").textContent = w.text;
    el(wp, ".e").textContent = w.eta;
  }

  set cinematic(v: boolean) {
    this.letterbox.classList.toggle("on", v);
    this.root.querySelector(".mini-wrap")!.classList.toggle("fade", v);
    this.root.querySelector(".tr")!.classList.toggle("fade", v);
  }

  /** Bangla line + English subtitle. mode decides which lines are shown. */
  subtitle(bn: string, en: string, secs = 4, who?: string, mode: "both" | "bn" | "en" = "both"): void {
    const s = el(this.root, ".subs");
    const name = who ? `<span class="who ${who.toLowerCase()}">${who}:</span> ` : "";
    el(s, ".bn").innerHTML = mode === "en" ? "" : name + esc(bn);
    el(s, ".en").innerHTML = mode === "bn" ? "" : (mode === "en" ? name : "") + esc(en);
    s.classList.remove("fade");
    this.subTimer = secs;
    this.clearSubs();
  }

  /** Long subtitles grow upwards: keep the objective sitting above them, never under them. */
  private clearSubs(): void {
    const o = el(this.root, ".objective");
    const s = el(this.root, ".subs");
    o.style.bottom = "";
    if (s.classList.contains("fade") || !s.textContent) return;
    const base = parseFloat(getComputedStyle(o).bottom) || 0;
    const need = innerHeight - s.getBoundingClientRect().top + 10;
    if (need > base) o.style.bottom = need + "px";
  }

  help(html: string, secs = 6): void {
    const h = el(this.root, ".help");
    h.innerHTML = html;
    h.classList.remove("fade");
    this.helpTimer = secs;
  }

  objective(html: string | null): void {
    const o = el(this.root, ".objective");
    if (!html) return o.classList.add("fade");
    o.innerHTML = html;
    o.classList.remove("fade");
  }

  /** A labelled bar under the timer. "good" drains towards red; "bad" fills towards red. null hides it. */
  gauge(label: string | null, value = 0, tone: "good" | "bad" = "good"): void {
    const g = el(this.root, ".gauge");
    g.classList.toggle("fade", label === null);
    if (label === null) return;
    const v = Math.max(0, Math.min(1, value));
    el(g, "span").textContent = label;
    el(g, "i").style.transform = `scaleX(${v.toFixed(3)})`;
    const trouble = tone === "good" ? 1 - v : v;
    g.classList.toggle("warn", trouble > 0.4 && trouble <= 0.7);
    g.classList.toggle("low", trouble > 0.7);
  }

  /** Fade to black with a caption, run `mid` while the screen is dark, then fade back in. */
  fadeThrough(caption: string, mid: () => void): void {
    this.fade.innerHTML = `<span>${esc(caption)}</span>`;
    this.fade.classList.add("on");
    this.fadeT = 2.2;
    this.fadeMid = mid;
  }

  clearFade(): void {
    this.fade.classList.remove("on");
    this.fadeT = 0;
    this.fadeMid = null;
  }

  prompt(html: string | null): void {
    const p = el(this.root, ".prompt");
    if (!html) return p.classList.add("fade");
    if (p.innerHTML !== html) p.innerHTML = html;
    p.classList.remove("fade");
  }

  area(en: string, bn: string, street: string): void {
    if (en === this.lastArea) return;
    this.lastArea = en;
    const a = el(this.root, ".area");
    el(a, ".en").textContent = en;
    el(a, ".bn").textContent = bn;
    el(a, ".street").textContent = street;
    a.classList.remove("fade");
    this.areaTimer = 5;
  }

  street(name: string): void {
    el(this.root, ".area .street").textContent = name;
  }

  vehicle(en: string, bn: string): void {
    const v = el(this.root, ".vehname");
    el(v, ".en").textContent = en;
    el(v, ".bn").textContent = bn;
    v.classList.remove("fade");
    this.vehTimer = 3.5;
  }

  switchSplash(name: string): void {
    const s = el(this.root, ".switch");
    s.textContent = name;
    s.classList.add("on");
    this.switchTimer = 1.6;
  }

  damageFlash(amount: number): void {
    this.hurt = Math.min(1, this.hurt + amount);
  }

  /** Result card (finished / arrested / mission passed / failed), styled as a clipping from a fictional tabloid. */
  showBig(kind: ResultKind, h1: string, h2: string, extra = "", secs = 5): void {
    const [bn, en] = HEADLINES[kind][Math.floor(Math.random() * HEADLINES[kind].length)];
    this.big.className = `on ${kind}`;
    this.big.innerHTML = `<div class="paper">
      <div class="mast"><b class="bn">দৈনিক হট্টগোল</b><span>ঢাকা · দাম ৫ টাকা</span></div>
      <div class="stamp">${STAMPS[kind]}</div>
      <h1 class="bn">${h1}</h1><h2>${esc(h2)}</h2>
      <div class="head"><span class="bn">${bn}</span><small>${en}</small></div>${extra}</div>`;
    this.bigTimer = secs;
  }

  hideBig(): void {
    this.big.className = "";
    this.bigTimer = 0;
  }

  titleCard(t1: string, t2: string, t3: string, secs = 6): void {
    this.title.innerHTML = `<div class="t1">${t1}</div><div class="t3">${t3}</div><div class="t2">${t2}</div>`;
    this.title.classList.add("on");
    this.titleTimer = secs;
  }

  update(dt: number, f: HudFrame): void {
    // timers
    const fadeAfter = (t: number, sel: string) => {
      if (t <= 0) el(this.root, sel).classList.add("fade");
    };
    const subsOn = this.subTimer > 0;
    this.subTimer -= dt;
    fadeAfter(this.subTimer, ".subs");
    if (subsOn && this.subTimer <= 0) this.clearSubs();
    this.helpTimer -= dt;
    fadeAfter(this.helpTimer, ".help");
    this.areaTimer -= dt;
    fadeAfter(this.areaTimer, ".area");
    this.vehTimer -= dt;
    fadeAfter(this.vehTimer, ".vehname");
    this.switchTimer -= dt;
    if (this.switchTimer <= 0) el(this.root, ".switch").classList.remove("on");
    if (this.bigTimer > 0) {
      this.bigTimer -= dt;
      if (this.bigTimer <= 0) this.hideBig();
    }
    if (this.titleTimer > 0) {
      this.titleTimer -= dt;
      if (this.titleTimer <= 0) this.title.classList.remove("on");
    }
    if (this.fadeT > 0) {
      this.fadeT -= dt;
      if (this.fadeT < 1.5 && this.fadeMid) {
        this.fadeMid();
        this.fadeMid = null;
      }
      if (this.fadeT <= 0) this.fade.classList.remove("on");
    }
    this.hurt = Math.max(0, this.hurt - dt * 0.8);
    el(this.root, ".hurt").style.opacity = String(Math.max(this.hurt, f.health < 0.25 ? 0.35 + Math.sin(f.t * 5) * 0.15 : 0));

    el(this.root, ".clock").textContent = formatClock(f.hour, f.minute);

    // money counter rolls towards the real value
    if (this.lastMoney < 0) this.shownMoney = f.money;
    if (f.money !== this.lastMoney && this.lastMoney >= 0) {
      const d = f.money - this.lastMoney;
      const md = el(this.root, ".money-delta");
      md.textContent = (d > 0 ? "+" : "-") + formatMoney(Math.abs(d));
      md.classList.toggle("neg", d < 0);
      md.classList.remove("fade");
      this.deltaTimer = 2.5;
      el(this.root, ".money").classList.remove("flash");
      void el(this.root, ".money").offsetWidth;
      el(this.root, ".money").classList.add("flash");
    }
    this.lastMoney = f.money;
    this.deltaTimer -= dt;
    if (this.deltaTimer <= 0) el(this.root, ".money-delta").classList.add("fade");
    this.shownMoney += (f.money - this.shownMoney) * Math.min(1, dt * 6);
    if (Math.abs(f.money - this.shownMoney) < 1) this.shownMoney = f.money;
    el(this.root, ".money").textContent = formatMoney(Math.round(this.shownMoney));

    const stars = el(this.root, ".stars");
    stars.querySelectorAll("span").forEach((s, i) => s.classList.toggle("on", i < f.wanted));
    stars.classList.toggle("flash", f.wantedFlash);
    stars.classList.toggle("search", f.wantedSearching && !f.wantedFlash);
    stars.classList.toggle("cool", f.wantedCooling && !f.wantedFlash);
    stars.style.visibility = f.wanted > 0 ? "visible" : "hidden";

    const timer = el(this.root, ".timer");
    if (f.timer !== null) {
      const s = Math.max(0, Math.ceil(f.timer));
      timer.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
      timer.classList.remove("fade");
      timer.classList.toggle("low", s <= 30);
    } else timer.classList.add("fade");

    const hp = el(this.root, ".bar.hp");
    el(hp, "i").style.width = `${Math.max(0, f.health) * 100}%`;
    hp.classList.toggle("low", f.health < 0.25);
    el(this.root, ".bar.ar i").style.width = `${Math.max(0, f.armor) * 100}%`;

    const sp = el(this.root, ".speedo");
    if (f.speedKmh !== null) {
      sp.classList.remove("fade");
      el(sp, "b").textContent = String(Math.round(Math.abs(f.speedKmh)));
      el(sp, ".dmg i").style.width = `${Math.max(0, f.vehicleHealth) * 100}%`;
      const nitro = el(sp, ".nitro");
      nitro.classList.remove("fade");
      el(nitro, "i").style.transform = `scaleX(${Math.max(0, Math.min(1, f.nitro ?? 0))})`;
    } else sp.classList.add("fade");

    this.map.drawMini(this.mctx, f.x, f.z, f.camYaw, f.speedMap, f.blips, f.route, f.t);
    el(this.root, ".fps").textContent = f.fps !== null ? `${f.fps.toFixed(0)} FPS` : "";
  }
}

export function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}
