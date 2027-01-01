import * as THREE from "three";
import { createPhysics, type PhysicsWorld } from "../physics/world";
import { SPECS, type VehicleKind } from "../physics/vehicle";
import { City, type Quality } from "../world/city";
import { Sky } from "../world/sky";
import { loadLandmarks } from "../world/landmarks";
import { loadVehicleModels } from "../world/models";
import { loadRigModels } from "../entities/rig";
import { loadPropModels } from "../world/props";
import { SPOTS, districtAt } from "../world/places";
import { Post } from "../core/post";
import { Input, type DriveInput } from "../core/input";
import { Audio } from "../core/audio";
import { startLoop } from "../core/loop";
import {
  clearFreeRoam, clearGame, loadFreeRoam, loadGame, loadSettings, saveFreeRoam as storeFreeRoam,
  saveGame, saveSettings, type FreeRoamSaveData, type SaveData, type Settings,
} from "../core/settings";
import { Player, type Who } from "../entities/player";
import { VehicleEntity } from "../entities/vehicles";
import { Character, meherinLook, mushfiqLook, type Look } from "../entities/character";
import { Traffic, type Obstacle } from "../ai/traffic";
import { Pedestrians } from "../ai/pedestrians";
import { Police } from "../ai/police";
import { Actors } from "../ai/actors";
import { buildProp, disposeProp, loadProp, type PropKind } from "../entities/props";
import { kerbLane, kerbside } from "../world/roadside";
import { Wanted } from "./wanted";
import { GARAGE_REPAIR_COST, garageRepairStatus } from "./garage";
import {
  formatRaceTime, StreetRace, STREET_RACE_CHECKPOINTS, STREET_RACE_REWARD, STREET_RACE_TIME_LIMIT,
} from "./race";
import { combinedWitnessChance } from "./crime";
import { updateNitro } from "./nitro";
import { CameraRig } from "./camera";
import { Marker, Particles, Pickups, SkidMarks, Tracers } from "./fx";
import { RouteTrail, WaypointBeacon } from "./waypoint";
import { formatDistance, formatEta, remainingLength } from "./navigation";
import { walkable } from "../world/roadgraph";
import { MISSIONS, nextMission } from "./missions";
import type { ActorOptions, Berth, MissionActor, MissionDef, MissionHost, MissionProp, MissionScript, Spot } from "./mission-kit";
import { pickBark, type BarkKind } from "../content/barks";
import { Hud } from "../ui/hud";
import { CityMap, type Blip } from "../ui/map";
import { LoadingScreen, MainMenu, Panels, PauseMenu } from "../ui/menus";
import { formatMoney } from "../ui/format";

type State = "menu" | "intro" | "playing" | "paused" | "dead";

const QUALITY: Record<Quality, { pr: number; shadows: boolean; post: boolean; traffic: number; peds: number; far: number }> = {
  low: { pr: 0.75, shadows: false, post: false, traffic: 22, peds: 28, far: 600 },
  medium: { pr: 1, shadows: true, post: true, traffic: 32, peds: 42, far: 800 },
  high: { pr: 1.5, shadows: true, post: true, traffic: 62, peds: 110, far: 1000 },
  ultra: { pr: 2, shadows: true, post: true, traffic: 80, peds: 150, far: 1300 },
};

const HIDEOUT_SAVE_RADIUS = 7;
/** Game hours per second: the sky's default, restored when a mission that slows the night ends. */
const CLOCK_SPEED = 1 / 30;

const MENU_SHOTS = [
  { at: SPOTS.hideout, h: 70, r: 140 },
  { at: SPOTS.karwanBazar, h: 55, r: 110 },
  { at: SPOTS.shahbag, h: 60, r: 120 },
  { at: SPOTS.shaheedMinar, h: 45, r: 90 },
  { at: SPOTS.newMarket, h: 65, r: 130 },
];

interface Wreck {
  ent: VehicleEntity;
  burn: number;
  dead: boolean;
}

const WHEEL_POS = new THREE.Vector3();

