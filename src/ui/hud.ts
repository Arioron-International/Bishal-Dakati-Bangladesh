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
  wantedCooling: boolean;
  hour: number;
  minute: number;
  speedKmh: number | null;
  vehicleHealth: number; // 0..1
  blips: Blip[];
  route: number[] | null;
  timer: number | null;
  t: number;
  fps: number | null;
  speedMap: number;
}

const el = <T extends HTMLElement = HTMLElement>(root: ParentNode, sel: string) => root.querySelector(sel) as T;

/** The in-game heads-up display. All DOM, drawn over the WebGL canvas. */
export class Hud {
  readonly root: HTMLDivElement;
  private readonly mini: HTMLCanvasElement;
  private readonly mctx: CanvasRenderingContext2D;
  private readonly big: HTMLDivElement;
  private readonly letterbox: HTMLDivElement;
  private readonly title: HTMLDivElement;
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
      </div>
      <div class="mini-wrap">
        <div class="mini"><canvas width="300" height="300"></canvas></div>
        <div class="bars"><div class="bar hp"><i></i></div><div class="bar ar"><i></i></div></div>
      </div>
      <div class="area fade"><div class="en"></div><div class="bn"></div><div class="street"></div></div>
      <div class="vehname fade"><div class="en"></div><div class="bn"></div></div>
      <div class="speedo fade"><b>0</b><small>KM/H</small><div class="dmg"><i></i></div></div>
      <div class="objective fade"></div>
      <div class="subs fade"><div class="bn"></div><div class="en"></div></div>
      <div class="prompt fade"></div>
      <div class="switch"></div>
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
  }

  set visible(v: boolean) {
    this.root.classList.toggle("hidden", !v);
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

  /** Full-screen result: finished / arrested / mission passed / failed. */
  showBig(kind: "wasted" | "busted" | "passed" | "failed", h1: string, h2: string, extra = "", secs = 5, bnTitle = true): void {
    this.big.className = `on ${kind}`;
    this.big.innerHTML = `<div class="band"><h1 class="${bnTitle ? "bn" : ""}">${h1}</h1><h2>${h2}</h2>${extra}</div>`;
    this.bigTimer = secs;
  }

  hideBig(): void {
    this.big.className = "";
    this.bigTimer = 0;
  }

  titleCard(t1: string, t2: string, t3: string, secs = 6): void {
    this.title.innerHTML = `<div class="t1">${t1}</div><div class="t2">${t2}</div><div class="t3">${t3}</div>`;
    this.title.classList.add("on");
    this.titleTimer = secs;
  }

  update(dt: number, f: HudFrame): void {
    // timers
    const fadeAfter = (t: number, sel: string) => {
      if (t <= 0) el(this.root, sel).classList.add("fade");
    };
    this.subTimer -= dt;
    fadeAfter(this.subTimer, ".subs");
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
    } else sp.classList.add("fade");

    this.map.drawMini(this.mctx, f.x, f.z, f.camYaw, f.speedMap, f.blips, f.route, f.t);
    el(this.root, ".fps").textContent = f.fps !== null ? `${f.fps.toFixed(0)} FPS` : "";
  }
}

export function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}
