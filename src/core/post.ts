import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { FullScreenQuad, Pass } from "three/addons/postprocessing/Pass.js";
import type { Quality } from "../world/city";
import type { Sky } from "../world/sky";

/** Cinematic grade: teal shadows, warm highlights, saturation, vignette, film grain, death desaturation. */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    desat: { value: 0 },
    night: { value: 0 },
    wet: { value: 0 },
    vignette: { value: 0.42 },
    grain: { value: 0.006 },
    warmth: { value: 1 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time; uniform float desat; uniform float night; uniform float wet; uniform float vignette; uniform float grain; uniform float warmth;
    varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(col, col * vec3(0.96, 1.0, 1.04), smoothstep(0.4, 0.0, l) * 0.35 * warmth);
      col = mix(col, col * vec3(1.08, 1.01, 0.90), smoothstep(0.25, 1.2, l) * 0.22 * warmth);
      // Let the city lights remain warm while the unlit scene falls into a readable blue night grade.
      col = mix(col, col * vec3(0.84, 0.90, 1.08), night * smoothstep(0.45, 0.05, l) * 0.2);
      // Vibrance: lift muted colours more than already-vivid ones, so the hazy noon stops reading pale.
      float mx = max(col.r, max(col.g, col.b)), mn = min(col.r, min(col.g, col.b));
      float sat = (mx - mn) / (mx + 1e-4);
      col = mix(vec3(l), col, 1.2 + (1.0 - sat) * 0.16 * (1.0 - wet * 0.6));
      // gentle S-curve: sunlit walls pop, shade stays readable (a sunny, toy-like Dhaka afternoon)
      vec3 cc = clamp(col, 0.0, 1.0);
      col = mix(col, cc * cc * (3.0 - 2.0 * cc), 0.22 + wet * 0.1);
      // Monsoon: cool, slightly muted, contrasty, like a wet overcast afternoon.
      col = mix(col, vec3(l) * vec3(0.94, 0.99, 1.06) + (col - vec3(l)) * 0.85, wet * 0.5);
      col = mix(col, vec3(l) * vec3(1.0, 0.97, 0.94), desat);
      vec2 d = vUv - 0.5;
      col *= 1.0 - dot(d, d) * vignette;
      float n = fract(sin(dot(vUv * (time + 1.0), vec2(12.9898, 78.233))) * 43758.5453);
      col += (n - 0.5) * grain;
      gl_FragColor = vec4(max(col, 0.0), c.a);
    }`,
};

const FS_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;

const DEPTH_GLSL = `
  uniform float near; uniform float far;
  float linZ(float d){ float z = d * 2.0 - 1.0; return (2.0 * near * far) / ((far + near) - z * (far - near)); }
