// Bake raw OSM (Overpass JSON) into a compact game map in local metres.
// x = east, z = south (north is -z). Usage: node tools/osm-bake.mjs [in] [out]
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

const IN = process.argv[2] ?? "data/raw/dhaka.json";
const OUT = process.argv[3] ?? "public/world/dhaka.json";
const LAT0 = 23.744;
const LON0 = 90.393;
const KX = Math.cos((LAT0 * Math.PI) / 180) * 111320;
const KZ = 110540;

const ROAD_WIDTH = {
  motorway: 16, trunk: 16, primary: 14, secondary: 11, tertiary: 9,
  motorway_link: 8, trunk_link: 8, primary_link: 8, secondary_link: 7, tertiary_link: 7,
  unclassified: 7, residential: 6, living_street: 5, service: 4.5,
};

const raw = JSON.parse(readFileSync(IN, "utf8"));
const nodes = new Map();
const ways = [];
const points = [];
for (const e of raw.elements) {
  if (e.type === "node") {
    nodes.set(e.id, [e.lon, e.lat]);
    if (e.tags) points.push(e);
  } else if (e.type === "way") ways.push(e);
}

const r1 = (v) => Math.round(v * 10) / 10;
const proj = ([lon, lat]) => [r1((lon - LON0) * KX), r1(-(lat - LAT0) * KZ)];
function path(w) {
  const out = [];
  for (const id of w.nodes ?? []) {
    const n = nodes.get(id);
    if (n) out.push(...proj(n));
  }
  return out;
}
function hash(id) {
  let x = id % 2147483647 | 0;
  x ^= x << 13; x ^= x >>> 17; x ^= x << 5;
  return (x >>> 0) / 4294967295;
}
function area(p) {
  let a = 0;
  for (let i = 0; i < p.length; i += 2) {
    const j = (i + 2) % p.length;
    a += p[i] * p[j + 1] - p[j] * p[i + 1];
  }
  return Math.abs(a / 2);
}
function stripClose(p) {
  if (p[0] === p[p.length - 2] && p[1] === p[p.length - 1]) p.splice(-2, 2);
  return p;
}

const roads = [], buildings = [], water = [], canals = [], parks = [];
let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;

for (const w of ways) {
  const t = w.tags ?? {};
  const p = path(w);
  if (p.length < 4) continue;
  if (t.highway && ROAD_WIDTH[t.highway]) {
    const lanes = Number(t.lanes);
    let width = ROAD_WIDTH[t.highway];
    if (lanes > 0) width = Math.max(width * 0.6, lanes * 3.3);
    roads.push({
      t: t.highway,
      w: r1(width),
      n: t["name:en"] ?? t.name ?? "",
      bn: t["name:bn"] ?? "",
      o: t.oneway === "yes" ? 1 : 0,
      p,
    });
    for (let i = 0; i < p.length; i += 2) {
      minX = Math.min(minX, p[i]); maxX = Math.max(maxX, p[i]);
      minZ = Math.min(minZ, p[i + 1]); maxZ = Math.max(maxZ, p[i + 1]);
    }
  } else if (t.building) {
    stripClose(p);
    if (p.length < 6) continue;
    const a = area(p);
    if (a < 12) continue;
    let h = Number.parseFloat(t.height);
    const levels = Number.parseFloat(t["building:levels"]);
    if (!(h > 0)) {
      if (levels > 0) h = levels * 3.2;
      else {
        const r = hash(w.id);
        // Dhaka: mostly 4-10 storeys; tiny sheds low, large footprints taller
        const base = a < 40 ? 1 + r * 2 : a < 300 ? 4 + r * 6 : 6 + r * 10;
        h = Math.round(base) * 3.2;
      }
    }
    const b = { h: r1(Math.min(h, 160)), p };
    if (t.name) b.n = t["name:en"] ?? t.name;
    if (t.building === "mosque" || t.amenity === "place_of_worship") b.k = "m";
    buildings.push(b);
  } else if (t.natural === "water") {
    stripClose(p);
    if (p.length >= 6) water.push({ p, n: t.name ?? "" });
  } else if (t.waterway) {
    canals.push({ p, w: t.waterway === "river" ? 30 : t.waterway === "canal" ? 10 : 4 });
  } else if (t.leisure === "park" || t.landuse) {
    stripClose(p);
    if (p.length >= 6) parks.push({ p, n: t.name ?? "" });
  }
}

const mosques = points
  .filter((n) => n.tags.amenity === "place_of_worship")
  .map((n) => proj([n.lon, n.lat]));

const out = {
  origin: { lat: LAT0, lon: LON0 },
  bounds: { minX, maxX, minZ, maxZ },
  attribution: "© OpenStreetMap contributors (ODbL)",
  roads, buildings, water, canals, parks, mosques,
};
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(out));
console.log(
  `roads ${roads.length}, buildings ${buildings.length}, water ${water.length}, canals ${canals.length}, parks ${parks.length}, mosques ${mosques.length}`,
);
console.log(`bounds x ${minX}..${maxX}, z ${minZ}..${maxZ}`);
