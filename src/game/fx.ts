import * as THREE from "three";

function softTexture(): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.4, "rgba(255,255,255,.5)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface Particle {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  max: number;
  grow: number;
  fade: number;
  rise: number;
  additive: boolean;
}

/** Pooled sprite particles: exhaust smoke, engine fire, sparks, dust, explosions. */
export class Particles {
  private readonly pool: Particle[] = [];
  private readonly active: Particle[] = [];
  private readonly tex = softTexture();
  readonly lights: { light: THREE.PointLight; life: number }[] = [];

  constructor(private readonly scene: THREE.Scene, private readonly max = 260) {}

  private get(additive: boolean): Particle | null {
    if (this.active.length >= this.max) return null;
    let p = this.pool.find((q) => q.additive === additive);
    if (p) this.pool.splice(this.pool.indexOf(p), 1);
    else {
      const mat = new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
      p = { sprite: new THREE.Sprite(mat), vel: new THREE.Vector3(), life: 0, max: 1, grow: 0, fade: 1, rise: 0, additive };
    }
    this.scene.add(p.sprite);
    this.active.push(p);
    return p;
  }

  emit(pos: THREE.Vector3, o: { color: number; size: number; life: number; vel?: THREE.Vector3; spread?: number; grow?: number; opacity?: number; rise?: number; additive?: boolean }): void {
    const p = this.get(!!o.additive);
    if (!p) return;
    p.sprite.position.copy(pos);
    const s = o.spread ?? 0;
    p.vel.set((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
    if (o.vel) p.vel.add(o.vel);
    p.sprite.scale.setScalar(o.size);
    const m = p.sprite.material;
    m.color.setHex(o.color);
    m.opacity = o.opacity ?? 0.7;
    p.fade = m.opacity;
    p.life = p.max = o.life;
    p.grow = o.grow ?? 1;
    p.rise = o.rise ?? 0;
  }

  smoke(pos: THREE.Vector3, dark: number): void {
    const c = new THREE.Color(0xb0b0b0).lerp(new THREE.Color(0x151515), dark);
    this.emit(pos, { color: c.getHex(), size: 0.6, life: 2.2, spread: 0.6, grow: 2.2, opacity: 0.5, rise: 1.4 });
  }

  fire(pos: THREE.Vector3): void {
    this.emit(pos, { color: Math.random() < 0.5 ? 0xff7a1a : 0xffc23a, size: 0.8, life: 0.6, spread: 0.8, grow: 0.4, opacity: 0.9, rise: 2.5, additive: true });
  }

  sparks(pos: THREE.Vector3, n = 10): void {
    for (let i = 0; i < n; i++)
      this.emit(pos, { color: 0xffd27a, size: 0.12, life: 0.35 + Math.random() * 0.3, spread: 9, grow: 0.1, opacity: 1, rise: -9, additive: true });
  }

  dust(pos: THREE.Vector3): void {
    this.emit(pos, { color: 0xb7a58a, size: 0.5, life: 1.2, spread: 1, grow: 2, opacity: 0.35, rise: 0.4 });
  }

  muzzle(pos: THREE.Vector3): void {
    this.emit(pos, { color: 0xffe2a0, size: 0.7, life: 0.06, opacity: 1, additive: true });
  }

  explosion(pos: THREE.Vector3): void {
    for (let i = 0; i < 26; i++)
      this.emit(pos.clone().add(new THREE.Vector3(0, 0.6, 0)), { color: i % 3 ? 0xff8a2a : 0xffd04a, size: 1.6, life: 0.7 + Math.random() * 0.5, spread: 12, grow: 2.2, opacity: 1, rise: 3, additive: true });
    for (let i = 0; i < 20; i++)
      this.emit(pos.clone().add(new THREE.Vector3(0, 1, 0)), { color: 0x222222, size: 2, life: 3 + Math.random() * 2, spread: 5, grow: 3, opacity: 0.7, rise: 2.5 });
    this.sparks(pos, 30);
    const light = new THREE.PointLight(0xff8a3a, 60, 40, 1.6);
    light.position.copy(pos).setY(pos.y + 2);
    this.scene.add(light);
    this.lights.push({ light, life: 0.9 });
  }

  update(dt: number): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const p = this.active[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.sprite);
        this.active.splice(i, 1);
        this.pool.push(p);
        continue;
      }
      p.vel.y += p.rise * dt;
      p.vel.multiplyScalar(1 - dt * 1.5);
      p.sprite.position.addScaledVector(p.vel, dt);
      p.sprite.scale.multiplyScalar(1 + p.grow * dt);
      p.sprite.material.opacity = p.fade * (p.life / p.max);
    }
    for (let i = this.lights.length - 1; i >= 0; i--) {
      const l = this.lights[i];
      l.life -= dt;
      l.light.intensity = Math.max(0, l.life) * 70;
      if (l.life <= 0) {
        this.scene.remove(l.light);
        l.light.dispose();
        this.lights.splice(i, 1);
      }
    }
  }
}

