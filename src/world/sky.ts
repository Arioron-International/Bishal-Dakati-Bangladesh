import * as THREE from "three";
import type { Quality } from "./city";

type Key = [number, number, number, number, number, number]; // hour, top, horizon, sun colour, sun intensity, hemi intensity
const KEYS: Key[] = [
  [0, 0x070b1a, 0x1d2338, 0x8fa6d6, 0.25, 0.28],
  [4.8, 0x0d1230, 0x34304a, 0x8fa6d6, 0.2, 0.3],
  [6, 0x4a6a9a, 0xf0a070, 0xffb070, 1.0, 0.6],
  [8, 0x6d9ccc, 0xd9d4c4, 0xfff0d8, 2.4, 1.0],
  [12, 0x6a98c8, 0xe0dccd, 0xfff6e8, 2.8, 1.1],
  [16, 0x6c94c0, 0xe6cfa8, 0xffe1b0, 2.4, 1.0],
  [17.5, 0x5a6fa0, 0xf5a35e, 0xffa050, 1.7, 0.85],
  [18.5, 0x2c2f5a, 0xd0705a, 0xff7040, 0.6, 0.5],
  [19.5, 0x0e1330, 0x3a3050, 0x8fa6d6, 0.3, 0.32],
  [24, 0x070b1a, 0x1d2338, 0x8fa6d6, 0.25, 0.28],
];

const ca = new THREE.Color(), cb = new THREE.Color();
function lerpColor(a: number, b: number, t: number, out: THREE.Color): THREE.Color {
  return out.copy(ca.setHex(a)).lerp(cb.setHex(b), t);
}

export class Sky {
  hours = 17.3;
  rain = 0;
  targetRain = 0;
  timeScale = 1 / 30; // game minutes per real second / 60 -> 2 real s per game minute
  readonly sun = new THREE.DirectionalLight(0xffffff, 2);
  readonly hemi = new THREE.HemisphereLight(0xdfe9f2, 0x5a4a38, 1);
  private readonly dome: THREE.Mesh;
  private readonly domeMat: THREE.ShaderMaterial;
  private readonly stars: THREE.Points;
  private readonly rainLines: THREE.LineSegments;
  private readonly rainPos: Float32Array;
  private flash = 0;
  private weatherTimer = 120;
  readonly top = new THREE.Color();
  readonly horizon = new THREE.Color();
  night = 0;

