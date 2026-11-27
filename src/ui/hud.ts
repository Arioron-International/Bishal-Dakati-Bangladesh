import "./hud.css";
import { clamp01, formatClock, formatMoney, starStates } from "./format";

export interface HudState {
  speedKmh: number;
  health: number; // 0..1
  armor: number; // 0..1
  money: number;
  wanted: number; // 0..5
  hour: number;
  minute: number;
  street: string;
  district: string;
  heading: number; // radians, 0 = -z (north)
  x: number;
  z: number;
  mission?: string;
}

export interface Hud {
  update(state: HudState): void;
}

const MAP_SIZE = 200;
const MAP_SCALE = 1.6; // pixels per metre

export function createHud(): Hud {
  const root = document.createElement("div");
  root.id = "hud-root";
  root.innerHTML = `
    <div id="hud-mission"></div>
    <div id="hud-top">
      <div id="hud-clock"></div>
      <div id="hud-money"></div>
      <div id="hud-stars"></div>
    </div>
    <div id="hud-map">
      <canvas id="hud-canvas" width="${MAP_SIZE * 2}" height="${MAP_SIZE * 2}"></canvas>
      <div class="hud-bars">
        <div class="hud-bar" id="hud-health"><i></i></div>
        <div class="hud-bar" id="hud-armor"><i></i></div>
      </div>
    </div>
    <div id="hud-place"><div id="hud-street"></div><div id="hud-district"></div></div>
    <div id="hud-speed"><b id="hud-speed-val">0</b><small>KM/H</small></div>
    <div id="hud-controls">W/S THROTTLE · A/D STEER · SPACE BRAKE · R RESET</div>
  `;
  document.body.appendChild(root);

  const $ = <T extends HTMLElement>(id: string) => root.querySelector<T>("#" + id)!;
  const clock = $("hud-clock");
  const money = $("hud-money");
  const stars = $("hud-stars");
  for (let i = 0; i < 5; i++) stars.appendChild(document.createElement("span")).textContent = "★";
  const starEls = Array.from(stars.children) as HTMLElement[];
  const healthFill = $("hud-health").firstElementChild as HTMLElement;
  const armorFill = $("hud-armor").firstElementChild as HTMLElement;
  const street = $("hud-street");
  const district = $("hud-district");
  const speed = $("hud-speed-val");
  const mission = $("hud-mission");
  const canvas = $<HTMLCanvasElement>("hud-canvas");
  const ctx = canvas.getContext("2d")!;
  ctx.scale(2, 2);

  function drawMap(x: number, z: number, heading: number): void {
    const c = MAP_SIZE / 2;
    ctx.clearRect(0, 0, MAP_SIZE, MAP_SIZE);
    ctx.fillStyle = "#1c2230";
    ctx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);

    // placeholder block grid; replaced by baked OSM road data in the map phase
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(heading);
    ctx.strokeStyle = "#4a5570";
    ctx.lineWidth = 3;
    const step = 40 * MAP_SCALE;
    const ox = -((x * MAP_SCALE) % step);
    const oz = -((z * MAP_SCALE) % step);
    for (let i = -6; i <= 6; i++) {
      ctx.beginPath();
      ctx.moveTo(ox + i * step, -MAP_SIZE);
      ctx.lineTo(ox + i * step, MAP_SIZE);
      ctx.moveTo(-MAP_SIZE, oz + i * step);
      ctx.lineTo(MAP_SIZE, oz + i * step);
      ctx.stroke();
    }
    ctx.restore();

    // player arrow, always pointing up
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#000";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(c, c - 9);
    ctx.lineTo(c + 7, c + 8);
    ctx.lineTo(c, c + 4);
    ctx.lineTo(c - 7, c + 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  return {
    update(s) {
      clock.textContent = formatClock(s.hour, s.minute);
      money.textContent = formatMoney(s.money);
      starStates(s.wanted).forEach((on, i) => starEls[i].classList.toggle("on", on));
      stars.classList.toggle("flash", s.wanted > 0);
      healthFill.style.transform = `scaleX(${clamp01(s.health)})`;
      armorFill.style.transform = `scaleX(${clamp01(s.armor)})`;
      street.textContent = s.street;
      district.textContent = s.district;
      speed.textContent = String(Math.round(s.speedKmh));
      mission.textContent = s.mission ?? "";
      mission.classList.toggle("show", !!s.mission);
      drawMap(s.x, s.z, s.heading);
    },
  };
}
