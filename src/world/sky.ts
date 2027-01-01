import * as THREE from "three";
import type { Quality } from "./city";

type Key = [number, number, number, number, number, number]; // hour, top, horizon, sun colour, sun intensity, hemi intensity
const KEYS: Key[] = [
  [0, 0x0b1838, 0x22345e, 0xc8daff, 0.52, 0.56],
  [4.8, 0x102048, 0x2c3c68, 0xc4d6ff, 0.52, 0.58],
  [6, 0x4a6a9a, 0xf0a070, 0xffb070, 1.0, 0.65],
  [8, 0x8aa6bc, 0xdac9aa, 0xffdcae, 2.6, 1.0],
  [12, 0x7f9fc4, 0xdccdb0, 0xffe6c0, 3.0, 1.05],
  [16, 0x8ea6bb, 0xdec6a0, 0xffd296, 2.6, 1.0],
  [17.5, 0x5a6fa0, 0xf5a35e, 0xffa050, 1.7, 0.85],
  [18.5, 0x2c2f5a, 0xd0705a, 0xff7040, 0.75, 0.62],
  [19.5, 0x101d44, 0x363e6c, 0xc8d8ff, 0.56, 0.60],
  [21, 0x0c193c, 0x253762, 0xc8daff, 0.52, 0.56],
  [24, 0x0b1838, 0x22345e, 0xc8daff, 0.52, 0.56],
];

// Distance haze: replace three's linear smoothstep fog with an exponential-style falloff. The midground stays
// crisp and colourful, and the far city melts into the horizon colour more like real atmospheric scattering.
// Same instruction count on every tier. Patched once, before any material compiles.
const FOG_LINEAR = "float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );";
if (THREE.ShaderChunk.fog_fragment.includes(FOG_LINEAR)) {
  THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace(
    FOG_LINEAR,
    `float fogT = clamp( ( vFogDepth - fogNear ) / ( fogFar - fogNear ), 0.0, 1.0 );
		float fogFactor = min( ( 1.0 - exp( -3.4 * fogT * fogT ) ) * 1.0348, 1.0 );`,
  );
}

const ca = new THREE.Color(), cb = new THREE.Color();
function lerpColor(a: number, b: number, t: number, out: THREE.Color): THREE.Color {
  return out.copy(ca.setHex(a)).lerp(cb.setHex(b), t);
}

export class Sky {
  hours = 10.5;
  rain = 0;
  targetRain = 0;
  timeScale = 1 / 30; // game minutes per real second / 60 -> 2 real s per game minute
  readonly sun = new THREE.DirectionalLight(0xffffff, 2);
  readonly hemi = new THREE.HemisphereLight(0xe6f0fa, 0x8c7e6c, 1);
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
  /** Unit vector towards the sun (or the moon at night), for glare and lens effects. */
  readonly lightDir = new THREE.Vector3(0, 1, 0);
  /** Half-width of the shadow frustum in metres; the game narrows it on foot for crisper contact shadows. */
  shadowRadius = 90;
  private shadowRadiusNow = 90;
  private readonly envScene: THREE.Scene | null = null;
  private readonly envMat: THREE.ShaderMaterial | null = null;
  private readonly pmrem: THREE.PMREMGenerator | null = null;
  private envRT: THREE.WebGLRenderTarget | null = null;
  private envTimer = 0;
  private envRain = -1;
  private readonly lightRight = new THREE.Vector3();
  private readonly lightUp = new THREE.Vector3();
  private readonly snapped = new THREE.Vector3();