/** Glowing cylinder + bobbing chevron, the classic objective marker. */
export class Marker {
  readonly group = new THREE.Group();
  private t = 0;
  private readonly chevron: THREE.Mesh;

  constructor(scene: THREE.Scene, public x: number, public z: number, readonly radius: number, readonly color = 0xffd23f, private readonly scene_ = scene) {
    // a small marker points at a person or a thing, so it stays low and faint enough to see them through it
    const small = radius < 2.5;
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: small ? 0.14 : 0.32, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, small ? 0.5 : 1.6, 40, 1, true), mat);
    cyl.position.y = small ? 0.25 : 0.8;
    const ringMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending });
    const ring = new THREE.Mesh(new THREE.RingGeometry(radius * 0.92, radius, 48), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    const shape = new THREE.Shape();
    shape.moveTo(-0.6, 0.4);
    shape.lineTo(0, -0.3);
    shape.lineTo(0.6, 0.4);
    shape.lineTo(0.6, 0.05);
    shape.lineTo(0, -0.65);
    shape.lineTo(-0.6, 0.05);
    shape.closePath();
    this.chevron = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.15, bevelEnabled: false }), new THREE.MeshBasicMaterial({ color }));
    this.chevron.position.y = 3.2;
    if (small) this.chevron.scale.setScalar(0.55);
    this.group.add(cyl, ring, this.chevron);
    this.group.position.set(x, 0, z);
    scene.add(this.group);
  }

  moveTo(x: number, z: number): void {
    this.x = x;
    this.z = z;
    this.group.position.set(x, 0, z);
  }

  contains(p: THREE.Vector3): boolean {
    return Math.hypot(p.x - this.x, p.z - this.z) < this.radius;
  }

  update(dt: number): void {
    this.t += dt;
    this.chevron.position.y = 3.1 + Math.sin(this.t * 2.5) * 0.25;
    this.chevron.rotation.y += dt * 1.6;
  }

  dispose(): void {
    this.scene_.remove(this.group);
  }
}

/** Dropped cash (taka bundles) that the player can walk or drive over. */
export class Pickups {
  readonly items: { mesh: THREE.Mesh; amount: number; life: number }[] = [];
  private readonly geo = new THREE.BoxGeometry(0.32, 0.12, 0.18);
  private readonly mat = new THREE.MeshStandardMaterial({ color: 0x6fbf73, emissive: 0x1f6b2a, emissiveIntensity: 0.8, roughness: 0.6 });

  constructor(private readonly scene: THREE.Scene) {}

  drop(pos: THREE.Vector3, amount: number): void {
    const mesh = new THREE.Mesh(this.geo, this.mat);
    mesh.position.set(pos.x, 0.25, pos.z);
    this.scene.add(mesh);
    this.items.push({ mesh, amount, life: 60 });
  }

