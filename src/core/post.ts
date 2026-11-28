import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

/** Cinematic grade: teal shadows, warm highlights, saturation, vignette, film grain, death desaturation. */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    desat: { value: 0 },
    night: { value: 0 },
    vignette: { value: 0.42 },
    grain: { value: 0.006 },
    warmth: { value: 1 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time; uniform float desat; uniform float night; uniform float vignette; uniform float grain; uniform float warmth;
    varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(col, col * vec3(0.96, 1.0, 1.04), smoothstep(0.4, 0.0, l) * 0.35 * warmth);
      col = mix(col, col * vec3(1.08, 1.01, 0.90), smoothstep(0.25, 1.2, l) * 0.45 * warmth);
      // Let the city lights remain warm while the unlit scene falls into a readable blue night grade.
      col = mix(col, col * vec3(0.84, 0.90, 1.08), night * smoothstep(0.45, 0.05, l) * 0.2);
      col = mix(vec3(l), col, 1.36);
      // gentle S-curve: sunlit walls pop, shade stays readable (a sunny, toy-like Dhaka afternoon)
      vec3 cc = clamp(col, 0.0, 1.0);
      col = mix(col, cc * cc * (3.0 - 2.0 * cc), 0.18);
      col = mix(col, vec3(l) * vec3(1.0, 0.97, 0.94), desat);
      vec2 d = vUv - 0.5;
      col *= 1.0 - dot(d, d) * vignette;
      float n = fract(sin(dot(vUv * (time + 1.0), vec2(12.9898, 78.233))) * 43758.5453);
      col += (n - 0.5) * grain;
      gl_FragColor = vec4(max(col, 0.0), c.a);
    }`,
};

/** Post-processing chain; falls back to a plain render on low quality. */
export class Post {
  private readonly composer: EffectComposer | null = null;
  private readonly grade: ShaderPass | null = null;
  private readonly bloom: UnrealBloomPass | null = null;
  desat = 0;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.Camera,
    enabled: boolean,
  ) {
    if (!enabled) return;
    const size = renderer.getSize(new THREE.Vector2());
    this.composer = new EffectComposer(renderer);
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.45, 0.55, 0.9);
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(GradeShader);
    this.composer.addPass(this.grade);
    this.composer.addPass(new OutputPass());
  }

  setSize(w: number, h: number): void {
    this.composer?.setSize(w, h);
    this.bloom?.resolution.set(w / 2, h / 2);
  }

  render(time: number, night: number): void {
    if (this.composer && this.grade && this.bloom) {
      this.grade.uniforms.time.value = time % 100;
      this.grade.uniforms.desat.value = this.desat;
      this.grade.uniforms.night.value = night;
      this.bloom.strength = 0.22 + night * 0.52;
      this.bloom.threshold = 0.92 - night * 0.08;
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }
}
