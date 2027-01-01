// Build the detailed GLB models from the Blender scripts in tools/blender/.
// Usage: npm run models [-- cng rickshaw]   (default: every model)
// Blender is found via $BLENDER, then `blender` on PATH, then the Flathub app.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

// Every tools/blender/<name>.py except the helpers is a model. Vehicle kinds go to public/models/<kind>.glb,
// props to public/models/props/<name>.glb, and everything else is a landmark in public/models/landmarks/<name>.glb.
const root = resolve(import.meta.dirname, "..");
const VEHICLES = new Set(["sedan", "cng", "rickshaw", "bus", "microbus", "truck", "police", "easy_bike"]);
// a vehicle that shares its name with a street prop is built by vehicle_<kind>.py
const RIDE = "vehicle_";
const PROPS = new Set(["motorbike", "tea_stall", "dumpster", "bench", "bicycle", "rickshaw_van", "bus_shelter", "hand_pump", "transformer"]);
const HELPERS = new Set(["lib", "preview", "heritage_lib"]);
const MODELS = readdirSync(resolve(root, "tools/blender"))
  .filter((f) => f.endsWith(".py"))
  .map((f) => f.slice(0, -3))
  .filter((n) => !HELPERS.has(n))
  .sort();
const OUT = Object.fromEntries(MODELS.map((n) => [n, n.startsWith(RIDE) ? `${n.slice(RIDE.length)}.glb` : VEHICLES.has(n) ? `${n}.glb` : PROPS.has(n) ? `props/${n}.glb` : `landmarks/${n}.glb`]));
const want = process.argv.slice(2).length ? process.argv.slice(2) : MODELS;

function blender() {
  if (process.env.BLENDER) return [process.env.BLENDER];
  if (spawnSync("blender", ["--version"], { stdio: "ignore" }).status === 0) return ["blender"];
  if (spawnSync("flatpak", ["info", "org.blender.Blender"], { stdio: "ignore" }).status === 0) return ["flatpak", "run", "org.blender.Blender"];
  throw new Error("Blender not found: install it or set BLENDER=/path/to/blender");
}

const [cmd, ...pre] = blender();
mkdirSync(resolve(root, "public/models/landmarks"), { recursive: true });
mkdirSync(resolve(root, "public/models/props"), { recursive: true });
for (const name of want) {
  if (!MODELS.includes(name)) throw new Error(`unknown model ${name} (have: ${MODELS.join(", ")})`);
  const out = execFileSync(cmd, [...pre, "-b", "--factory-startup", "--python", resolve(root, `tools/blender/${name}.py`), "--", resolve(root, `public/models/${OUT[name]}`)], { encoding: "utf8" });
  const line = out.split("\n").find((l) => l.startsWith("EXPORTED"));
  if (!line) throw new Error(`${name}: export failed\n${out.slice(-2000)}`);
  console.log(line.replace(root + "/", ""));
}
// the city and the infill read each landmark's ground footprint from the GLBs
execFileSync(process.execPath, [resolve(root, "tools/landmark-sites.mjs")], { stdio: "inherit" });