  constructor(private readonly scene: THREE.Scene, quality: Quality, renderer?: THREE.WebGLRenderer) {
    scene.fog = new THREE.Fog(0xe0dcd0, 120, 850);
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
    this.sun.shadow.radius = { low: 1, medium: 1.6, high: 2.2, ultra: 2.6 }[quality]; // PCF Vogel-disk softness, in texels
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
        night: { value: 0 },
        time: { value: 0 },
        cover: { value: 0.45 },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunColor; uniform float night;
        uniform float time; uniform float cover; varying vec3 vDir;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float vnoise(vec2 p){
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int k = 0; k < 5; k++){ v += a * vnoise(p); p = p * 2.03 + 17.0; a *= 0.5; } return v; }
        void main(){
          float h = max(vDir.y, 0.0);
          // the haze band hugs the horizon in exactly the fog colour, so far rooftops fade into it
          // instead of standing out as flat silhouettes against a bluer sky
          vec3 col = mix(horizon, top, smoothstep(0.03, 0.5, h));
          float s = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
          float sun = pow(s, 600.0) * 4.0 + pow(s, 12.0) * 0.35;
          float moon = pow(s, 1500.0) * 5.5 + pow(s, 90.0) * 0.13;
          col += sunColor * mix(sun, moon, night);
          // a layer of cumulus over the city: projected onto a flat cloud deck, drifting with the wind,
          // lit on the sun side and grey underneath, thinning into the haze at the horizon
          if (vDir.y > 0.0) {
            vec2 cp = vDir.xz / (vDir.y + 0.12) * 1.6 + vec2(time * 0.006, time * 0.002);
            float d = fbm(cp);
            float c = smoothstep(1.0 - cover, 1.0 - cover + 0.28, d);
            float lit = clamp(0.55 + (d - fbm(cp + sunDir.xz * 0.08)) * 6.0, 0.0, 1.0);
            vec3 day = mix(vec3(0.62, 0.63, 0.64), vec3(1.0, 0.97, 0.92), lit) * mix(vec3(1.0), sunColor, 0.25);
            vec3 cloud = mix(day, top * 1.4 + 0.02, night * 0.85);
            col = mix(col, cloud, c * smoothstep(0.02, 0.22, vDir.y) * 0.92);
          }
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(540, 32, 16), this.domeMat);
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    scene.add(this.dome);