  constructor(private readonly scene: THREE.Scene, quality: Quality) {
    scene.fog = new THREE.Fog(0xd9d4c4, 60, 700);
    this.sun.castShadow = quality !== "low";
    const size = { low: 1024, medium: 2048, high: 2048, ultra: 4096 }[quality];
    this.sun.shadow.mapSize.set(size, size);
    const sc = this.sun.shadow.camera;
    sc.left = sc.bottom = -90;
    sc.right = sc.top = 90;
    sc.near = 1;
    sc.far = 500;
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    scene.add(this.sun, this.sun.target, this.hemi);

    this.domeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color() },
        horizon: { value: new THREE.Color() },
        sunDir: { value: new THREE.Vector3(0, 1, 0) },
        sunColor: { value: new THREE.Color() },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunColor; varying vec3 vDir;
        void main(){
          float h = max(vDir.y, 0.0);
          vec3 col = mix(horizon, top, pow(h, 0.45));
          if (vDir.y < 0.0) col = horizon * 0.85;
          float s = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
          col += sunColor * (pow(s, 600.0) * 4.0 + pow(s, 12.0) * 0.35);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1400, 32, 16), this.domeMat);
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    scene.add(this.dome);

    const sp: number[] = [];
    for (let i = 0; i < 1200; i++) {
      const a = Math.random() * Math.PI * 2, e = Math.random() * 1.3 + 0.1;
      sp.push(Math.cos(a) * Math.cos(e) * 1300, Math.sin(e) * 1300, Math.sin(a) * Math.cos(e) * 1300);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
    this.stars.frustumCulled = false;
    scene.add(this.stars);

    const drops = { low: 1200, medium: 2500, high: 4000, ultra: 6000 }[quality];
    this.rainPos = new Float32Array(drops * 6);
    for (let i = 0; i < drops; i++) this.resetDrop(i, Math.random() * 30);
    const rg = new THREE.BufferGeometry();
    rg.setAttribute("position", new THREE.BufferAttribute(this.rainPos, 3));
    this.rainLines = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xaab4c0, transparent: true, opacity: 0, depthWrite: false }));
    this.rainLines.frustumCulled = false;
    scene.add(this.rainLines);
  }

  private resetDrop(i: number, y: number): void {
    const x = (Math.random() - 0.5) * 60, z = (Math.random() - 0.5) * 60;
    const o = i * 6;
    this.rainPos[o] = x; this.rainPos[o + 1] = y; this.rainPos[o + 2] = z;
    this.rainPos[o + 3] = x + 0.15; this.rainPos[o + 4] = y + 0.9; this.rainPos[o + 5] = z + 0.05;
  }

  setHours(h: number): void {
    this.hours = ((h % 24) + 24) % 24;
  }

  /** Monsoon showers come and go on their own unless forced. */
  setWeather(rain: number): void {
    this.targetRain = rain;
    this.weatherTimer = 300;
  }

  get minute(): number {
    return Math.floor((this.hours % 1) * 60);
  }

  update(dt: number, center: THREE.Vector3, advanceTime = true): void {
    if (advanceTime) this.hours = (this.hours + dt * this.timeScale) % 24;
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.weatherTimer = 90 + Math.random() * 240;
      this.targetRain = Math.random() < 0.3 ? 0.5 + Math.random() * 0.5 : 0;
    }
    this.rain += (this.targetRain - this.rain) * Math.min(1, dt * 0.15);

    // keyframe colours
    let i = 0;
    while (i < KEYS.length - 2 && this.hours >= KEYS[i + 1][0]) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    const t = (this.hours - a[0]) / (b[0] - a[0]);
    lerpColor(a[1], b[1], t, this.top);
    lerpColor(a[2], b[2], t, this.horizon);
    const sunCol = lerpColor(a[3], b[3], t, new THREE.Color());
    let sunI = a[4] + (b[4] - a[4]) * t;
    let hemiI = a[5] + (b[5] - a[5]) * t;

    // overcast monsoon: grey everything down
    const grey = new THREE.Color(0x7c8590);
    this.top.lerp(grey, this.rain * 0.75);
    this.horizon.lerp(grey, this.rain * 0.7);
    sunI *= 1 - this.rain * 0.75;

    // lightning
    if (this.rain > 0.75 && Math.random() < dt * 0.08) this.flash = 1;
    this.flash = Math.max(0, this.flash - dt * 3);
    hemiI += this.flash * 3;

    this.night = THREE.MathUtils.clamp((Math.abs(this.hours - 12.5) - 5.5) / 1.5, 0, 1);

    // sun / moon direction
    const ang = ((this.hours - 6) / 12) * Math.PI;
    const dir = new THREE.Vector3(Math.cos(ang) * 0.8, Math.sin(ang), 0.35).normalize();
    if (dir.y < 0.08) dir.set(-dir.x, Math.max(0.35, -dir.y), dir.z).normalize(); // moon
    this.sun.position.copy(center).addScaledVector(dir, 200);
    this.sun.target.position.copy(center);
    this.sun.color.copy(sunCol);
    this.sun.intensity = sunI;
    this.hemi.intensity = hemiI;
    this.hemi.color.copy(this.top).lerp(new THREE.Color(0xffffff), 0.5);

    const u = this.domeMat.uniforms;
    (u.top.value as THREE.Color).copy(this.top);
    (u.horizon.value as THREE.Color).copy(this.horizon);
    (u.sunDir.value as THREE.Vector3).copy(dir);
    (u.sunColor.value as THREE.Color).copy(sunCol).multiplyScalar(1 - this.rain);
    this.dome.position.copy(center);
    this.stars.position.copy(center);
    (this.stars.material as THREE.PointsMaterial).opacity = this.night * (1 - this.rain);

    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(this.horizon);
    fog.near = 40 - this.rain * 20;
    fog.far = (650 - this.night * 150) * (1 - this.rain * 0.55);

    // rain particles follow the camera
    const rm = this.rainLines.material as THREE.LineBasicMaterial;
    rm.opacity = Math.min(0.55, this.rain * 0.7);
    this.rainLines.visible = this.rain > 0.02;
    if (this.rainLines.visible) {
      const n = this.rainPos.length / 6;
      const fall = dt * 26;
      for (let k = 0; k < n; k++) {
        const o = k * 6;
        this.rainPos[o + 1] -= fall;
        this.rainPos[o + 4] -= fall;
        if (this.rainPos[o + 1] < -2) this.resetDrop(k, 25 + Math.random() * 5);
      }
      this.rainLines.position.set(center.x, center.y - 2, center.z);
      (this.rainLines.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    }
  }
}