export class Game implements MissionHost {
  private state: State = "menu";
  private mode: "story" | "free" = "story";
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.15, 1200);
  private readonly input: Input;
  private readonly audio = new Audio();
  private readonly settings: Settings = loadSettings();
  private readonly wanted = new Wanted();
  private phys!: PhysicsWorld;
  private city!: City;
  private sky!: Sky;
  private post!: Post;
  private headlight!: THREE.SpotLight;
  private rig!: CameraRig;
  private player!: Player;
  private traffic!: Traffic;
  private peds!: Pedestrians;
  private police!: Police;
  private actors!: Actors;
  private particles!: Particles;
  private skids!: SkidMarks;
  private pickups!: Pickups;
  private tracers!: Tracers;
  private cityMap!: CityMap;
  private hud!: Hud;
  private menu!: MainMenu;
  private pause!: PauseMenu;
  private panels!: Panels;
  private readonly loading = new LoadingScreen();

  private readonly vehicles: VehicleEntity[] = [];
  private readonly wrecks = new Map<VehicleEntity, Wreck>();
  private drive: DriveInput = { throttle: 0, steer: 0, brake: false, reset: false };
  private done: string[] = [];
  private mission: { def: MissionDef; script: MissionScript } | null = null;
  private startMarker: Marker | null = null;
  private raceStartMarker: Marker | null = null;
  private race: StreetRace | null = null;
  private raceWins = 0;
  private bestRaceSeconds: number | null = null;
  private freeRoamVehicle: VehicleEntity | null = null;
  private objMarker: Marker | null = null;
  private gpsTarget: { x: number; z: number } | null = null;
  private waypoint: { x: number; z: number } | null = null;
  private route: number[] | null = null;
  /** Road height at each route vertex, so chevrons ride up flyovers. */
  private routeY: number[] | null = null;
  private routeOnFoot = true;
  private routeTimer = 0;
  private beacon: WaypointBeacon | null = null;
  private trail: RouteTrail | null = null;
  private missionTimer: number | null = null;
  private freeSaveElapsed = 0;
  private readonly companions: Character[] = [];
  private readonly props = new Set<THREE.Object3D>();
  private readonly missionVehicles = new Set<VehicleEntity>();
  /** Seconds left of a fade-to-black, while the player can't move. */
  private cutT = 0;
  private readonly log: string[] = [];
  private dialogueBusy = 0;
  private deathTimer = 0;
  private deathKind: "wasted" | "busted" = "wasted";
  private bust = 0;
  private hornCD = 0;
  private potCD = 0;
  private crashBarkCD = 0;
  private prevVel = new THREE.Vector3();
  private time = 0;
  private menuT = 0;
  private introT = 0;
  private fpsAcc = { t: 0, n: 0, fps: 0 };
  private needsReload = false;
  private lastDistrict = "";
  private streetTimer = 0;
  private lastStreet = "";
  private slowmo = 1;
  private hurtCD = 0;
  private readonly timers: { t: number; fn: () => void }[] = [];
  private startArmed = false;

  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: this.settings.quality !== "low", powerPreference: "high-performance" });
    this.input = new Input(this.renderer.domElement);
  }

  static async start(): Promise<void> {
    let g: Game;
    try {
      g = new Game();
    } catch (e) {
      const d = document.createElement("div");
      d.id = "webgl-error";
      d.innerHTML = `<div><h1>WebGL is not available</h1><p>Bishal Dakati needs a browser with WebGL 2 and hardware acceleration enabled.</p><p style="opacity:.6">${String(e)}</p></div>`;
      document.body.appendChild(d);
      return;
    }
    if (import.meta.env.DEV) (window as unknown as { __game: Game }).__game = g;
    await g.boot();
  }

  // =========================================================================== boot
  private async boot(): Promise<void> {
    const q = QUALITY[this.settings.quality];
    const r = this.renderer;
    r.setPixelRatio(Math.min(devicePixelRatio || 1, q.pr));
    r.setSize(innerWidth, innerHeight);
    r.shadowMap.enabled = q.shadows;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.NeutralToneMapping; // keeps albedo hues (ACES washed the noon haze out); the grade pass adds the warmth
    r.toneMappingExposure = 1.1;
    r.outputColorSpace = THREE.SRGBColorSpace;
    document.body.appendChild(r.domElement);
    this.camera.far = q.far;
    this.camera.updateProjectionMatrix();

    this.loading.show();
    this.loading.progress(0.01, "Starting physics");
    this.phys = await createPhysics();
    await loadPropModels(import.meta.env.BASE_URL); // before the city, whose first tiles place them
    this.city = await City.load(`${import.meta.env.BASE_URL}world/dhaka/index.json`, this.scene, this.phys, this.settings.quality, SPOTS.start, (f, l) => this.loading.progress(0.05 + f * 0.8, l));
    this.loading.progress(0.86, "Painting the rickshaws");
    await loadVehicleModels(import.meta.env.BASE_URL, (f) => this.loading.progress(0.86 + f * 0.01, "Painting the rickshaws"));
    await loadRigModels(import.meta.env.BASE_URL);
    await loadLandmarks(import.meta.env.BASE_URL, this.city.group, (f) => this.loading.progress(0.87 + f * 0.01, "Raising the landmarks"));
    this.loading.progress(0.88, "Drawing the map");
    await frame();
    this.cityMap = new CityMap(this.city.data, `${import.meta.env.BASE_URL}world/dhaka/`);
    this.loading.progress(0.93, "Waking up the city");
    await frame();
    this.sky = new Sky(this.scene, this.settings.quality, r);
    this.headlight = new THREE.SpotLight(0xfff4d6, 0, 85, 0.56, 0.65, 1.25);
    this.scene.add(this.headlight, this.headlight.target);
    this.post = new Post(r, this.scene, this.camera, q.post, this.settings.quality, this.sky);
    this.rig = new CameraRig(this.camera, this.phys);
    this.player = new Player(this.scene, this.phys, SPOTS.start);
    this.traffic = new Traffic(this.scene, this.phys, this.city, this.audio);
    this.traffic.target = q.traffic;
    this.peds = new Pedestrians(this.scene, this.city);
    this.peds.target = q.peds;
    this.police = new Police(this.scene, this.phys, this.city, this.peds, this.audio);
    this.actors = new Actors(this.scene, (a, b) => this.openGround(a, b));
    this.particles = new Particles(this.scene, this.settings.quality === "low" ? 120 : 280);
    this.skids = new SkidMarks(this.scene, this.settings.quality === "low" ? 300 : 900);
    this.pickups = new Pickups(this.scene);
    this.tracers = new Tracers(this.scene);
    this.traffic.onBark = (k, p) => this.bark(k, p);
    this.peds.onBark = (k, p) => this.bark(k, p);

    this.hud = new Hud(this.cityMap);
    const actions = {
      continueStory: () => this.beginStory(false),
      newStory: () => this.beginStory(true),
      continueFreeRoam: () => this.beginFree(true),
      freeRoam: () => this.beginFree(false),
      settingsChanged: (s: Settings, reload: boolean) => {
        saveSettings(s);
        this.audio.setVolumes(s.volume, s.music);
        this.needsReload = reload;
      },
      uiSound: (k: "hover" | "select" | "back") => this.audio.ui(k),
    };
    this.panels = new Panels(this.settings, actions);
    this.panels.onClose = () => {
      if (this.needsReload) {
        if (this.mode === "story" && this.state !== "menu") this.save();
        location.reload();
      }
    };
    this.menu = new MainMenu(actions, this.panels, () => !!loadGame(), () => !!loadFreeRoam());
    this.pause = new PauseMenu(this.cityMap, {
      resume: () => this.resume(),
      quit: () => this.quitToMenu(),
      setWaypoint: (p) => {
        this.waypoint = p;
        this.routeTimer = 0;
      },
    }, this.panels, (k) => this.audio.ui(k));

    // warm the streets around the first menu shot
    const focus = new THREE.Vector3(MENU_SHOTS[0].at.x, 0, MENU_SHOTS[0].at.z);
    for (let i = 0; i < 6; i++) {
      this.traffic.update(0.016, focus, [], 0, this.settings.traffic);
      this.peds.update(0.016, focus, null, new THREE.Vector3(), this.settings.traffic);
    }
    this.loading.progress(1, "Ready");
    await frame();
    this.loading.hide();
    this.enterMenu();

    const unlockAudio = () => {
      this.audio.start();
      this.audio.setVolumes(this.settings.volume, this.settings.music);
      this.audio.playMusic(this.state === "menu");
      removeEventListener("pointerdown", unlockAudio);
      removeEventListener("keydown", unlockAudio);
    };
    addEventListener("pointerdown", unlockAudio);
    addEventListener("keydown", unlockAudio);
    addEventListener("resize", () => this.resize());
    this.renderer.domElement.addEventListener("click", () => {
      if (this.state === "playing") this.input.lock();
    });
    document.addEventListener("pointerlockchange", () => {
      if (!document.pointerLockElement && this.state === "playing" && !this.panels.open) this.openPause("map");
    });
    addEventListener("blur", () => {
      if (this.state === "playing") this.openPause("game");
    });
    addEventListener("pagehide", () => {
      if (this.mode === "free") this.persistFreeRoam();
    });

    startLoop({ step: (dt) => this.step(dt), render: () => this.frame() });
  }

  private resize(): void {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
    this.post.setSize(innerWidth, innerHeight);
  }

  // =========================================================================== flow
  private enterMenu(): void {
    this.state = "menu";
    this.hud.visible = false;
    this.hud.cinematic = false;
    this.menu.show();
    this.input.unlock();
    this.audio.playMusic(true);
    this.sky.setHours(17.6);
    this.rig.snap();
  }

  private resetWorld(): void {
    this.endMission(null);
    this.actors.clear();
    this.hud.clearFade();
    this.cutT = 0;
    this.race = null;
    this.freeSaveElapsed = 0;
    this.raceStartMarker?.dispose();
    this.raceStartMarker = null;
    this.marker(null);
    this.gps(null);
    this.objective(null);
    this.timers.length = 0;
    this.police.clear();
    this.skids.clear();
    this.wanted.clear();
    this.pickups.clear();
    for (const c of [...this.companions]) this.removeCompanion(c);
    if (this.player.vehicle) this.player.exitVehicle();
    for (const v of this.vehicles) v.dispose(this.scene);
    this.vehicles.length = 0;
    this.wrecks.clear();
    this.freeRoamVehicle = null;
    this.startMarker?.dispose();
    this.startMarker = null;
    this.waypoint = null;
    this.route = null;
    this.routeY = null;
    this.beacon?.dispose();
    this.beacon = null;
    this.player.health = 100;
    this.player.armor = 0;
    this.log.length = 0;
  }

  private beginStory(fresh: boolean): void {
    this.resetWorld();
    this.mode = "story";
    let save: SaveData | null = fresh ? null : loadGame();
    if (fresh) clearGame();
    if (!save) save = { money: 500, done: [], who: "mushfiq", hours: 8.5 };
    this.done = [...save.done];
    this.player.money = save.money;
    this.player.switchTo(save.who as Who);
    this.sky.setHours(save.hours);
    const at = this.curbside(this.done.length ? SPOTS.hideout : SPOTS.start);
    this.player.teleport(at.x, at.z, at.yaw);
    this.spawnStarterVehicles(at);
    this.menu.hide();
    if (fresh) this.startIntro();
    else {
      this.play();
      this.hud.titleCard("CONTINUE", this.player.name, "চলো, আবার শুরু করি", 4);
      this.refreshStartMarker();
    }
  }

  private beginFree(resume: boolean): void {
    this.resetWorld();
    this.mode = "free";
    const saved = resume ? loadFreeRoam() : null;
    if (!resume) clearFreeRoam();
    this.done = [];
    this.player.money = saved?.money ?? 20000;
    this.raceWins = saved?.streetRaceWins ?? 0;
    this.bestRaceSeconds = saved?.streetRaceBestSeconds ?? null;
    this.player.switchTo(saved?.who ?? this.player.who);
    this.sky.setHours(saved?.hours ?? 8.5);
    const road = saved ? this.city.graph.nearestEdge(saved.x, saved.z) : null;
    const at = saved && road && road.dist <= 50
      ? this.curbside({ x: saved.x, z: saved.z })
      : this.curbside(SPOTS.start);
    this.player.teleport(at.x, at.z, saved?.yaw ?? at.yaw);
    if (saved?.vehicle) this.spawnSavedVehicle(at, saved.vehicle);
    else this.spawnStarterVehicles(at);
    this.refreshRaceStartMarker();
    this.menu.hide();
    this.play();
    this.hud.titleCard(saved ? "CONTINUE FREE ROAM" : "FREE ROAM", "Dhaka", "ঢাকা শহর, যা খুশি করো", 5);
    this.hud.help("Free roam: races, repairs, and saved progress. Find the teal <b>R</b> at Karwan Bazar to race. <kbd>F</kbd> take a vehicle · <kbd>M</kbd> map.", 9);
    this.persistFreeRoam();
  }

  /** The pavement beside the nearest road, facing along it. */
  private curbside(p: { x: number; z: number }): { x: number; z: number; yaw: number } {
    const hit = this.city.graph.nearestEdge(p.x, p.z, (e) => e.width >= 5, 4) ?? this.city.graph.nearestEdge(p.x, p.z);
    if (!hit) return { ...p, yaw: 0 };
    const e = hit.edge;
    const off = e.width / 2 + 1.6;
    return { x: hit.x + e.dz * off, z: hit.z - e.dx * off, yaw: Math.atan2(-e.dx, -e.dz) };
  }

  private spawnStarterVehicles(at: { x: number; z: number }): void {
    const hit = this.city.graph.nearestEdge(at.x, at.z);
    if (!hit) return;
    const e = hit.edge;
    const lx = e.dz, lz = -e.dx;
    const yaw = Math.atan2(-e.dx, -e.dz);
    const side = e.width / 2 + 0.2;
    const kinds: VehicleKind[] = ["cng", "sedan", "rickshaw"];
    kinds.forEach((k, i) => {
      const d = 5 + i * 7;
      this.spawnVehicle(k, hit.x + e.dx * d + lx * side, hit.z + e.dz * d + lz * side, yaw);
    });
  }

  private spawnSavedVehicle(at: { x: number; z: number; yaw: number }, saved: NonNullable<FreeRoamSaveData["vehicle"]>): void {
    const hit = this.city.graph.nearestEdge(at.x, at.z);
    if (!hit) {
      const vehicle = this.spawnVehicle(saved.kind, at.x, at.z, at.yaw);
      vehicle.health = saved.health;
      vehicle.nitro = saved.nitro;
      this.freeRoamVehicle = vehicle;
      return;
    }
    const edge = hit.edge;
    const side = edge.width / 2 + 0.2;
    const offset = 4;
    const x = hit.x + edge.dx * offset + edge.dz * side;
    const z = hit.z + edge.dz * offset - edge.dx * side;
    const yaw = Math.atan2(-edge.dx, -edge.dz);
    const vehicle = this.spawnVehicle(saved.kind, x, z, yaw);
    vehicle.health = saved.health;
    vehicle.nitro = saved.nitro;
    this.freeRoamVehicle = vehicle;
  }

  private startIntro(): void {
    this.state = "intro";
    this.introT = 0;
    this.hud.visible = true;
    this.hud.cinematic = true;
    this.audio.playMusic(true);
    this.rig.snap();
    this.hud.titleCard("VORTARZ GAMES PRESENTS", "Bishal Dakati", "বিশাল ডাকাতি · কারওয়ান বাজার, ঢাকা", 7);
  }

  private play(): void {
    this.state = "playing";
    this.hud.visible = true;
    this.hud.cinematic = false;
    this.audio.playMusic(false);
    this.input.lock();
    this.rig.yaw = this.player.vehicle ? this.player.vehicle.yaw : this.player.yaw;
    this.rig.snap();
  }

  private openPause(tab: string): void {
    if (this.state !== "playing") return;
    if (this.mode === "free") this.persistFreeRoam();
    this.state = "paused";
    this.input.unlock();
    this.pause.open({
      who: this.player.name, money: this.player.money, hour: Math.floor(this.sky.hours), minute: this.sky.minute,
      district: districtAt(this.player.pos.x, this.player.pos.z).en, mission: this.mission ? { title: `${this.mission.def.title.en} · ${this.mission.def.title.bn}`, brief: this.mission.def.brief } : null,
      log: this.log, player: { x: this.player.pos.x, z: this.player.pos.z, yaw: this.player.vehicle ? this.player.vehicle.yaw : this.player.yaw },
      blips: this.blips(), route: this.route, waypoint: this.waypoint,
    }, tab);
    this.audio.ui("select");
  }

  private resume(): void {
    if (this.state !== "paused") return;
    this.pause.close();
    this.panels.close();
    this.state = "playing";
    this.input.lock();
    this.audio.ui("back");
  }

  private quitToMenu(): void {
    if (this.mode === "story") this.save();
    else this.persistFreeRoam();
    this.pause.close();
    this.resetWorld();
    this.enterMenu();
  }

  private save(): void {
    if (this.mode !== "story") return;
    saveGame({ money: this.player.money, done: this.done, who: this.player.who, hours: this.sky.hours });
  }

  private persistProgress(): void {
    if (this.mode === "story") this.save();
    else this.persistFreeRoam();
  }

  private persistFreeRoam(): void {
    if (this.mode !== "free" || this.race || this.state === "menu") return;
    const pos = this.playerPos;
    let vehicle = this.player.vehicle ?? this.freeRoamVehicle;
    if (vehicle && (vehicle.health <= 0 || this.wrecks.get(vehicle)?.dead)) {
      if (vehicle === this.freeRoamVehicle) this.freeRoamVehicle = null;
      vehicle = null;
    }
    const save: FreeRoamSaveData = {
      money: this.player.money,
      who: this.player.who,
      hours: this.sky.hours,
      x: pos.x,
      z: pos.z,
      yaw: this.player.vehicle?.yaw ?? this.player.yaw,
      streetRaceWins: this.raceWins,
      streetRaceBestSeconds: this.bestRaceSeconds,
      vehicle: vehicle ? { kind: vehicle.kind, health: vehicle.health, nitro: vehicle.nitro } : null,
    };
    storeFreeRoam(save);
  }

  // =========================================================================== MissionHost
  get playerPos(): THREE.Vector3 {
    return this.player.vehicle ? this.player.vehicle.position : this.player.pos;
  }
  get playerVehicle(): VehicleEntity | null {
    return this.player.vehicle;
  }
  get wantedLevel(): number {
    return this.wanted.level;
  }
  get who(): Who {
    return this.player.who;
  }
  setWanted(level: number): void {
    this.wanted.atLeast(level);
  }
  say(who: string, bn: string, en: string, secs = 4): void {
    this.hud.subtitle(bn, en, secs, who, this.settings.subtitles);
    this.dialogueBusy = secs;
  }
  help(html: string, secs = 6): void {
    this.hud.help(html, secs);
  }
  objective(html: string | null): void {
    this.hud.objective(html);
  }
  marker(p: { x: number; z: number } | null, radius = 5, color = 0xffd23f): void {
    if (!p) {
      this.objMarker?.dispose();
      this.objMarker = null;
      return;
    }
    if (this.objMarker && this.objMarker.radius === radius && this.objMarker.color === color) this.objMarker.moveTo(p.x, p.z);
    else {
      this.objMarker?.dispose();
      this.objMarker = new Marker(this.scene, p.x, p.z, radius, color);
    }
  }
  gps(p: { x: number; z: number } | null): void {
    if (p?.x !== this.gpsTarget?.x || p?.z !== this.gpsTarget?.z) this.routeTimer = 0;
    this.gpsTarget = p;
  }
  timer(secs: number | null): void {
    this.missionTimer = secs;
  }
  spawnVehicle(kind: VehicleKind, x: number, z: number, yaw: number, tint?: number): VehicleEntity {
    const v = new VehicleEntity(SPECS[kind], this.scene);
    const s = SPECS[kind];
    v.model.root.position.set(x, s.halfExtents[1] + s.suspensionRest + s.wheelRadius + 0.2, z);
    v.model.root.rotation.set(0, yaw, 0);
    v.enablePhysics(this.phys);
    if (tint !== undefined)
      v.model.root.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        // procedural bodies name the mesh "paint"; the Blender models name the material (paint, paint_white).
        // Those materials are shared by every vehicle of the kind, so give this one its own copy.
        const respray = (m: THREE.Material): THREE.Material => {
          if (o.name !== "paint" && !m.name.startsWith("paint")) return m;
          const c = m.clone() as THREE.MeshStandardMaterial;
          c.color.setHex(tint);
          return c;
        };
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map(respray) : respray(mesh.material);
      });
    this.vehicles.push(v);
    return v;
  }
  gauge(label: string | null, value = 0, tone: "good" | "bad" = "good"): void {
    this.hud.gauge(label, value, tone);
  }
  setClock(hour: number, caption: string, pace = 1): void {
    this.cutT = 2.4;
    this.hud.fadeThrough(caption, () => {
      this.sky.setHours(hour);
      this.sky.setWeather(0);
      this.sky.timeScale = CLOCK_SPEED * pace;
    });
  }
  parkVehicle(kind: VehicleKind, at: Berth, tint?: number): VehicleEntity {
    // clear whatever is already parked there, or physics would throw the two apart
    const room = SPECS[kind].halfExtents[2] + 1;
    for (const v of [...this.vehicles])
      if (v !== this.player.vehicle && Math.hypot(v.position.x - at.x, v.position.z - at.z) < room + v.spec.halfExtents[2]) this.dropVehicle(v);
    const v = this.spawnVehicle(kind, at.x, at.z, at.yaw, tint);
    this.missionVehicles.add(v);
    return v;
  }
  doorway(v: VehicleEntity): Spot {
    const [hx, , hz] = v.spec.halfExtents;
    const p = v.model.root.localToWorld(new THREE.Vector3(-(hx + 0.55), 0, -hz * 0.72));
    return { x: p.x, z: p.z };
  }
  kerb(p: Spot, along = 0): Berth {
    return kerbside(this.city.graph, p, along);
  }
  lane(p: Spot, halfWidth = 1): Berth {
    return kerbLane(this.city.graph, p, halfWidth);
  }
  canSee(a: Spot, b: Spot): boolean {
    return this.police.canSee(new THREE.Vector3(a.x, 0, a.z), new THREE.Vector3(b.x, 0, b.z));
  }
  /** Nothing solid at waist height on the straight line from a to b (walls; not vehicles or people). */
  private openGround(a: Spot, b: Spot): boolean {
    const dx = b.x - a.x, dz = b.z - a.z;
    const d = Math.hypot(dx, dz);
    if (d < 1e-4) return true;
    const { rapier, world } = this.phys;
    const f = rapier.QueryFilterFlags;
    const ray = new rapier.Ray({ x: a.x, y: 1, z: a.z }, { x: dx / d, y: 0, z: dz / d });
    return !world.castRay(ray, d, true, f.EXCLUDE_DYNAMIC | f.EXCLUDE_KINEMATIC);
  }
  actor(o: ActorOptions): MissionActor {
    return this.actors.spawn(o);
  }
  prop(kind: PropKind): MissionProp {
    const g = buildProp(kind);
    this.props.add(g);
    return {
      place: (p) => {
        this.scene.add(g);
        g.position.set(p.x, 0, p.z);
        g.rotation.set(0, 0.4, 0);
      },
      carry: () => {
        const v = this.player.vehicle;
        const holder = this.player.char;
        holder.carrying = !v;
        if (v) return loadProp(g, v);
        if (g.parent === holder.root) return;
        // held in front, resting on the forearms
        holder.root.add(g);
        g.position.set(0, 1.02, -0.48);
        g.rotation.set(0, 0, 0);
      },
      remove: () => {
        if (g.parent === this.player.char.root) this.player.char.carrying = false;
        this.props.delete(g);
        disposeProp(g);
      },
    };
  }
  spawnCompanion(look?: Look): Character {
    const c = new Character(look ?? (this.player.who === "mushfiq" ? meherinLook() : mushfiqLook()));
    this.scene.add(c.root);
    this.companions.push(c);
    return c;
  }
  companionBoard(c: Character, v: VehicleEntity): void {
    this.scene.remove(c.root);
    c.root.removeFromParent();
    const seat = v.model.driverSeat.clone();
    if (v.spec.kind === "rickshaw" || v.spec.kind === "cng") seat.set(0, seat.y + (v.spec.kind === "rickshaw" ? 0.25 : 0), seat.z + (v.spec.kind === "rickshaw" ? 1.1 : 0.85));
    else seat.x = -seat.x;
    c.pose = "sit";
    c.root.position.copy(seat);
    c.root.rotation.set(0, 0, 0);
    v.model.root.add(c.root);
    v.passengers.push(c);
  }
  companionHangOn(c: Character, v: VehicleEntity): void {
    c.root.removeFromParent();
    // the same spot the helpers on traffic buses hold
    c.root.position.set(-1.45, -v.spec.halfExtents[1] + 0.25, -3.7);
    c.root.rotation.set(0, Math.PI / 2, 0);
    c.pose = "wave";
    v.model.root.add(c.root);
    v.passengers.push(c);
  }
  companionAlight(c: Character): void {
    const v = this.vehicles.find((q) => q.passengers.includes(c));
    const from = v ? this.doorway(v) : { x: c.root.position.x, z: c.root.position.z };
    this.removeCompanion(c);
    const kerb = this.kerb(from);
    this.actors.adopt(c, { ...from, yaw: kerb.yaw }).leave(kerb);
  }
  removeCompanion(c: Character): void {
    c.root.removeFromParent();
    const i = this.companions.indexOf(c);
    if (i >= 0) this.companions.splice(i, 1);
    for (const v of this.vehicles) v.passengers = v.passengers.filter((p) => p !== c);
  }
  addMoney(n: number): void {
    this.player.money = Math.max(0, this.player.money + n);
  }
  sound(kind: "phone" | "pickup" | "sting"): void {
    if (kind === "phone") this.audio.phone();
    else if (kind === "pickup") this.audio.pickup();
    else this.audio.sting("fail");
  }
  titleCard(t1: string, t2: string, t3: string): void {
    this.hud.titleCard(t1, t2, t3, 5);
  }

  // =========================================================================== missions
  private refreshRaceStartMarker(): void {
    this.raceStartMarker?.dispose();
    this.raceStartMarker = null;
    if (this.mode === "free" && !this.race)
      this.raceStartMarker = new Marker(this.scene, SPOTS.karwanBazar.x, SPOTS.karwanBazar.z, 4, 0x53d6c5);
  }

  private nearRaceStart(pos: { x: number; z: number }): boolean {
    return this.mode === "free" && !this.race && !!this.raceStartMarker &&
      Math.hypot(pos.x - SPOTS.karwanBazar.x, pos.z - SPOTS.karwanBazar.z) <= 12;
  }

  private startStreetRace(v: VehicleEntity): boolean {
    if (!this.nearRaceStart(v.position)) return false;
    if ((v.physics?.speedKmh ?? 0) >= 3) {
      this.hud.help("Stop at the start marker to begin the race.", 3);
      return true;
    }
    if (v.health <= 0 || this.wrecks.get(v)?.dead) {
      this.hud.help("You need a working vehicle to race.", 3);
      return true;
    }
    this.race = new StreetRace(STREET_RACE_CHECKPOINTS, STREET_RACE_TIME_LIMIT);
    this.raceStartMarker?.dispose();
    this.raceStartMarker = null;
    this.setRaceCheckpoint();
    this.audio.ui("select");
    const record = this.bestRaceSeconds === null
      ? "First run"
      : `Personal best ${formatRaceTime(this.bestRaceSeconds)} · ${this.raceWins} wins`;
    this.hud.titleCard("FREE ROAM EVENT", "Dhaka Street Race", record, 4);
    this.log.push("Started: Dhaka Street Race");
    return true;
  }

  private setRaceCheckpoint(): void {
    const race = this.race;
    const target = race?.target;
    if (!race || !target) return;
    this.marker(target, target.radius, 0x53d6c5);
    this.gps(target);
    this.objective(`Street race · checkpoint <em>${race.checkpoint + 1}/${race.checkpoints.length}: ${target.name}</em>`);
    this.hud.help(`Checkpoint ${race.checkpoint + 1}: ${target.name}`, 2.5);
  }

  private finishStreetRace(passed: boolean): void {
    if (!this.race) return;
    const elapsed = this.race.elapsed;
    this.race = null;
    this.marker(null);
    this.gps(null);
    this.objective(null);
    if (passed) {
      this.raceWins++;
      const newRecord = this.bestRaceSeconds === null || elapsed < this.bestRaceSeconds;
      if (newRecord) this.bestRaceSeconds = elapsed;
      this.addMoney(STREET_RACE_REWARD);
      this.audio.missionPassed();
      this.hud.showBig(
        "passed",
        "রেস জিতছস!",
        "Dhaka Street Race won",
        `<p>Time: ${formatRaceTime(elapsed)}${newRecord ? " · New personal best!" : ""}</p><div class="reward">+${formatMoney(STREET_RACE_REWARD)}</div>`,
        6,
      );
      this.log.push(`Won: Dhaka Street Race · +${formatMoney(STREET_RACE_REWARD)}`);
    } else {
      this.audio.sting("fail");
      this.hud.showBig("failed", "সময় শেষ!", "Street race failed · Time ran out", "", 5);
      this.log.push("Failed: Dhaka Street Race · Time ran out");
    }
    this.refreshRaceStartMarker();
    this.persistFreeRoam();
  }

  private cancelStreetRace(): void {
    if (!this.race) return;
    this.race = null;
    this.marker(null);
    this.gps(null);
    this.objective(null);
    this.log.push("Abandoned: Dhaka Street Race");
    this.refreshRaceStartMarker();
  }

  private refreshStartMarker(): void {
    this.startMarker?.dispose();
    this.startMarker = null;
    if (this.mode !== "story" || this.mission) return;
    const next = nextMission(this.done);
    if (!next) return;
    this.startMarker = new Marker(this.scene, next.start.x, next.start.z, 2.5, 0xffd23f);
    this.startArmed = false; // must step out of it before it can trigger
  }

  private startMission(def: MissionDef): void {
    this.startMarker?.dispose();
    this.startMarker = null;
    this.mission = { def, script: def.create() };
    this.log.push(`Started: ${def.title.en} (${def.title.bn})`);
  }

  private endMission(result: "passed" | { fail: string } | null): void {
    if (!this.mission) return;
    const { def, script } = this.mission;
    script.dispose(this);
    this.mission = null;
    this.missionTimer = null;
    for (const g of this.props) disposeProp(g);
    this.props.clear();
    this.player.char.carrying = false;
    if (result === "passed") this.actors.dismiss();
    else {
      this.actors.clear();
      // a retry spawns its own, so don't leave the old one in its place
      for (const v of this.missionVehicles) if (v !== this.player.vehicle) this.dropVehicle(v);
    }
    this.missionVehicles.clear();
    this.sky.timeScale = CLOCK_SPEED;
    if (result === "passed") {
      this.done.push(def.id);
      this.addMoney(def.reward);
      this.audio.missionPassed();
      this.hud.showBig("passed", def.title.bn, `Mission passed · ${def.title.en}`, `<div class="reward">+${formatMoney(def.reward)}</div>`, 6);
      this.log.push(`Passed: ${def.title.en} · +${formatMoney(def.reward)}`);
      this.save();
      if (!nextMission(this.done))
        this.later(6.5, () => {
          this.hud.titleCard("STORY COMPLETE", "Bishal Dakati", "ঢাকা এখন তোমাদের", 8);
          this.help("You finished the story. Dhaka is yours: keep exploring, keep causing trouble. Thanks for playing!", 10);
        });
    } else if (result) {
      this.audio.sting("fail");
      this.hud.showBig("failed", "কাজ হয় নাই!", `Mission failed · ${result.fail}`, "", 5);
      this.log.push(`Failed: ${def.title.en} — ${result.fail}`);
    }
    this.marker(null);
    this.gps(null);
    this.objective(null);
    for (const c of [...this.companions]) this.removeCompanion(c);
    this.later(4, () => this.refreshStartMarker());
  }

  /** Run something after `secs` of game time (pauses with the game, cleared on quit). */
  private later(secs: number, fn: () => void): void {
    this.timers.push({ t: secs, fn });
  }

  private tickTimers(dt: number): void {
    for (let i = this.timers.length - 1; i >= 0; i--) {
      const tm = this.timers[i];
      tm.t -= dt;
      if (tm.t <= 0) {
        this.timers.splice(i, 1);
        tm.fn();
      }
    }
  }

  // =========================================================================== crime & helpers
  private copNear(pos: THREE.Vector3, r: number): boolean {
    if (this.police.units.some((u) =>
      u.ent.position.distanceTo(pos) < r && this.police.canSee(u.ent.position, pos))) return true;
    return this.peds.peds.some((p) =>
      (p.role === "police" || p.role === "trafficPolice") &&
      p.pos.distanceTo(pos) < r && this.police.canSee(p.pos, pos));
  }

  private crime(pos: THREE.Vector3, severity: number, witnessChance: number, what: string): void {
    if (this.state !== "playing") return;
    if (this.copNear(pos, 55)) {
      if (this.wanted.level === 0) this.log.push(`Wanted: ${what}`);
      this.wanted.add(severity);
      return;
    }
    let witnesses = 0;
    for (const ped of this.peds.peds) {
      if (ped.state === "knocked" || ped.down || ped.pos.distanceTo(pos) > 60) continue;
      if (this.police.canSee(ped.pos, pos)) witnesses++;
    }
    if (Math.random() < combinedWitnessChance(witnesses, witnessChance)) {
      if (this.wanted.level === 0) this.log.push(`Wanted: ${what}`);
      this.wanted.atLeast(1);
    }
  }

  private bark(kind: BarkKind, pos: THREE.Vector3): void {
    if (this.state !== "playing" || this.dialogueBusy > 0) return;
    if (pos.distanceTo(this.playerPos) > 30) return;
    const b = pickBark(kind, this.settings.profanityFilter);
    this.hud.subtitle(b.bn, b.en, 3, undefined, this.settings.subtitles);
    this.dialogueBusy = 1.5;
  }

  private blips(): Blip[] {
    const b: Blip[] = [];
    b.push({ ...SPOTS.garage, kind: "garage", label: "Dhanmondi garage" });
    if (this.raceStartMarker) b.push({ ...SPOTS.karwanBazar, kind: "race", label: "Street race" });
    if (this.mode === "story") b.push({ ...SPOTS.hideout, kind: "hideout" });
    if (this.startMarker) b.push({ x: this.startMarker.x, z: this.startMarker.z, kind: "mission" });
    if (this.objMarker) b.push({ x: this.objMarker.x, z: this.objMarker.z, kind: "target" });
    if (this.waypoint) b.push({ ...this.waypoint, kind: "waypoint" });
    for (const u of this.police.units) b.push({ x: u.ent.position.x, z: u.ent.position.z, kind: "police" });
    for (const c of this.police.cops) b.push({ x: c.pos.x, z: c.pos.z, kind: "police" });
    return b;
  }

  private updateRoute(dt: number): void {
    const target = this.gpsTarget ?? this.waypoint;
    if (!target) {
      this.route = null;
      this.routeY = null;
      return;
    }
    const p = this.playerPos;
    const onFoot = !this.player.vehicle;
    // switching between walking and driving needs a different route (one-ways, flyovers)
    if (onFoot !== this.routeOnFoot) {
      this.routeOnFoot = onFoot;
      this.routeTimer = 0;
    }
    if (this.waypoint && !this.gpsTarget && Math.hypot(p.x - target.x, p.z - target.z) < (onFoot ? 10 : 22)) {
      this.waypoint = null;
      this.route = null;
      this.routeY = null;
      this.audio.ui("select");
      this.hud.help("You have reached your destination.", 3);
      return;
    }
    this.routeTimer -= dt;
    if (this.routeTimer > 0) return;
    this.routeTimer = 1.2;
    const g = this.city.graph;
    // on foot: stay off flyovers and ignore one-way streets; driving follows traffic direction
    const all = onFoot
      ? g.path(g.nearestNode(p.x, p.z, walkable), g.nearestNode(target.x, target.z, walkable), 30000, true, true)
      : g.drive({ x: p.x, y: Math.max(0, p.y - 1), z: p.z }, this.player.vehicle!.forward(), target)?.ids ?? [];
    // a destination off the road: follow the street to the nearest point, then cross, not cut the corner
    const { ids, off } = g.approach(all, p, target.x, target.z);
    const pts: number[] = [p.x, p.z];
    const ys: number[] = [onFoot ? 0 : Math.max(0, p.y - 1)];
    for (const id of ids) {
      pts.push(g.nodes[id].x, g.nodes[id].z);
      ys.push(g.nodes[id].y);
    }
    if (off) {
      pts.push(off.x, off.z);
      ys.push(ids.length ? g.nodes[ids[ids.length - 1]].y : ys[ys.length - 1]);
    }
    pts.push(target.x, target.z);
    ys.push(0);
    this.route = pts;
    this.routeY = ys;
  }

  /** The 3D beacon, the chevrons on the road, and the on-screen distance marker for the destination. */
  private updateWaypointVisuals(dt: number): void {
    const wp = this.waypoint;
    if (wp) {
      if (!this.beacon) this.beacon = new WaypointBeacon(this.scene, wp.x, wp.z);
      else if (this.beacon.x !== wp.x || this.beacon.z !== wp.z) this.beacon.moveTo(wp.x, wp.z);
      this.beacon.update(dt, this.camera);
    } else if (this.beacon) {
      this.beacon.dispose();
      this.beacon = null;
    }
    this.trail ??= new RouteTrail(this.scene);
    const p = this.playerPos;
    const onFoot = !this.player.vehicle;
    this.trail.update(dt, this.route, this.routeY, p.x, p.z, onFoot);

    if (!wp) {
      this.hud.waypoint(null);
      return;
    }
    // project the beacon onto the screen; clamp to the screen edge with an arrow when it's off-screen
    const W = innerWidth, H = innerHeight;
    const v = new THREE.Vector3(wp.x, 9, wp.z).project(this.camera);
    const behind = v.z > 1;
    const nx = behind ? -v.x : v.x, ny = behind ? -v.y : v.y;
    let sx = (nx * 0.5 + 0.5) * W, sy = (-ny * 0.5 + 0.5) * H;
    const mx = 70, top = 80, bottom = 160;
    const off = behind || sx < mx || sx > W - mx || sy < top || sy > H - bottom;
    const cx = W / 2, cy = H / 2;
    const dx = sx - cx, dy = sy - cy;
    if (off) {
      const kx = (W / 2 - mx) / Math.max(1e-3, Math.abs(dx));
      const ky = (dy < 0 ? cy - top : H - bottom - cy) / Math.max(1e-3, Math.abs(dy));
      const k = Math.min(kx, ky);
      sx = cx + dx * k;
      sy = cy + dy * k;
    }
    const d = remainingLength(this.route, p.x, p.z, wp.x, wp.z);
    this.hud.waypoint({
      x: sx, y: sy, off, angle: (Math.atan2(dy, dx) * 180) / Math.PI,
      text: formatDistance(d), eta: formatEta(d, onFoot ? 1.7 : 11),
    });
  }

  // =========================================================================== fixed step: physics
  private step(dt: number): void {
    if (this.state === "paused") return;
    const sdt = dt * this.slowmo;
    if (sdt <= 1e-6) return;
    const pv = this.player.vehicle;
    for (const v of this.vehicles) {
      if (!v.physics) continue;
      const w = this.wrecks.get(v);
      const inp = v === pv && this.state === "playing" && !w?.dead ? this.drive : { throttle: 0, steer: 0, brake: v !== pv, reset: false };
      v.physics.update(sdt, inp);
    }
    this.police.stepPhysics(sdt);
    if (pv?.physics) {
      const lv = pv.physics.body.linvel();
      this.prevVel.set(lv.x, lv.y, lv.z);
    }
    this.phys.world.timestep = sdt;
    this.phys.world.step();
    this.drive.reset = false;
    if (pv?.physics && this.state === "playing") {
      const lv = pv.physics.body.linvel();
      const dv = Math.hypot(lv.x - this.prevVel.x, lv.y - this.prevVel.y, lv.z - this.prevVel.z);
      if (dv > 3.2) this.onCrash(pv, dv);
    }
  }

  private onCrash(v: VehicleEntity, dv: number): void {
    const dmg = (dv - 3.2) * 32;
    v.health -= dmg;
    this.audio.crash(Math.min(1, dv / 14));
    this.rig.addShake(Math.min(1, dv / 10));
    this.particles.sparks(v.position.clone().add(v.forward().multiplyScalar(v.spec.halfExtents[2])), Math.min(24, Math.round(dv * 2)));
    if (v.spec.kind === "rickshaw" || v.spec.kind === "cng") {
      this.player.damage((dv - 3.2) * 2.5);
      this.hud.damageFlash(0.3);
    } else if (dv > 9) this.player.damage((dv - 9) * 2);
    // who did we hit?
    const car = this.traffic.nearest(v.position, v.spec.halfExtents[2] + 5);
    if (car) {
      car.stunned = 3;
      car.blocked = 3;
      if (car.ent.isPolice) this.crime(v.position, 1, 1, "hit a police car");
      else this.bark(Math.random() < 0.5 ? "hit" : "honked", car.ent.position);
    }
    const unit = this.police.nearestUnit(v.position, v.spec.halfExtents[2] + 5);
    if (unit && this.wanted.level === 0) {
      this.wanted.add(1);
      this.log.push("Wanted: rammed a police pickup");
    }
    this.crashBarkCD -= 1;
    if (dv > 7 && this.crashBarkCD <= 0 && this.dialogueBusy <= 0) {
      this.crashBarkCD = 6;
      const b = pickBark(this.player.who === "mushfiq" ? "mushfiqCrash" : "meherinCrash", this.settings.profanityFilter);
      this.hud.subtitle(b.bn, b.en, 2.5, this.player.name, this.settings.subtitles);
    }
  }

  // =========================================================================== per frame
  private frame(): void {
    const now = performance.now() / 1000;
    const rawDt = Math.min(0.1, this.time ? now - this.time : 0.016);
    this.time = now;
    if (!this.city) return;
    const dt = rawDt * this.slowmo;
    this.fpsAcc.t += rawDt;
    this.fpsAcc.n++;
    if (this.fpsAcc.t > 0.5) {
      this.fpsAcc.fps = this.fpsAcc.n / this.fpsAcc.t;
      this.fpsAcc.t = this.fpsAcc.n = 0;
    }

    switch (this.state) {
      case "menu":
        this.frameMenu(rawDt);
        break;
      case "intro":
        this.frameIntro(rawDt);
        break;
      case "playing":
      case "dead":
        this.framePlay(dt, rawDt);
        break;
      case "paused":
        this.framePaused();
        break;
    }

    const night = this.sky.night;
    this.city.stream(this.playerPos.x, this.playerPos.z);
    this.city.update(this.state === "paused" ? 0 : dt, night, this.sky.rain);
    this.particles.update(this.state === "paused" ? 0 : dt);
    this.tracers.update(dt);
    const pv = this.player.vehicle;
    this.audio.update(rawDt, {
      engine: this.state === "playing" && pv ? pv.spec.kind : null,
      rpm: pv?.physics ? pv.physics.rpm : 0,
      throttle: Math.abs(this.drive.throttle),
      rain: this.sky.rain,
      siren: this.police.units.length ? Math.max(0, 1 - Math.min(...this.police.units.map((u) => u.ent.position.distanceTo(this.playerPos))) / 160) : 0,
      traffic: Math.min(1, this.traffic.cars.length / 40),
      inMenu: this.state === "menu" || this.state === "paused",
    });
    this.post.desat = this.state === "dead" ? Math.min(1, this.post.desat + rawDt * 0.8) : Math.max(0, this.post.desat - rawDt);
    this.post.render(now, night);
    this.input.endFrame();
  }

  private frameMenu(dt: number): void {
    this.menuT += dt;
    const shot = MENU_SHOTS[Math.floor(this.menuT / 16) % MENU_SHOTS.length];
    const local = (this.menuT % 16) / 16;
    const a = local * 0.9 + Math.floor(this.menuT / 16) * 1.7;
    const focus = new THREE.Vector3(shot.at.x, 0, shot.at.z);
    const pos = new THREE.Vector3(focus.x + Math.cos(a) * shot.r, shot.h + Math.sin(local * Math.PI) * 10, focus.z + Math.sin(a) * shot.r);
    if (local < 0.02) this.rig.snap();
    this.rig.cinematic(dt, pos, focus.clone().setY(4), 48, 4);
    this.sky.update(dt * 3, this.camera.position, true);
    this.traffic.update(dt, focus, [], this.sky.night, this.settings.traffic);
    this.peds.update(dt, focus, null, new THREE.Vector3(), this.settings.traffic);
    if (this.panels.open && this.input.hit("Escape")) this.panels.close();
  }

  private frameIntro(dt: number): void {
    this.introT += dt;
    const p = this.player.pos;
    const t = Math.min(1, this.introT / 11);
    const e = t * t * (3 - 2 * t);
    const from = new THREE.Vector3(p.x + 120, 90, p.z + 140);
    const to = new THREE.Vector3(p.x + 3, 2.6, p.z + 6);
    this.rig.cinematic(dt, from.lerp(to, e), new THREE.Vector3(p.x, 1.4 + (1 - e) * 10, p.z), 50 - e * 8, 6);
    this.sky.update(dt, this.camera.position, true);
    this.traffic.update(dt, p, [{ x: p.x, z: p.z, r: 1 }], this.sky.night, this.settings.traffic);
    this.peds.update(dt, p, null, new THREE.Vector3(), this.settings.traffic);
    this.player.update(dt, this.input, this.rig.yaw, false);
    if (this.introT > 3 && this.introT < 3.1) this.hud.subtitle("ঢাকা শহর। দুই কোটি মানুষ, আর সবাই কোথাও না কোথাও যাইতেছে।", "Dhaka. Twenty million people, and every one of them is going somewhere.", 4, "Mushfiq", this.settings.subtitles);
    if (this.introT > 7.2 && this.introT < 7.3) this.hud.subtitle("আমি? আমি যাইতেছি বিশাল কিছু করতে।", "Me? I'm going to do something big.", 3.5, "Mushfiq", this.settings.subtitles);
    if (this.introT > 11.5 || this.input.hit("Enter") || this.input.hit("Escape")) {
      this.rig.yaw = this.player.yaw;
      this.play();
      this.startMission(MISSIONS[0]);
    }
  }

  private framePaused(): void {
    if (this.panels.open) {
      if (this.input.hit("Escape")) this.panels.close();
      return;
    }
    if (this.input.hit("Escape") || this.input.hit("KeyM") || this.input.hit("Backspace")) this.resume();
    else if (this.input.hit("KeyQ")) this.pause.cycleTab(-1);
    else if (this.input.hit("KeyE")) this.pause.cycleTab(1);
    this.pause.draw(this.time, this.blips(), this.route);
  }

  private framePlay(dt: number, rawDt: number): void {
    const { input, player } = this;
    const alive = this.state === "playing";
    this.dialogueBusy -= rawDt;
    this.hurtCD -= dt;
    this.tickTimers(rawDt);
    this.cutT = Math.max(0, this.cutT - rawDt);
    const free = alive && this.cutT <= 0;

    if (alive) {
      if (input.hit("Escape") || input.hit("KeyP")) return this.openPause("map");
      if (input.hit("KeyM")) return this.openPause("map");
      const m = input.mouse();
      this.rig.input(m.dx, m.dy, this.settings.sensitivity, this.settings.invertY);
    }

    // ---------------------------------------------------------------- vehicle / foot control
    let pv = player.vehicle;
    if (alive && pv) {
      if (input.hit("KeyV"))
        this.hud.help(this.rig.toggleVehicleView(pv.yaw) ? "Hood camera · mouse/right stick to look around" : "Chase camera", 2);
      const w = this.wrecks.get(pv);
      const drive = input.drive();
      const nitro = updateNitro(pv.nitro, dt, input.sprint() && !drive.brake && !w?.dead, drive.throttle);
      pv.nitro = nitro.fuel;
      this.drive = { ...drive, boost: nitro.boosting };
      if (w?.dead) this.drive = { throttle: 0, steer: 0, brake: false, reset: false };
      else if (!free) this.drive = { throttle: 0, steer: 0, brake: true, reset: false };
      this.hornCD -= dt;
      if (input.down("KeyH") && this.hornCD <= 0) {
        this.hornCD = 0.35;
        this.audio.horn(pv.spec.kind, 0, true);
        this.peds.fleeFrom(pv.position.clone().add(pv.forward().multiplyScalar(6)), 7);
      }
      if (pv.isPolice && input.hit("KeyE")) pv.sirenOn = !pv.sirenOn;
      if (input.hit("KeyG")) {
        if (!this.startStreetRace(pv) && !this.race) this.repairAtGarage(pv);
      }
      if (input.hit("KeyF") && (pv.physics?.speedKmh ?? 0) < 30) {
        player.exitVehicle();
        this.rig.yaw = player.yaw;
        pv = null;
      } else if (input.hit("KeyF")) this.hud.help("Slow down before jumping out!", 2);
    } else if (alive && !pv) {
      this.drive = { throttle: 0, steer: 0, brake: false, reset: false };
      if (input.hit("KeyG")) {
        if (this.mode === "free" && this.nearRaceStart(player.pos)) this.hud.help("Get in a vehicle to start the street race.", 3);
        else this.saveAtHideout();
      }
      if (input.hit("Tab") && !this.mission) {
        player.switchTo(player.who === "mushfiq" ? "meherin" : "mushfiq");
        this.hud.switchSplash(player.name);
        this.rig.addShake(0.3);
        this.audio.ui("select");
      } else if (input.hit("Tab")) this.hud.help("You can't switch characters during a mission.", 2.5);
      this.tryEnterVehicle();
      pv = player.vehicle;
    }

    player.update(dt, input, this.rig.yaw, free && !pv);
    if (player.punchedThisFrame) {
      const dir = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
      const foe = this.actors.punch(player.front(0.8), dir);
      if (foe) {
        this.audio.punch();
        this.rig.addShake(0.12);
        this.particles.dust(foe.pos.clone().setY(1.3));
      }
      const hit = foe ? null : this.peds.punch(player.front(0.8), dir);
      if (hit) {
        this.audio.punch();
        if (hit.role === "police" || hit.role === "trafficPolice") this.wanted.add(1);
        else this.crime(hit.pos, 1, 0.15, "assault");
      }
    }

    // ---------------------------------------------------------------- the city around us
    const ppos = this.playerPos;
    const obstacles: Obstacle[] = [];
    const shape = (v: VehicleEntity) => ({ x: v.position.x, z: v.position.z, yaw: v.yaw, hx: v.spec.halfExtents[0], hz: v.spec.halfExtents[2] });
    if (pv) obstacles.push(shape(pv));
    else obstacles.push({ x: player.pos.x, z: player.pos.z, r: 0.8 });
    for (const v of this.vehicles) if (v !== pv && v.position.distanceTo(ppos) < 150) obstacles.push(shape(v));
    for (const u of this.police.units) obstacles.push(shape(u.ent));
    this.peds.roadObstacles(obstacles);
    const density = this.settings.traffic;
    this.traffic.update(dt, ppos, obstacles, this.sky.night, density);
    const vvel = new THREE.Vector3();
    if (pv?.physics) {
      const lv = pv.physics.body.linvel();
      vvel.set(lv.x, lv.y, lv.z);
    }
    this.peds.update(dt, ppos, pv, vvel, density);
    this.handlePedEvents(pv);
    this.recruitPatrolCops();

    const pres = this.police.update(dt, ppos, pv, this.wanted, this.sky.night);
    this.wanted.update(dt, pres.seen);
    for (const s of pres.shots) {
      this.tracers.shoot(s, ppos.clone().setY(ppos.y + 1.2));
      this.particles.muzzle(s);
      this.peds.fleeFrom(s, 35);
    }
    if (pres.damage > 0 && alive) {
      player.damage(pres.damage);
      this.hud.damageFlash(0.4);
      this.rig.addShake(0.2);
    }
    if (pres.vehicleDamage > 0 && pv) pv.health -= pres.vehicleDamage;
    if (alive && pres.bust && this.wanted.level > 0) {
      this.bust += dt;
      if (!pv) player.char.pose = "hands-up";
      if (this.bust > (pv ? 3 : 2.2)) this.die("busted");
    } else this.bust = Math.max(0, this.bust - dt * 2);

    // on foot: getting run over by traffic
    if (!pv && alive && this.hurtCD <= 0) {
      for (const c of this.traffic.cars) {
        if (c.speed < 2.5) continue;
        const local = c.ent.model.root.worldToLocal(player.pos.clone().setY(c.ride));
        const [hx, , hz] = c.ent.spec.halfExtents;
        if (Math.abs(local.x) < hx + 0.3 && Math.abs(local.z) < hz + 0.3) {
          player.damage(c.speed * 3.5);
          this.hud.damageFlash(0.6);
          this.rig.addShake(0.6);
          this.audio.thump();
          c.stunned = 3;
          c.speed = 0;
          this.hurtCD = 1;
          this.bark("honked", c.ent.position);
        }
      }
    }

    // potholes
    this.potCD -= dt;
    if (pv?.physics && this.potCD <= 0 && pv.physics.speedKmh > 14) {
      const p = this.city.potholeAt(pv.position.x, pv.position.z);
      if (p) {
        this.potCD = 0.5;
        const sp = pv.physics.speedKmh;
        const b = pv.physics.body;
        const m = b.mass();
        const side = (Math.random() - 0.5) * pv.spec.halfExtents[0] * 1.2;
        const pt = pv.model.root.localToWorld(new THREE.Vector3(side, 0, -pv.spec.halfExtents[2] * 0.5));
        b.applyImpulseAtPoint({ x: 0, y: m * Math.min(0.45, sp / 120), z: 0 }, { x: pt.x, y: pt.y, z: pt.z }, true);
        this.audio.thump();
        this.rig.addShake(Math.min(0.7, sp / 90));
        pv.health -= sp * 0.08;
        this.particles.dust(pv.position.clone().setY(0.3));
      }
    }

    this.updateVehicles(dt, pv);
    for (const c of this.companions) if (c.root.parent === this.scene) c.update(dt);
    const brawl = this.actors.update(dt, ppos, pv, vvel);
    this.actors.sweep(ppos);
    if (brawl.damage > 0 && alive) {
      player.damage(brawl.damage);
      this.audio.punch();
      this.hud.damageFlash(0.35);
      this.rig.addShake(0.25);
    }
    for (const a of brawl.struck) {
      this.audio.thump();
      this.rig.addShake(0.3);
      this.crime(a.pos, 1, 0.5, "hit-and-run");
    }

    // pickups (taka bundles)
    const got = this.pickups.update(dt, ppos, pv ? pv.spec.halfExtents[2] + 0.5 : 1.1);
    if (got > 0) {
      this.addMoney(got);
      this.audio.pickup();
    }

    // ---------------------------------------------------------------- missions
    if (alive && this.mission) {
      const r = this.mission.script.update(dt, this);
      if (r !== "running") this.endMission(r);
    }
    if (alive && this.race) {
      const progress = this.race.checkpoint;
      const result = this.race.update(dt, ppos);
      if (result === "passed") this.finishStreetRace(true);
      else if (result === "failed") this.finishStreetRace(false);
      else if (this.race && this.race.checkpoint !== progress) this.setRaceCheckpoint();
    }
    if (alive && this.startMarker) {
      this.startMarker.update(dt);
      if (!this.startMarker.contains(ppos)) this.startArmed = true;
      else if (this.startArmed) {
        const next = nextMission(this.done);
        if (next && this.wanted.level === 0) this.startMission(next);
        else if (next) this.hud.help("Lose the police before starting a job.", 2);
      }
    }
    this.objMarker?.update(dt);
    this.raceStartMarker?.update(dt);
    if (this.missionTimer !== null && this.mission) this.missionTimer = Math.max(0, this.missionTimer);
    this.updateRoute(dt);
    this.updateWaypointVisuals(rawDt);

    // death
    if (alive && player.health <= 0) this.die("wasted");
    if (this.state === "dead") {
      this.deathTimer -= rawDt;
      if (this.deathTimer <= 0) this.respawn();
    }

    // ---------------------------------------------------------------- camera / world / hud
    const lookBack = input.down("KeyC");
    this.sky.shadowRadius = pv ? 90 : 48; // tighter shadow frustum on foot = crisper contact shadows
    if (pv) this.rig.updateVehicle(rawDt, pv, lookBack);
    else this.rig.updateOnFoot(rawDt, player.pos, input.sprint());
    this.sky.update(dt, this.camera.position, true);
    if (pv && this.sky.night > 0.04) {
      const fwd = pv.forward();
      const nose = pv.spec.halfExtents[2] + 0.15;
      this.headlight.position.set(pv.position.x + fwd.x * nose, pv.position.y + 0.85, pv.position.z + fwd.z * nose);
      this.headlight.target.position.set(pv.position.x + fwd.x * 28, pv.position.y - 0.5, pv.position.z + fwd.z * 28);
      this.headlight.intensity = this.sky.night * 55;
    } else {
      this.headlight.intensity = 0;
    }
    this.prompts(pv);

    const d = districtAt(ppos.x, ppos.z);
    if (d.en !== this.lastDistrict) {
      this.lastDistrict = d.en;
      const road = this.city.graph.roadNameAt(ppos.x, ppos.z);
      this.hud.area(d.en, d.bn, road ? `${road.en}${road.bn ? " · " + road.bn : ""}` : "");
    }
    this.streetTimer -= dt;
    if (this.streetTimer <= 0) {
      this.streetTimer = 1;
      const road = this.city.graph.roadNameAt(ppos.x, ppos.z);
      const s = road ? `${road.en}${road.bn ? " · " + road.bn : ""}` : "";
      if (s && s !== this.lastStreet) {
        this.lastStreet = s;
        this.hud.street(s);
      }
    }

    const speedKmh = pv?.physics ? pv.physics.speedKmh : null;
    if (this.mode === "free" && !this.race && this.state === "playing") {
      this.freeSaveElapsed += rawDt;
      if (this.freeSaveElapsed >= 15) {
        this.freeSaveElapsed = 0;
        this.persistFreeRoam();
      }
    }
    this.hud.update(rawDt, {
      x: ppos.x, z: ppos.z, camYaw: this.rig.yaw,
      health: player.health / 100, armor: player.armor / 100, money: player.money,
      wanted: this.wanted.level, wantedFlash: pres.seen, wantedSearching: this.wanted.searching, wantedCooling: this.wanted.coolProgress > 0,
      hour: Math.floor(this.sky.hours), minute: this.sky.minute,
      speedKmh, vehicleHealth: pv ? pv.health / 1000 : 1, nitro: pv ? pv.nitro / 100 : null,
      blips: this.blips(), route: this.route, timer: this.race?.timeLeft ?? (this.mission ? this.missionTimer : null), t: this.time,
      fps: this.settings.showFps ? this.fpsAcc.fps : null,
      speedMap: 130 + Math.min(150, (speedKmh ?? 0) * 1.6),
    });
  }

  private tryEnterVehicle(): void {
    if (!this.input.hit("KeyF")) return;
    const p = this.player.pos;
    // parked / abandoned physics vehicles first
    let best: VehicleEntity | null = null;
    let bd = 99;
    for (const v of this.vehicles) {
      if (this.wrecks.get(v)?.dead) continue;
      const d = v.position.distanceTo(p) - v.spec.halfExtents[2];
      if (d < 2.4 && d < bd) {
        bd = d;
        best = v;
      }
    }
    const unit = this.police.nearestUnit(p, 4.5);
    if (!best && unit && this.police.release(unit)) {
      unit.sirenOn = false;
      this.vehicles.push(unit);
      best = unit;
      this.wanted.add(1);
      this.log.push("Wanted: stole a police pickup");
    }
    if (!best) {
      const car = this.traffic.nearest(p, 6);
      if (car && car.ent.position.distanceTo(p) - car.ent.spec.halfExtents[2] < 2.4) {
        const ent = this.traffic.takeOver(car);
        const driver = ent.driver;
        const out = ent.model.root.localToWorld(ent.model.exitSide.clone());
        ent.setDriver(null);
        if (driver) this.peds.addEjected(driver, out, ent.isPolice ? "police" : ent.spec.kind === "rickshaw" ? "rickshawalla" : "driver");
        ent.model.root.position.y += 0.15;
        ent.enablePhysics(this.phys);
        this.vehicles.push(ent);
        best = ent;
        this.audio.punch();
        const b = pickBark("carjack", this.settings.profanityFilter);
        this.hud.subtitle(b.bn, b.en, 3, undefined, this.settings.subtitles);
        this.dialogueBusy = 2;
        this.crime(p, ent.isPolice ? 2 : 1, 0.3, "carjacking");
      }
    }
    if (!best) return;
    this.player.enterVehicle(best);
    if (this.mode === "free") this.freeRoamVehicle = best;
    this.hud.vehicle(best.spec.name.en, best.spec.name.bn);
    this.rig.yaw = best.yaw;
    this.cullVehicles();
  }

  /** Keep the number of parked physics vehicles bounded. */
  private cullVehicles(): void {
    const keep = 14;
    if (this.vehicles.length <= keep) return;
    const p = this.playerPos;
    const sorted = [...this.vehicles].sort((a, b) => b.position.distanceTo(p) - a.position.distanceTo(p));
    for (const v of sorted) {
      if (this.vehicles.length <= keep) break;
      if (v === this.player.vehicle || this.missionVehicles.has(v) || v.position.distanceTo(p) < 120 || v.passengers.length) continue;
      this.dropVehicle(v);
    }
  }

  private dropVehicle(v: VehicleEntity): void {
    const i = this.vehicles.indexOf(v);
    if (i < 0) return;
    v.dispose(this.scene);
    this.vehicles.splice(i, 1);
    this.wrecks.delete(v);
  }

  private saveAtHideout(): void {
    if (Math.hypot(this.player.pos.x - SPOTS.hideout.x, this.player.pos.z - SPOTS.hideout.z) > HIDEOUT_SAVE_RADIUS) return;
    if (this.mode === "free") {
      if (this.race) {
        this.hud.help("Finish the street race before saving.", 3);
        return;
      }
      this.persistFreeRoam();
      this.audio.ui("select");
      this.hud.help("Free Roam progress saved at the Hatirjheel hideout.", 4);
      return;
    }
    if (this.mission) {
      this.hud.help("Finish the current job before saving.", 3);
      return;
    }
    this.save();
    this.audio.ui("select");
    this.hud.help("Progress saved at the Hatirjheel hideout.", 4);
  }

  private handlePedEvents(pv: VehicleEntity | null): void {
    for (const e of this.peds.events) {
      if (e.type === "hit") {
        this.audio.thump();
        this.rig.addShake(0.25);
        if (pv) pv.health -= 8;
        if (e.ped.role === "police" || e.ped.role === "trafficPolice") this.wanted.add(1);
        else this.crime(e.ped.pos, 1, e.speed > 12 ? 0.5 : 0.2, "hit-and-run");
        if (Math.random() < 0.45) this.pickups.drop(e.ped.pos, 20 + Math.round(Math.random() * 28) * 10);
        this.peds.fleeFrom(e.ped.pos, 20);
      } else if (e.type === "nearMiss") {
        this.bark("nearMiss", e.ped.pos);
      } else if (e.type === "punched") {
        this.bark("punched", e.ped.pos);
        if (Math.random() < 0.3) this.pickups.drop(e.ped.pos, 10 + Math.round(Math.random() * 15) * 10);
        this.peds.fleeFrom(e.ped.pos, 12);
      }
    }
  }

  /** Beat cops on foot join the chase when you're wanted. */
  private recruitPatrolCops(): void {
    if (this.wanted.level === 0) return;
    for (const p of this.peds.peds) {
      if (p.role !== "police" || p.state === "chase" || p.state === "knocked") continue;
      if (p.pos.distanceTo(this.playerPos) < 40) {
        p.target = this.police.canSee(p.pos, this.playerPos) ? this.playerPos.clone() : p.pos.clone();
        p.state = "chase";
        p.speed = 5.2;
        this.police.cops.push(p);
        this.bark("police", p.pos);
      }
    }
  }

  private updateVehicles(dt: number, pv: VehicleEntity | null): void {
    for (const v of this.vehicles) {
      // only the one being driven has its lights on: a parked or abandoned vehicle stands dark at night
      v.sync(dt, v === pv ? this.drive.brake || (this.drive.throttle < 0 && (v.physics?.forwardSpeed ?? 0) < -1) : false, v === pv ? this.sky.night : 0);
      for (const c of v.passengers) c.update(dt);
      this.tyreMarks(v, dt, v === pv && this.drive.brake);
      let w = this.wrecks.get(v);
      if (v.health < 380 && !w) {
        w = { ent: v, burn: 0, dead: false };
        this.wrecks.set(v, w);
      }
      if (!w) {
        // badly damaged but not yet burning: a trail of engine smoke
        if (v.smoking && Math.random() < dt * 6) {
          this.particles.smoke(v.position.clone().add(v.forward().multiplyScalar(v.spec.halfExtents[2] * 0.8)).setY(v.position.y + v.spec.halfExtents[1]), 0.5);
        }
        continue;
      }
      const hood = v.position.clone().add(v.forward().multiplyScalar(v.spec.halfExtents[2] * 0.8)).setY(v.position.y + v.spec.halfExtents[1]);
      if (!w.dead) {
        if (Math.random() < dt * (v.health < 150 ? 25 : 10)) this.particles.smoke(hood, v.health < 150 ? 0.9 : 0.3);
        if (v.health < 150 && Math.random() < dt * 30) this.particles.fire(hood);
        if (v.health <= 0) {
          w.burn += dt;
          if (w.burn > 4) this.explode(v, w);
        } else if (v.health < 150) v.health -= dt * 12; // burning engines get worse
      } else if (Math.random() < dt * 6) this.particles.smoke(hood, 1);
    }
    for (const u of this.police.units) u.ent.health = Math.min(u.ent.health, 1000);
  }

  /** Skid marks and tyre smoke while a car slides sideways or the handbrake is held at speed. */
  private tyreMarks(v: VehicleEntity, dt: number, handbrake: boolean): void {
    const phys = v.physics;
    if (!phys || v.spec.kind === "rickshaw") return;
    const kmh = phys.speedKmh;
    const slide = Math.abs(v.slip);
    let strength = 0;
    if (kmh > 14 && slide > 3.2) strength = Math.min(1, (slide - 2.4) / 5);
    if (handbrake && kmh > 14) strength = Math.max(strength, 0.85);
    if (v.drift > 0.3 && kmh > 14) strength = Math.max(strength, v.drift);
    const wheels = v.model.wheels;
    phys.wheels.forEach((def, i) => {
      if (def.front) return;
      const w = wheels[i];
      if (!w) return;
      w.getWorldPosition(WHEEL_POS);
      this.skids.mark(`${v.model.root.uuid}:${i}`, WHEEL_POS.x, WHEEL_POS.y - v.spec.wheelRadius, WHEEL_POS.z, strength, 0.14);
      if (strength > 0 && Math.random() < dt * 28 * strength) this.particles.smoke(WHEEL_POS.clone().setY(WHEEL_POS.y - v.spec.wheelRadius + 0.15), 0);
    });
  }

  private explode(v: VehicleEntity, w: Wreck): void {
    w.dead = true;
    v.health = -1;
    this.audio.explosion();
    this.particles.explosion(v.position.clone());
    this.rig.addShake(1.2);
    v.model.root.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && "color" in m && m.color) {
        const c = m.clone();
        c.color.multiplyScalar(0.12);
        if ("emissiveIntensity" in c) c.emissiveIntensity = 0;
        (o as THREE.Mesh).material = c;
      }
    });
    v.physics?.body.applyImpulse({ x: 0, y: v.physics.body.mass() * 6, z: 0 }, true);
    v.physics?.body.applyTorqueImpulse({ x: v.physics.body.mass() * 2, y: 0, z: v.physics.body.mass() * 1.5 }, true);
    for (const p of this.peds.peds) {
      const d = p.pos.distanceTo(v.position);
      if (d < 9) this.peds.knock(p, p.pos.clone().sub(v.position).setY(0).normalize().multiplyScalar(14 - d));
    }
    this.peds.fleeFrom(v.position, 50);
    if (this.player.vehicle === v) this.player.health = 0;
    else if (this.player.pos.distanceTo(v.position) < 7) {
      this.player.damage(70 - this.player.pos.distanceTo(v.position) * 8);
      this.hud.damageFlash(1);
    }
    if (this.copNear(v.position, 70)) this.wanted.add(1);
  }

  private repairAtGarage(v: VehicleEntity): void {
    const status = garageRepairStatus({
      vehicle: v.position,
      garage: SPOTS.garage,
      speedKmh: v.physics?.speedKmh ?? 0,
      health: v.health,
      money: this.player.money,
      destroyed: !!this.wrecks.get(v)?.dead,
    });
    if (status !== "ready") {
      if (status === "outside") return;
      if (status === "moving") this.hud.help("Stop inside the garage to repair your vehicle.", 3);
      else if (status === "destroyed") this.hud.help("This vehicle is beyond repair.", 3);
      else if (status === "healthy") this.hud.help("Your vehicle is already in good shape.", 3);
      else this.hud.help(`The mechanic needs <b>${formatMoney(GARAGE_REPAIR_COST)}</b> to fix it.`, 3);
      return;
    }
    this.player.money -= GARAGE_REPAIR_COST;
    v.health = 1000;
    this.wrecks.delete(v);
    this.audio.ui("select");
    this.hud.help(`Vehicle repaired. The mechanic took <b>${formatMoney(GARAGE_REPAIR_COST)}</b>.`, 4);
    this.log.push(`Vehicle repaired · -${formatMoney(GARAGE_REPAIR_COST)}`);
    this.persistProgress();
  }

  private prompts(pv: VehicleEntity | null): void {
    if (this.state !== "playing") return this.hud.prompt(null);
    if (pv) {
      if (this.nearRaceStart(pv.position)) {
        const stopped = (pv.physics?.speedKmh ?? 0) < 3;
        const record = this.bestRaceSeconds === null ? "" : ` · PB ${formatRaceTime(this.bestRaceSeconds)}`;
        return this.hud.prompt(stopped
          ? `<kbd>G</kbd> (gamepad <kbd>RS click</kbd>) Start Dhaka Street Race${record}`
          : `Stop at the <b>R</b> marker to start the race`);
      }
      const status = garageRepairStatus({
        vehicle: pv.position,
        garage: SPOTS.garage,
        speedKmh: pv.physics?.speedKmh ?? 0,
        health: pv.health,
        money: this.player.money,
        destroyed: !!this.wrecks.get(pv)?.dead,
      });
      if (status === "ready")
        return this.hud.prompt(`<kbd>G</kbd> (gamepad <kbd>RS click</kbd>) Repair vehicle · <b>${formatMoney(GARAGE_REPAIR_COST)}</b>`);
      if (status === "moving")
        return this.hud.prompt(`Stop in the garage to repair · <b>${formatMoney(GARAGE_REPAIR_COST)}</b>`);
      if (status === "insufficient-funds")
        return this.hud.prompt(`Mechanic needs <b>${formatMoney(GARAGE_REPAIR_COST)}</b>`);
      return this.hud.prompt(null);
    }
    const p = this.player.pos;
    if (this.nearRaceStart(p)) return this.hud.prompt("Get in a vehicle to start the street race");
    if (((this.mode === "free" && !this.race) || (this.mode === "story" && !this.mission)) &&
      Math.hypot(p.x - SPOTS.hideout.x, p.z - SPOTS.hideout.z) <= HIDEOUT_SAVE_RADIUS)
      return this.hud.prompt(`<kbd>G</kbd> (gamepad <kbd>RS click</kbd>) Save ${this.mode === "free" ? "Free Roam" : "story"} progress at the hideout`);
    for (const v of this.vehicles)
      if (!this.wrecks.get(v)?.dead && v.position.distanceTo(p) - v.spec.halfExtents[2] < 2.4)
        return this.hud.prompt(`<kbd>F</kbd> (gamepad <kbd>Y</kbd>) Drive ${v.spec.name.en} · <span class="bn">${v.spec.name.bn}</span>`);
    const car = this.traffic.nearest(p, 6);
    if (car && car.ent.position.distanceTo(p) - car.ent.spec.halfExtents[2] < 2.4)
      return this.hud.prompt(`<kbd>F</kbd> (gamepad <kbd>Y</kbd>) Steal ${car.ent.spec.name.en} · <span class="bn">${car.ent.spec.name.bn}</span>`);
    this.hud.prompt(null);
  }

  private die(kind: "wasted" | "busted"): void {
    if (this.state !== "playing") return;
    this.cancelStreetRace();
    this.state = "dead";
    this.deathKind = kind;
    this.deathTimer = 5.5;
    this.slowmo = 0.35;
    this.input.unlock();
    this.drive = { throttle: 0, steer: 0, brake: true, reset: false };
    if (this.mission) this.endMission({ fail: kind === "wasted" ? "You died." : "You got arrested." });
    if (kind === "wasted") {
      this.audio.sting("wasted");
      this.hud.showBig("wasted", "খতম!", "You're finished", "<p>Taken to BIRDEM Hospital, Shahbag</p>", 5.4);
      if (!this.player.vehicle) this.player.char.pose = "knocked";
    } else {
      this.audio.sting("busted");
      this.hud.showBig("busted", "ধরা খাইছস!", "Arrested", "<p>Taken to Shahbag Thana</p>", 5.4);
      if (!this.player.vehicle) this.player.char.pose = "hands-up";
    }
  }

  private respawn(): void {
    const kind = this.deathKind;
    const fee = kind === "wasted" ? 5000 : 3000;
    const paid = Math.min(this.player.money, fee);
    this.player.money -= paid;
    this.log.push(kind === "wasted" ? `Hospital bill: ${formatMoney(paid)}` : `Paid the thana: ${formatMoney(paid)}`);
    const at = this.curbside(kind === "wasted" ? SPOTS.hospital : SPOTS.thana);
    this.police.clear();
    this.wanted.clear();
    this.bust = 0;
    this.player.teleport(at.x, at.z, at.yaw);
    this.rig.yaw = at.yaw;
    this.player.health = 100;
    this.player.armor = 0;
    this.player.char.pose = "walk";
    this.slowmo = 1;
    this.state = "playing";
    this.rig.snap();
    this.input.lock();
    this.hud.hideBig();
    this.hud.help(kind === "wasted" ? `The doctors at BIRDEM patched you up. Bill: <b>${formatMoney(paid)}</b>.` : `The OC let you go after a "donation" of <b>${formatMoney(paid)}</b>.`, 6);
    this.refreshStartMarker();
    if (this.mode === "free") this.persistFreeRoam();
  }
}

function frame(): Promise<void> {
  return new Promise((r) => requestAnimationFrame(() => r()));
}