    const sp: number[] = [];
    for (let i = 0; i < 1200; i++) {
      const a = Math.random() * Math.PI * 2, e = Math.random() * 1.3 + 0.1;
      sp.push(Math.cos(a) * Math.cos(e) * 500, Math.sin(e) * 500, Math.sin(a) * Math.cos(e) * 500);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
    this.stars.frustumCulled = false;
    scene.add(this.stars);

    // Reflection environment: a tiny sky gradient baked to a PMREM so glossy things (wet asphalt, glass, paint)
    // reflect the actual sky instead of black. Re-baked every few game minutes, medium tier and up.
    if (renderer && quality !== "low") {
      this.pmrem = new THREE.PMREMGenerator(renderer);
      this.envScene = new THREE.Scene();
      this.envMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          top: { value: new THREE.Color() },
          horizon: { value: new THREE.Color() },
          ground: { value: new THREE.Color() },
          sunDir: { value: new THREE.Vector3(0, 1, 0) },
          sunColor: { value: new THREE.Color() },
        },
        vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `
          uniform vec3 top; uniform vec3 horizon; uniform vec3 ground; uniform vec3 sunDir; uniform vec3 sunColor; varying vec3 vDir;
          void main(){
            float y = vDir.y;
            vec3 sky = mix(horizon, top, smoothstep(0.0, 0.6, y));
            vec3 below = mix(ground, horizon, smoothstep(-0.25, 0.02, y));
            vec3 col = y > 0.0 ? sky : below;
            float s = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
            col += sunColor * (pow(s, 40.0) * 1.5 + pow(s, 6.0) * 0.25);
            gl_FragColor = vec4(col, 1.0);
          }`,
      });
      this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 12), this.envMat));
      scene.environmentIntensity = 0.3;
    }

    const drops = { low: 1200, medium: 2500, high: 4000, ultra: 6000 }[quality];
    this.rainPos = new Float32Array(drops * 6);
    for (let i = 0; i < drops; i++) this.resetDrop(i, Math.random() * 30);
    const rg = new THREE.BufferGeometry();
    rg.setAttribute("position", new THREE.BufferAttribute(this.rainPos, 3));
    this.rainLines = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xaab4c0, transparent: true, opacity: 0, depthWrite: false }));
    this.rainLines.frustumCulled = false;
    scene.add(this.rainLines);
  }

  private updateEnvironment(dt: number, dir: THREE.Vector3, sunCol: THREE.Color): void {
    if (!this.pmrem || !this.envScene || !this.envMat) return;
    // Wet streets mirror the sky much more strongly; dry ones keep only a faint glossy sheen.
    this.scene.environmentIntensity = 0.1 + this.rain * 0.8 + this.night * 0.05;
    this.envTimer -= dt;
    if (this.envTimer > 0 && Math.abs(this.rain - this.envRain) < 0.15) return;
    this.envTimer = 12;
    this.envRain = this.rain;
    const u = this.envMat.uniforms;
    (u.top.value as THREE.Color).copy(this.top).lerp(this.horizon, 0.55); // keep the ambient bounce from tinting everything blue
    (u.horizon.value as THREE.Color).copy(this.horizon);
    (u.ground.value as THREE.Color).copy(this.hemi.groundColor);
    (u.sunDir.value as THREE.Vector3).copy(dir);
    (u.sunColor.value as THREE.Color).copy(sunCol).multiplyScalar((1 - this.rain) * (1 - this.night * 0.8));
    const old = this.envRT;
    this.envRT = this.pmrem.fromScene(this.envScene, 0, 1, 200, { size: 64 });
    this.scene.environment = this.envRT.texture;
    old?.dispose();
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
    this.lightDir.copy(dir);
    // Shadow frustum: ease towards the requested radius, and snap its centre to whole shadow texels in light
    // space so shadow edges stop crawling and shimmering as the camera moves.
    this.shadowRadiusNow += (this.shadowRadius - this.shadowRadiusNow) * Math.min(1, dt * 3);
    const sr = this.shadowRadiusNow;
    const sc = this.sun.shadow.camera;
    if (Math.abs(sc.right - sr) > 0.05) {
      sc.left = sc.bottom = -sr;
      sc.right = sc.top = sr;
      sc.updateProjectionMatrix();
    }
    const texel = (2 * sr) / this.sun.shadow.mapSize.x;
    const lr = this.lightRight.set(dir.z, 0, -dir.x).normalize(); // (0,1,0) x dir
    const lu = this.lightUp.crossVectors(dir, lr);
    const cr = Math.round(center.dot(lr) / texel) * texel, cu = Math.round(center.dot(lu) / texel) * texel;
    this.snapped.set(0, 0, 0).addScaledVector(lr, cr).addScaledVector(lu, cu).addScaledVector(dir, center.dot(dir));
    this.sun.position.copy(this.snapped).addScaledVector(dir, 200);
    this.sun.target.position.copy(this.snapped);
    this.sun.color.copy(sunCol);
    this.sun.intensity = sunI;
    this.hemi.intensity = hemiI * (1 + 0.25 * (1 - this.night));
    // Keep broad surfaces cool under moonlight; individual lamps and windows provide the warmth.
    // by day the dust haze bounces warm light; at night the sky fill turns cool
    this.hemi.color.copy(this.top).lerp(new THREE.Color(0xf0e2c6), 0.45 * (1 - this.night)).lerp(new THREE.Color(0xc8dcff), this.night * 0.7);
    this.hemi.groundColor.set(0x283044).lerp(new THREE.Color(0x6d5a46), 1 - this.night);

    const u = this.domeMat.uniforms;
    (u.top.value as THREE.Color).copy(this.top);
    (u.horizon.value as THREE.Color).copy(this.horizon);
    (u.sunDir.value as THREE.Vector3).copy(dir);
    (u.sunColor.value as THREE.Color).copy(sunCol).multiplyScalar(1 - this.rain);
    u.night.value = this.night;
    u.time.value = (u.time.value as number) + dt;
    u.cover.value = 0.42 + this.rain * 0.45;
    this.dome.position.copy(center);
    this.stars.position.copy(center);
    (this.stars.material as THREE.PointsMaterial).opacity = this.night * (1 - this.rain);

    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(this.horizon);
    fog.near = 40 - this.rain * 25; // Dhaka dust haze: warm, thickening with distance (see the fog curve above)
    fog.far = (470 + this.night * 120) * (1 - this.rain * 0.5);

    this.updateEnvironment(dt, dir, sunCol);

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