  /** Returns money collected this frame. */
  update(dt: number, player: THREE.Vector3, radius: number): number {
    let got = 0;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.life -= dt;
      it.mesh.rotation.y += dt * 2.5;
      it.mesh.position.y = 0.3 + Math.sin(it.life * 3) * 0.06;
      const d = Math.hypot(it.mesh.position.x - player.x, it.mesh.position.z - player.z);
      if (d < radius || it.life <= 0) {
        if (d < radius) got += it.amount;
        this.scene.remove(it.mesh);
        this.items.splice(i, 1);
      }
    }
    return got;
  }

  clear(): void {
    for (const it of this.items) this.scene.remove(it.mesh);
    this.items.length = 0;
  }
}

/** Brief bullet tracers from police fire. */
export class Tracers {
  private readonly lines: { line: THREE.Line; life: number }[] = [];
  private readonly mat = new THREE.LineBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.9 });

  constructor(private readonly scene: THREE.Scene) {}

  shoot(from: THREE.Vector3, to: THREE.Vector3): void {
    const miss = new THREE.Vector3((Math.random() - 0.5) * 1.5, (Math.random() - 0.3) * 1, (Math.random() - 0.5) * 1.5);
    const g = new THREE.BufferGeometry().setFromPoints([from, to.clone().add(miss)]);
    const line = new THREE.Line(g, this.mat);
    this.scene.add(line);
    this.lines.push({ line, life: 0.06 });
  }

  update(dt: number): void {
    for (let i = this.lines.length - 1; i >= 0; i--) {
      this.lines[i].life -= dt;
      if (this.lines[i].life <= 0) {
        this.scene.remove(this.lines[i].line);
        this.lines[i].line.geometry.dispose();
        this.lines.splice(i, 1);
      }
    }
  }
}


/** Rubber left on the road: a ring of ribbon segments, one trail per wheel, oldest overwritten first. */
export class SkidMarks {
  private readonly pos: Float32Array;
  private readonly alpha: Float32Array;
  private readonly geo = new THREE.BufferGeometry();
  private readonly mesh: THREE.Mesh;
  private head = 0;
  private readonly last = new Map<string, { x: number; y: number; z: number }>();

  constructor(scene: THREE.Scene, private readonly max = 900) {
    this.pos = new Float32Array(max * 4 * 3);
    this.alpha = new Float32Array(max * 4);
    const idx: number[] = [];
    for (let i = 0; i < max; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
    this.geo.setIndex(idx);
    this.geo.setAttribute("position", new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute("alpha", new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
      vertexShader: "attribute float alpha; varying float vA; void main(){ vA = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: "varying float vA; void main(){ gl_FragColor = vec4(0.03, 0.03, 0.03, vA * 0.55); }",
    });
    this.mesh = new THREE.Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    scene.add(this.mesh);
  }

  /** Extend the trail for `key` (e.g. "carId:wheel") to a new contact point, or end it when not skidding. */
  mark(key: string, x: number, y: number, z: number, strength: number, halfWidth: number): void {
    if (strength <= 0) {
      this.last.delete(key);
      return;
    }
    const prev = this.last.get(key);
    this.last.set(key, { x, y, z });
    if (!prev) return;
    const dx = x - prev.x, dz = z - prev.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.25 || len > 6) return;
    const nx = (-dz / len) * halfWidth, nz = (dx / len) * halfWidth;
    const o = this.head * 12, a = this.head * 4;
    const yy = y + 0.03, py = prev.y + 0.03;
    this.pos.set([prev.x - nx, py, prev.z - nz, prev.x + nx, py, prev.z + nz, x - nx, yy, z - nz, x + nx, yy, z + nz], o);
    const al = Math.min(1, strength);
    this.alpha.set([al, al, al, al], a);
    this.head = (this.head + 1) % this.max;
    (this.geo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.getAttribute("alpha") as THREE.BufferAttribute).needsUpdate = true;
  }

  clear(): void {
    this.pos.fill(0);
    this.alpha.fill(0);
    this.last.clear();
    (this.geo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    (this.geo.getAttribute("alpha") as THREE.BufferAttribute).needsUpdate = true;
  }
}
