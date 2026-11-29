import * as THREE from "three";
import { sampleRoute } from "./navigation";

const PURPLE = 0xc86bff;

/** The waypoint in the world: a tall light beam, a pulsing ground ring and a spinning diamond. */
export class WaypointBeacon {
  readonly group = new THREE.Group();
  private readonly diamond: THREE.Mesh;
  private readonly ring: THREE.Mesh;
  private readonly beam: THREE.Mesh;
  private t = 0;

  constructor(private readonly scene: THREE.Scene, x: number, z: number) {
    // normal blending, not additive: additive washes out to white against the bright daytime sky
    const glow = new THREE.MeshBasicMaterial({
      color: PURPLE, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide, fog: false,
    });
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 360, 20, 1, true), glow);
    this.beam.position.y = 180;
    const ringMat = new THREE.MeshBasicMaterial({
      color: PURPLE, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.8, 48), ringMat);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.1;
    this.diamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(1, 0),
      new THREE.MeshBasicMaterial({ color: 0xe6b8ff, fog: false }),
    );
    this.diamond.scale.set(0.8, 1.3, 0.8);
    this.diamond.position.y = 7;
    this.group.add(this.beam, this.ring, this.diamond);
    this.group.position.set(x, 0, z);
    scene.add(this.group);
  }

  moveTo(x: number, z: number): void {
    this.group.position.set(x, 0, z);
  }

  get x(): number {
    return this.group.position.x;
  }
  get z(): number {
    return this.group.position.z;
  }

  update(dt: number, camera: THREE.Camera): void {
    this.t += dt;
    const dist = camera.position.distanceTo(this.group.position);
    // keep the beam and diamond readable from far away
    const k = THREE.MathUtils.clamp(dist / 60, 1, 10);
    this.beam.scale.set(k, 1, k);
    this.diamond.scale.set(0.8 * k, 1.3 * k, 0.8 * k);
    this.diamond.position.y = 7 + (k - 1) * 0.8;
    this.diamond.rotation.y += dt * 1.8;
    const pulse = (this.t % 1.6) / 1.6;
    this.ring.scale.setScalar(1 + pulse * 1.6);
    (this.ring.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - pulse);
  }

  dispose(): void {
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    });
  }
}

const MAX_CHEVRONS = 48;

/**
 * Flat purple chevrons laid on the road ahead of the player along the GPS route, streaming toward the
 * destination. Bigger and farther-reaching for driving, small and close for walking.
 */
export class RouteTrail {
  private readonly mesh: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();
  private t = 0;

  constructor(private readonly scene: THREE.Scene) {
    // arrow pointing +x, lying in the xz plane
    const shape = new THREE.Shape();
    shape.moveTo(0.9, 0);
    shape.lineTo(-0.5, 0.75);
    shape.lineTo(-0.2, 0);
    shape.lineTo(-0.5, -0.75);
    shape.closePath();
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: PURPLE, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, fog: false,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_CHEVRONS);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  /** Re-lay the chevrons for this frame. `route`/`ys` are null when no destination is set. */
  update(dt: number, route: readonly number[] | null, ys: readonly number[] | null, px: number, pz: number, onFoot: boolean): void {
    if (!route || !ys || route.length < 4) {
      this.mesh.visible = false;
      return;
    }
    this.t += dt;
    const spacing = onFoot ? 5 : 11;
    const reach = onFoot ? 70 : 190;
    const size = onFoot ? 0.8 : 1.9;
    // stream forward: shift the first chevron along by a repeating fraction of the spacing
    const shift = ((this.t * (onFoot ? 2.5 : 6)) % spacing);
    const pts = sampleRoute(route, ys, px, pz, spacing, reach, shift + 1, MAX_CHEVRONS);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const fade = 1 - (i / Math.max(1, pts.length)) * 0.55; // far chevrons shrink
      this.dummy.position.set(p.x, p.y + 0.14, p.z);
      this.dummy.rotation.set(0, Math.atan2(-p.dz, p.dx), 0);
      this.dummy.scale.setScalar(size * fade);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.mesh.count = pts.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.visible = pts.length > 0;
  }

  dispose(): void {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}
