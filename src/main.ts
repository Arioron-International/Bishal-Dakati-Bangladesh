import * as THREE from "three";
import { Input } from "./core/input";
import { startLoop } from "./core/loop";
import { addGround, createPhysics } from "./physics/world";
import { SEDAN, Vehicle } from "./physics/vehicle";

async function boot(): Promise<void> {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xb9c4cc); // hazy Dhaka sky
  scene.fog = new THREE.Fog(0xb9c4cc, 80, 400);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);

  scene.add(new THREE.HemisphereLight(0xdfe9f2, 0x554433, 1.0));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
  sun.position.set(60, 100, 40);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 60, bottom: -60, near: 1, far: 300 });
  scene.add(sun);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1000, 1000),
    new THREE.MeshStandardMaterial({ color: 0x4a4a4a, roughness: 0.95 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  scene.add(new THREE.GridHelper(1000, 200, 0x777777, 0x666666));

  const phys = await createPhysics();
  addGround(phys);
  const car = new Vehicle(phys, SEDAN, { x: 0, y: 2, z: 0 });
  const [hx, hy, hz] = SEDAN.halfExtents;
  const carMesh = new THREE.Mesh(
    new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2),
    new THREE.MeshStandardMaterial({ color: 0x1f8a4c, roughness: 0.5, metalness: 0.3 }), // CNG green placeholder
  );
  carMesh.castShadow = true;
  scene.add(carMesh);

  const input = new Input();
  const speedEl = document.getElementById("speed")!;
  const camPos = new THREE.Vector3();

  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  startLoop({
    step(dt) {
      car.update(dt, input.drive());
      phys.world.timestep = dt;
      phys.world.step();
    },
    render() {
      const t = car.body.translation();
      const r = car.body.rotation();
      carMesh.position.set(t.x, t.y, t.z);
      carMesh.quaternion.set(r.x, r.y, r.z, r.w);

      // chase camera behind the car
      const back = new THREE.Vector3(0, 0, 1).applyQuaternion(carMesh.quaternion);
      const desired = new THREE.Vector3(t.x, t.y, t.z).addScaledVector(back, 9).add(new THREE.Vector3(0, 4, 0));
      camPos.lerp(desired, 0.1);
      camera.position.copy(camPos);
      camera.lookAt(t.x, t.y + 1, t.z);

      speedEl.textContent = Math.round(car.speedKmh).toString();
      renderer.render(scene, camera);
    },
  });
}

boot().catch((err) => {
  console.error(err);
  document.body.insertAdjacentText("beforeend", `Failed to start: ${String(err)}`);
});
