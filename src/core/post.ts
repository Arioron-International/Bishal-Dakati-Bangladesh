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
    vignette: { value: 0.9 },
    grain: { value: 0.014 },
    warmth: { value: 1 },
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time; uniform float desat; uniform float vignette; uniform float grain; uniform float warmth;
    varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(col, col * vec3(0.9, 1.0, 1.08), smoothstep(0.45, 0.0, l) * 0.55 * warmth);
      col = mix(col, col * vec3(1.1, 1.0, 0.86), smoothstep(0.25, 1.2, l) * 0.55 * warmth);
      col = mix(vec3(l), col, 1.18);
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
      this.bloom.strength = 0.35 + night * 0.6;
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }
}