`;

/**
 * Depth-driven effects in one pass (high/ultra): screen-space ambient occlusion computed from the depth
 * buffer alone, with normals rebuilt from depth (so the scene is never re-rendered), at half resolution with a
 * depth-aware blur on composite, plus sun glare occluded by the real depth buffer.
 */
class DepthFxPass extends Pass {
  private readonly aoRT: THREE.WebGLRenderTarget;
  private readonly aoMat: THREE.ShaderMaterial;
  private readonly compMat: THREE.ShaderMaterial;
  private readonly quad = new FullScreenQuad();
  private readonly tmp = new THREE.Vector3();
  strength = 0.85;
  glare = 0;
  sunColor = new THREE.Color();
  private aspect = 1;

  constructor(private readonly camera: THREE.PerspectiveCamera, samples: number) {
    super();
    this.aoRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    const kernel: THREE.Vector3[] = [];
    for (let i = 0; i < samples; i++) {
      const v = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 0.9 + 0.1).normalize();
      const k = i / samples;
      kernel.push(v.multiplyScalar(0.12 + 0.88 * k * k * (0.4 + Math.random() * 0.6)));
    }
    this.aoMat = new THREE.ShaderMaterial({
      defines: { N: samples },
      uniforms: {
        tDepth: { value: null },
        proj: { value: new THREE.Matrix4() },
        near: { value: 0.1 },
        far: { value: 1000 },
        kernel: { value: kernel },
        radius: { value: 1.3 },
        texel: { value: new THREE.Vector2() },
      },
      vertexShader: FS_VERT,
      depthTest: false,
      depthWrite: false,
      fragmentShader: `
        uniform sampler2D tDepth; uniform mat4 proj; uniform vec3 kernel[N]; uniform float radius; uniform vec2 texel;
        ${DEPTH_GLSL}
        varying vec2 vUv;
        vec3 vpos(vec2 uv, float d){ float z = linZ(d); vec2 ndc = uv * 2.0 - 1.0; return vec3(ndc.x * z / proj[0][0], ndc.y * z / proj[1][1], -z); }
        void main(){
          float d = texture2D(tDepth, vUv).x;
          if (d >= 0.99999) { gl_FragColor = vec4(1.0); return; }
          vec3 P = vpos(vUv, d);
          if (-P.z > 140.0) { gl_FragColor = vec4(1.0); return; }
          vec2 ux = vec2(texel.x, 0.0), uy = vec2(0.0, texel.y);
          vec3 pr = vpos(vUv + ux, texture2D(tDepth, vUv + ux).x), pl = vpos(vUv - ux, texture2D(tDepth, vUv - ux).x);
          vec3 pu = vpos(vUv + uy, texture2D(tDepth, vUv + uy).x), pd = vpos(vUv - uy, texture2D(tDepth, vUv - uy).x);
          vec3 dx = abs(pr.z - P.z) < abs(P.z - pl.z) ? pr - P : P - pl;
          vec3 dy = abs(pu.z - P.z) < abs(P.z - pd.z) ? pu - P : P - pd;
          vec3 N3 = normalize(cross(dx, dy));
          float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          float a = ign * 6.2831853;
          vec3 rv = vec3(cos(a), sin(a), 0.0);
          vec3 T = normalize(rv - N3 * dot(rv, N3));
          vec3 B = cross(N3, T);
          float occ = 0.0;
          for (int i = 0; i < N; i++) {
            vec3 k = kernel[i];
            vec3 s = P + (T * k.x + B * k.y + N3 * k.z) * radius;
            vec4 o = proj * vec4(s, 1.0);
            vec2 suv = o.xy / o.w * 0.5 + 0.5;
            float sz = linZ(texture2D(tDepth, suv).x);
            float want = -s.z;
            float range = smoothstep(0.0, 1.0, radius / max(abs(-P.z - sz), 1e-3));
            occ += (sz < want - 0.04 ? 1.0 : 0.0) * range;
          }
          float fade = 1.0 - smoothstep(60.0, 140.0, -P.z);
          gl_FragColor = vec4(1.0 - occ / float(N) * fade);
        }`,
    });
    this.compMat = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tAO: { value: this.aoRT.texture },
        tDepth: { value: null },
        near: { value: 0.1 },
        far: { value: 1000 },
        aoTexel: { value: new THREE.Vector2() },
        strength: { value: 0.85 },
        sunUV: { value: new THREE.Vector2() },
        sunCol: { value: new THREE.Color() },
        glare: { value: 0 },
        aspect: { value: 1 },
      },
      vertexShader: FS_VERT,
      depthTest: false,
      depthWrite: false,
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform sampler2D tAO; uniform sampler2D tDepth; uniform vec2 aoTexel; uniform float strength;
        uniform vec2 sunUV; uniform vec3 sunCol; uniform float glare; uniform float aspect;
        ${DEPTH_GLSL}
        varying vec2 vUv;
        void main(){
          vec4 c = texture2D(tDiffuse, vUv);
          float d = texture2D(tDepth, vUv).x;
          float ao = 1.0;
          if (d < 0.99999) {
            float z0 = linZ(d);
            float sum = 0.0, wsum = 0.0;
            for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
              vec2 uv = vUv + vec2(float(x), float(y)) * aoTexel;
              float w = exp(-abs(linZ(texture2D(tDepth, uv).x) - z0) / (0.05 * z0 + 0.1));
              sum += texture2D(tAO, uv).x * w; wsum += w;
            }
            ao = sum / max(wsum, 1e-3);
          }
          vec3 col = c.rgb * mix(1.0, ao, strength);
          if (glare > 0.001) {
            vec2 sp = clamp(sunUV, 0.01, 0.99);
            float vis = 0.0;
            for (int i = 0; i < 5; i++) {
              vec2 o = vec2(i == 1 ? 1.0 : i == 2 ? -1.0 : 0.0, i == 3 ? 1.0 : i == 4 ? -1.0 : 0.0) * 0.012;
              vis += step(0.99999, texture2D(tDepth, clamp(sp + o, 0.0, 1.0)).x);
            }
            vis *= 0.2;
            vec2 dd = (vUv - sunUV) * vec2(aspect, 1.0);
            float r = length(dd);
            float g = exp(-r * 16.0) * 0.55 + exp(-r * 5.0) * 0.18 + exp(-r * 1.8) * 0.025;
            col += sunCol * g * glare * vis;
          }
          gl_FragColor = vec4(col, c.a);
        }`,
    });
    this.needsSwap = true;
  }

  setSize(w: number, h: number): void {
    const hw = Math.max(1, Math.round(w / 2)), hh = Math.max(1, Math.round(h / 2));
    this.aoRT.setSize(hw, hh);
    (this.aoMat.uniforms.texel.value as THREE.Vector2).set(1 / w, 1 / h);
    (this.compMat.uniforms.aoTexel.value as THREE.Vector2).set(1 / hw, 1 / hh);
    this.aspect = w / h;
  }

  /** Projects the light direction onto the screen to place the glare. */
  setSun(dir: THREE.Vector3, intensity: number, color: THREE.Color): void {
    this.camera.updateMatrixWorld();
    const cam = this.camera;
    const v = this.tmp.copy(dir).transformDirection(cam.matrixWorldInverse);
    let g = 0;
    const uv = this.compMat.uniforms.sunUV.value as THREE.Vector2;
    if (v.z < -0.05) {
      const px = (cam.projectionMatrix.elements[0] * v.x) / -v.z, py = (cam.projectionMatrix.elements[5] * v.y) / -v.z;
      uv.set(px * 0.5 + 0.5, py * 0.5 + 0.5);
      const off = Math.max(Math.abs(px), Math.abs(py));
      g = intensity * (1 - THREE.MathUtils.smoothstep(off, 1.0, 1.25));
    }
    this.glare = g;
    (this.compMat.uniforms.sunCol.value as THREE.Color).copy(color);
  }

  render(renderer: THREE.WebGLRenderer, writeBuffer: THREE.WebGLRenderTarget, readBuffer: THREE.WebGLRenderTarget): void {
    const depth = readBuffer.depthTexture;
    if (!depth) return;
    const cam = this.camera;
    const au = this.aoMat.uniforms, cu = this.compMat.uniforms;
    au.tDepth.value = depth;
    (au.proj.value as THREE.Matrix4).copy(cam.projectionMatrix);
    au.near.value = cu.near.value = cam.near;
    au.far.value = cu.far.value = cam.far;
    cu.tDepth.value = depth;
    cu.tDiffuse.value = readBuffer.texture;
    cu.strength.value = this.strength;
    cu.glare.value = this.glare;
    cu.aspect.value = this.aspect;

    this.quad.material = this.aoMat;
    renderer.setRenderTarget(this.aoRT);
    this.quad.render(renderer);
    this.quad.material = this.compMat;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }

  dispose(): void {
    this.aoRT.dispose();
    this.aoMat.dispose();
    this.compMat.dispose();
    this.quad.dispose();
  }
}

