// Headless in-game screenshot for checking models and landmarks where they stand in Dhaka.
//
//   node tools/shot.mjs --app http://127.0.0.1:5173/ --at -530,2872 --look -549,2784 --out shot.png
//
// Launches Playwright's Chromium with SwiftShader (WebGL without a GPU) on its own debugging port and a
// throwaway profile, so several runs can go at once. Options:
//   --app URL         running dev server (npm run dev -- --port N)
//   --at X,Z          where to stand (game metres; see src/world/places.ts toXZ)
//   --look X,Z        what to face
//   --pitch P         camera pitch, negative looks down from above (default -0.1)
//   --hours H         time of day (default 11)
//   --drop Y          lift the player to height Y first (to stand on decks and roofs)
//   --waypoint X,Z    set the GPS destination first (shows the beacon, route chevrons and distance marker)
//   --vehicle KIND    put the player in a vehicle of this kind (e.g. sedan) so the route is a driving route
//   --map ZOOM        open the pause map at this zoom (1.4 = default street view, 0.1 = whole city)
//   --mapat X,Z       centre the pause map here instead of on the player
//   --mapwait MS      how long to let map tiles load before the shot (default 7000)
//   --pre EXPR        evaluate EXPR in the page just before the shot (e.g. to hide a layer)
//   --eval EXPR       evaluate EXPR in the page after the shot and print the result
//   --dpr N           device pixel ratio (default 1)
//   --port N          Chrome debugging port (default 9400)
//   --out FILE        PNG to write
//   --chrome PATH     Chromium binary (default: newest Playwright chromium in ~/.cache/ms-playwright)
// Prints console errors and warnings from the page; exits 1 if the game never boots.
import { spawn } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";

const args = {};
for (let i = 2; i < process.argv.length; i++) {
  if (process.argv[i].startsWith("--")) args[process.argv[i].slice(2)] = process.argv[++i];
}
const pair = (s) => s.split(",").map(Number);
const app = args.app ?? "http://127.0.0.1:5173/";
const [ax, az] = pair(args.at ?? "0,0");
const [lx, lz] = pair(args.look ?? `${ax},${az - 50}`);
const pitch = Number(args.pitch ?? -0.1);
const hours = Number(args.hours ?? 11);
const drop = args.drop === undefined ? null : Number(args.drop);
const port = Number(args.port ?? 9400);
const out = args.out ?? "shot.png";

function findChrome() {
  if (args.chrome) return args.chrome;
  const base = join(homedir(), ".cache/ms-playwright");
  const dirs = readdirSync(base).filter((d) => d.startsWith("chromium-")).sort().reverse();
  if (!dirs.length) throw new Error("no Playwright chromium in ~/.cache/ms-playwright (npx playwright install chromium)");
  return join(base, dirs[0], "chrome-linux64/chrome");
}

const profile = mkdtempSync(join(tmpdir(), "bd-shot-"));
const chrome = spawn(findChrome(), [
  "--headless=new", "--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
  `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--no-first-run", "about:blank",
], { stdio: "ignore" });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const cleanup = () => {
  chrome.kill("SIGKILL");
  rmSync(profile, { recursive: true, force: true });
};

let list = null;
for (let i = 0; i < 50 && !list; i++) {
  await wait(200);
  try {
    list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  } catch {
    // not up yet
  }
}
const page = list?.find((t) => t.type === "page");
if (!page) {
  cleanup();
  console.error("Chromium did not start");
  process.exit(1);
}
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));
let id = 0;
const pending = new Map();
const logs = [];
ws.addEventListener("message", (e) => {
  const m = JSON.parse(e.data);
  if (m.method === "Runtime.consoleAPICalled" && (m.params.type === "error" || m.params.type === "warning"))
    logs.push(`${m.params.type}: ${m.params.args.map((a) => a.value ?? a.description).join(" ")}`);
  if (m.method === "Runtime.exceptionThrown") logs.push(`exception: ${m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text}`);
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m);
    pending.delete(m.id);
  }
});
const send = (method, params = {}) =>
  new Promise((r) => {
    const i = ++id;
    pending.set(i, r);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
const ev = async (expr) => {
  const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true });
  return r.result?.result?.value ?? r.result?.exceptionDetails?.exception?.description;
};

let code = 0;
try {
  await send("Emulation.setDeviceMetricsOverride", { width: 1600, height: 900, deviceScaleFactor: Number(args.dpr ?? 1), mobile: false });
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Page.navigate", { url: app });
  await wait(1500);
  await ev(`localStorage.setItem("bd-age-ok","1"); location.reload()`);
  let booted = false;
  for (let i = 0; i < 180 && !booted; i++) {
    await wait(1000);
    booted = await ev(`!!document.querySelector("#menu.on")`);
  }
  if (!booted) throw new Error(`game did not reach the menu\n${logs.join("\n")}`);
  await ev(`__game.beginFree(); document.querySelector("#titlecard")?.classList.remove("on"); 1`);
  await wait(3000);
  await ev(`(()=>{const g=__game; g.sky.hours=${hours}; g.player.teleport(${ax},${az},0); return 1})()`);
  for (let k = 0; k < 14; k++) {
    await ev(`(()=>{const g=__game; for(let i=0;i<40;i++) g.city.stream(g.playerPos.x,g.playerPos.z); return 1})()`);
    await wait(500);
  }
  if (args.vehicle)
    await ev(`(()=>{const g=__game; const v=g.spawnVehicle(${JSON.stringify(args.vehicle)},${ax},${az},0); g.player.enterVehicle(v); return 1})()`);
  if (args.waypoint) {
    const [wx, wz] = pair(args.waypoint);
    await ev(`(()=>{const g=__game; g.waypoint={x:${wx},z:${wz}}; g.routeTimer=0; return 1})()`);
  }
  if (drop !== null)
    await ev(`(()=>{const g=__game,p=g.player; p.body.setTranslation({x:${ax},y:${drop},z:${az}},true); p.body.setNextKinematicTranslation({x:${ax},y:${drop},z:${az}}); p.pos.y=${drop}-0.9; return 1})()`);
  const yaw = Math.atan2(-(lx - ax), -(lz - az));
  await ev(`(()=>{const g=__game; for(let i=0;i<30;i++) g.step(1/60); g.rig.yaw=${yaw}; g.rig.pitch=${pitch}; g.rig.snap(); return 1})()`);
  if (args.map) {
    const at = args.mapat ? pair(args.mapat) : null;
    await ev(`(()=>{const g=__game; g.openPause("map"); g.pause.view.zoom=${Number(args.map)}; ${at ? `g.pause.view.cx=${at[0]}; g.pause.view.cz=${at[1]};` : ""} return 1})()`);
    await wait(Number(args.mapwait ?? 7000));
  } else await wait(4000);
  if (args.pre) {
    await ev(args.pre);
    await wait(800);
  }
  const shot = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(out, Buffer.from(shot.result.data, "base64"));
  const info = await ev(`JSON.stringify({tiles: __game.city.builtTiles, landmarks: __game.city.group.children.filter(o=>o.name.startsWith("landmark:")).map(o=>o.name)})`);
  console.log(`wrote ${out}${args.eval ? "" : ` ${info}`}`);
  if (args.eval) console.log(await ev(args.eval));
  if (logs.length) console.log(logs.slice(0, 20).join("\n"));
} catch (err) {
  console.error(String(err));
  code = 1;
} finally {
  ws.close();
  cleanup();
}
process.exit(code);