const AO_SAMPLES: Record<Quality, number> = { low: 0, medium: 0, high: 10, ultra: 16 };

/**
 * Post-processing chain. Per tier:
 *   low    plain forward render (no composer), hardware AA off
 *   medium bloom + grade + SMAA (cheap morphological AA; the composer targets have no MSAA of their own)
 *   high   4x MSAA target + half-res SSAO + occluded sun glare + bloom + grade
 *   ultra  same as high with a 16-tap SSAO
 * All tiers share the dynamic resolution governor: when frame time stays bad the pixel ratio steps down (and
 * on the heavy tiers the SSAO is shed first at the floor); it climbs back when there is headroom.
 */
export class Post {
  private readonly composer: EffectComposer | null = null;
  private readonly grade: ShaderPass | null = null;
  private readonly bloom: UnrealBloomPass | null = null;
  private readonly depthFx: DepthFxPass | null = null;
  desat = 0;

  // dynamic resolution
  private readonly basePr: number;
  private readonly minScale: number;
  private scale = 1;
  private _dynamicRes = true;
  private lastT = 0;
  private ema = 16.7;
  private cooldown = 0;
  private fastFor = 0;
  private raiseWait = 4;
  private lastRaise = -100;
  private clock = 0;
  private fxShed = false;
  private cssW = 0;
  private cssH = 0;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.Camera,
    enabled: boolean,
    quality: Quality = "medium",
    private readonly sky: Sky | null = null,
  ) {
    this.basePr = renderer.getPixelRatio();
    this.minScale = Math.max(0.6, 0.5 / this.basePr);
    const size = renderer.getSize(new THREE.Vector2());
    this.cssW = size.x;
    this.cssH = size.y;
    if (!enabled) return;
    const heavy = quality === "high" || quality === "ultra";
    let rt: THREE.WebGLRenderTarget | undefined;
    if (heavy) {
      rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1) });
    }
    this.composer = new EffectComposer(renderer, rt);
    this.composer.setPixelRatio(this.basePr);
    this.composer.setSize(size.x, size.y);
    this.composer.addPass(new RenderPass(scene, camera));
    if (heavy && camera instanceof THREE.PerspectiveCamera) {
      this.depthFx = new DepthFxPass(camera, AO_SAMPLES[quality]);
      this.composer.addPass(this.depthFx);
    }
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.45, 0.55, 0.9);
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
    // SMAA after the tone map so edges are detected on display-referred colour; MSAA tiers do not need it.
    if (!heavy) this.composer.addPass(new SMAAPass());
    this.composer.setSize(size.x, size.y);
  }

  /** Dynamic resolution on/off; turning it off restores the full pixel ratio. */
  get dynamicRes(): boolean {
    return this._dynamicRes;
  }
  set dynamicRes(on: boolean) {
    this._dynamicRes = on;
    if (!on) this.applyScale(1);
  }

  setSize(w: number, h: number): void {
    this.cssW = w;
    this.cssH = h;
    this.composer?.setSize(w, h);
    this.bloom?.resolution.set(w / 2, h / 2);
  }

  private applyScale(s: number): void {
    if (Math.abs(s - this.scale) < 1e-3) return;
    this.scale = s;
    const pr = this.basePr * s;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(this.cssW, this.cssH);
    if (this.composer) {
      this.composer.setPixelRatio(pr);
      this.composer.setSize(this.cssW, this.cssH);
      this.bloom?.resolution.set(this.cssW / 2, this.cssH / 2);
    }
  }

  /** Frame-time governor: steps the pixel ratio down quickly when slow, back up slowly when there is headroom. */
  private adapt(): void {
    const now = performance.now();
    const dt = now - this.lastT;
    this.lastT = now;
    if (dt <= 0 || dt > 250 || !this._dynamicRes) return; // tab was hidden / paused / loading
    this.clock += dt / 1000;
    this.cooldown = Math.max(0, this.cooldown - dt / 1000);
    this.ema += (dt - this.ema) * 0.08;
    if (this.ema > 26) {
      this.fastFor = 0;
      if (this.cooldown > 0) return;
      this.cooldown = 1.2;
      if (this.scale > this.minScale + 1e-3) {
        // a raise that got undone quickly means the headroom was illusory: wait longer before the next try
        if (this.clock - this.lastRaise < 20) this.raiseWait = Math.min(60, this.raiseWait * 2);
        this.applyScale(Math.max(this.minScale, this.scale - 0.1));
      } else if (this.depthFx && !this.fxShed) {
        this.fxShed = true;
        this.depthFx.enabled = false;
      }
    } else if (this.ema < 18.5 && (this.scale < 1 || this.fxShed)) {
      this.fastFor += dt / 1000;
      if (this.fastFor > this.raiseWait && this.cooldown <= 0) {
        this.fastFor = 0;
        this.cooldown = 1.2;
        this.lastRaise = this.clock;
        if (this.fxShed && this.depthFx) {
          this.fxShed = false;
          this.depthFx.enabled = true;
        } else this.applyScale(Math.min(1, this.scale + 0.1));
      }
    } else this.fastFor = 0;
  }

  render(time: number, night: number): void {
    this.adapt();
    if (this.composer && this.grade && this.bloom) {
      const rain = this.sky?.rain ?? 0;
      this.grade.uniforms.time.value = time % 100;
      this.grade.uniforms.desat.value = this.desat;
      this.grade.uniforms.night.value = night;
      this.grade.uniforms.wet.value = rain;
      // Bloom: restrained by day so sunlit walls do not haze over, fuller at night for lamps and signs.
      this.bloom.strength = 0.14 + night * 0.58;
      this.bloom.threshold = 1.15 - night * 0.3;
      this.bloom.radius = 0.5 + night * 0.15;
      if (this.depthFx && this.sky) {
        const sun = this.sky.sun;
        // glare scales with how bright the light is; dim moonlight gives only a faint halo, rain hides it
        this.depthFx.setSun(this.sky.lightDir, Math.min(1, sun.intensity / 3) * (1 - rain) * (0.9 - night * 0.5), sun.color);
        this.depthFx.strength = 0.85 - night * 0.2;
      }
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }
}
