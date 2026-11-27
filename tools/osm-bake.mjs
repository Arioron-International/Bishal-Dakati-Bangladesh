// Bake OpenStreetMap data for all of Dhaka into the game's streamed tile format.
// x = east, z = south (north is -z), metres from the origin at Karwan Bazar.
//
// Usage: node tools/osm-bake.mjs [in.osm.pbf] [outDir]
//   in:  data/raw/bangladesh-latest.osm.pbf (Geofabrik extract, see README)
//   out: public/world/dhaka/
//
// Output:
//   index.json        origin, bounds, tile size, roads, rails, canals, big water/parks, places, landmarks, tile list
//   t/<i>_<j>.json    buildings, small water/parks and mosques whose centroid falls in the tile
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { readPbf } from "./osm-pbf.mjs";

const IN = process.argv[2] ?? "data/raw/bangladesh-latest.osm.pbf";
const OUT = process.argv[3] ?? "public/world/dhaka";
// Dhaka North + South city corporations, Uttara down to the Buriganga
const BOX = { s: 23.68, w: 90.33, n: 23.885, e: 90.5 };
const LAT0 = 23.744;
const LON0 = 90.393;
const KX = Math.cos((LAT0 * Math.PI) / 180) * 111320;
const KZ = 110540;
const TILE = 400;

const ROAD_WIDTH = {
  motorway: 16, trunk: 16, primary: 14, secondary: 11, tertiary: 9,
  motorway_link: 8, trunk_link: 8, primary_link: 8, secondary_link: 7, tertiary_link: 7,
  unclassified: 7, residential: 6, living_street: 5, service: 4.5,
};
const PARK_LANDUSE = new Set(["grass", "recreation_ground", "cemetery", "forest", "meadow", "village_green", "orchard"]);

const r1 = (v) => Math.round(v * 10) / 10;
const projX = (lon) => r1((lon - LON0) * KX);
const projZ = (lat) => r1(-(lat - LAT0) * KZ);
const inBox = (lat, lon) => lat >= BOX.s && lat <= BOX.n && lon >= BOX.w && lon <= BOX.e;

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
function centroid(p) {
  let x = 0, z = 0;
  for (let i = 0; i < p.length; i += 2) { x += p[i]; z += p[i + 1]; }
  return [x / (p.length / 2), z / (p.length / 2)];
}
function extent(p) {
  let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity;
  for (let i = 0; i < p.length; i += 2) {
    a = Math.min(a, p[i]); b = Math.max(b, p[i]);
    c = Math.min(c, p[i + 1]); d = Math.max(d, p[i + 1]);
  }
  return Math.max(b - a, d - c);
}
function stripClose(p) {
  if (p.length >= 4 && p[0] === p[p.length - 2] && p[1] === p[p.length - 1]) p.splice(-2, 2);
  return p;
}
const tileKey = (x, z) => `${Math.floor(x / TILE)}_${Math.floor(z / TILE)}`;

// ---------------------------------------------------------------- pass 1: multipolygon relations
const t0 = Date.now();
const relWant = (t) => t && t.type === "multipolygon" && (t.building || t.natural === "water" || t.water || t.leisure === "park" || PARK_LANDUSE.has(t.landuse));
const rels = [];
const relWays = new Set();
readPbf(IN, {
  relation(id, members, tags) {
    if (!relWant(tags)) return;
    const outer = members.filter((m) => m.type === "way" && m.role !== "inner").map((m) => m.ref);
    if (!outer.length) return;
    rels.push({ id, tags, outer });
    for (const w of outer) relWays.add(w);
  },
});
console.log(`pass 1: ${rels.length} multipolygons (${((Date.now() - t0) / 1000).toFixed(1)}s)`);

// ---------------------------------------------------------------- pass 2: nodes + ways
// node ids arrive sorted, so a growable typed array + binary search keeps millions of nodes cheap
let cap = 1 << 22, nn = 0;
let nodeId = new Float64Array(cap), nodeX = new Float32Array(cap), nodeZ = new Float32Array(cap);
let sorted = true;
const pois = [];
const wayGeom = new Map(); // relation member way id -> node ids
const ways = [];
readPbf(IN, {
  node(id, lat, lon, tags) {
    if (!inBox(lat, lon)) return;
    if (nn === cap) {
      cap *= 2;
      const a = new Float64Array(cap); a.set(nodeId); nodeId = a;
      const b = new Float32Array(cap); b.set(nodeX); nodeX = b;
      const c = new Float32Array(cap); c.set(nodeZ); nodeZ = c;
    }
    if (nn && id < nodeId[nn - 1]) sorted = false;
    nodeId[nn] = id; nodeX[nn] = projX(lon); nodeZ[nn] = projZ(lat);
    nn++;
    if (tags && (tags.name || tags.amenity === "place_of_worship")) pois.push({ x: projX(lon), z: projZ(lat), tags });
  },
  way(id, refs, tags) {
    if (relWays.has(id)) wayGeom.set(id, refs);
    if (!tags) return;
    if ((tags.highway && ROAD_WIDTH[tags.highway]) || tags.building || tags.natural === "water" || tags.waterway ||
      tags.leisure === "park" || PARK_LANDUSE.has(tags.landuse) ||
      tags.railway === "rail" || tags.railway === "subway" || tags.railway === "light_rail")
      ways.push({ id, refs, tags });
  },
});
if (!sorted) throw new Error("PBF nodes are not sorted by id; re-sort the extract first");
console.log(`pass 2: ${nn} nodes in Dhaka, ${ways.length} candidate ways (${((Date.now() - t0) / 1000).toFixed(1)}s)`);

function find(id) {
  let lo = 0, hi = nn - 1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    const v = nodeId[m];
    if (v === id) return m;
    if (v < id) lo = m + 1;
    else hi = m - 1;
  }
  return -1;
}
/** Projected path; ways that leave the box keep their longest inside run. */
function path(refs) {
  let best = [], cur = [];
  for (const id of refs) {
    const i = find(id);
    if (i < 0) {
      if (cur.length > best.length) best = cur;
      cur = [];
      continue;
    }
    cur.push(r1(nodeX[i]), r1(nodeZ[i]));
  }
  return cur.length > best.length ? cur : best;
}

// ---------------------------------------------------------------- classify
const roads = [], canals = [], rails = [];
const bigWater = [], bigParks = [];
const tiles = new Map();
const tileOf = (x, z) => {
  const k = tileKey(x, z);
  let t = tiles.get(k);
  if (!t) tiles.set(k, (t = { buildings: [], water: [], parks: [], mosques: [] }));
  return t;
};
let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
let tagged = 0;

function addBuilding(id, t, p) {
  stripClose(p);
  if (p.length < 6) return;
  const a = area(p);
  if (a < 12) return;
  let h = Number.parseFloat(t.height);
  const levels = Number.parseFloat(t["building:levels"]);
  if (h > 0) tagged++;
  else if (levels > 0) {
    h = levels * 3.2;
    tagged++;
  } else {
    const r = hash(id);
    // Dhaka: mostly 4-10 storeys; tiny sheds low, large footprints taller
    const base = a < 40 ? 1 + r * 2 : a < 300 ? 4 + r * 6 : 6 + r * 10;
    h = Math.round(base) * 3.2;
  }
  const b = { h: r1(Math.min(h, 160)), p };
  const name = t["name:en"] ?? t.name;
  if (name) b.n = name;
  if (t.building === "mosque" || t.amenity === "place_of_worship") b.k = "m";
  const [cx, cz] = centroid(p);
  tileOf(cx, cz).buildings.push(b);
}
function addArea(pick, big, p, name) {
  stripClose(p);
  if (p.length < 6) return;
  const item = { p, n: name ?? "" };
  if (extent(p) > TILE) big.push(item);
  else {
    const [cx, cz] = centroid(p);
    pick(tileOf(cx, cz)).push(item);
  }
}

for (const w of ways) {
  const t = w.tags;
  const p = path(w.refs);
  if (p.length < 4) continue;
  if (t.highway && ROAD_WIDTH[t.highway]) {
    const lanes = Number(t.lanes);
    let width = ROAD_WIDTH[t.highway];
    if (lanes > 0) width = Math.max(width * 0.6, lanes * 3.3);
    const r = { t: t.highway, w: r1(width), n: t["name:en"] ?? t.name ?? "", bn: t["name:bn"] ?? "", o: t.oneway === "yes" ? 1 : 0, p };
    if (t.bridge === "yes" || Number(t.layer) > 0) r.b = 1;
    roads.push(r);
    for (let i = 0; i < p.length; i += 2) {
      minX = Math.min(minX, p[i]); maxX = Math.max(maxX, p[i]);
      minZ = Math.min(minZ, p[i + 1]); maxZ = Math.max(maxZ, p[i + 1]);
    }
  } else if (t.railway) rails.push({ t: t.railway, p, b: t.bridge === "yes" || Number(t.layer) > 0 ? 1 : 0, n: t.name ?? "" });
  else if (t.building) addBuilding(w.id, t, p);
  else if (t.natural === "water") addArea((x) => x.water, bigWater, p, t.name);
  else if (t.waterway) canals.push({ p, w: t.waterway === "river" ? 30 : t.waterway === "canal" ? 10 : 4 });
  else addArea((x) => x.parks, bigParks, p, t.name);
}

// multipolygons: stitch outer member ways into rings
let relDone = 0;
for (const r of rels) {
  const segs = r.outer.map((id) => wayGeom.get(id)).filter(Boolean).map((a) => a.slice());
  while (segs.length) {
    let ring = segs.shift();
    for (let grew = true; grew && ring[0] !== ring[ring.length - 1];) {
      grew = false;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i], end = ring[ring.length - 1];
        if (s[0] === end) ring = ring.concat(s.slice(1));
        else if (s[s.length - 1] === end) ring = ring.concat(s.slice(0, -1).reverse());
        else continue;
        segs.splice(i, 1);
        grew = true;
        break;
      }
    }
    const p = path(ring);
    if (p.length < 6) continue;
    const t = r.tags;
    if (t.building) addBuilding(r.id, t, p);
    else if (t.natural === "water" || t.water) addArea((x) => x.water, bigWater, p, t.name);
    else addArea((x) => x.parks, bigParks, p, t.name);
    relDone++;
  }
}

// ---------------------------------------------------------------- points: mosques, places, landmarks
const places = [], landmarks = [];
for (const { x, z, tags: t } of pois) {
  if (t.amenity === "place_of_worship" && t.religion === "muslim") tileOf(x, z).mosques.push([x, z]);
  if (t.place && ["suburb", "neighbourhood", "quarter", "town", "village"].includes(t.place) && t.name)
    places.push({ x, z, n: t["name:en"] ?? t.name, bn: t["name:bn"] ?? "", k: t.place });
  if ((t.tourism && ["attraction", "museum", "viewpoint"].includes(t.tourism)) || t.historic || t.memorial)
    landmarks.push({ x, z, n: t["name:en"] ?? t.name ?? "", bn: t["name:bn"] ?? "", k: t.historic ?? t.tourism ?? "memorial" });
}

// ---------------------------------------------------------------- write
rmSync(OUT, { recursive: true, force: true });
mkdirSync(`${OUT}/t`, { recursive: true });
const tileList = {};
let nb = 0, bytes = 0;
for (const [k, t] of tiles) {
  const s = JSON.stringify(t);
  writeFileSync(`${OUT}/t/${k}.json`, s);
  tileList[k] = t.buildings.length;
  nb += t.buildings.length;
  bytes += s.length;
}
const index = {
  origin: { lat: LAT0, lon: LON0 },
  bounds: { minX, maxX, minZ, maxZ },
  tile: TILE,
  attribution: "© OpenStreetMap contributors (ODbL)",
  roads, rails, canals, water: bigWater, parks: bigParks, places, landmarks,
  tiles: tileList,
};
const is = JSON.stringify(index);
writeFileSync(`${OUT}/index.json`, is);
console.log(`roads ${roads.length}, rails ${rails.length}, canals ${canals.length}, big water ${bigWater.length}, big parks ${bigParks.length}`);
console.log(`buildings ${nb} in ${tiles.size} tiles (${tagged} with real heights), multipolygon rings ${relDone}`);
console.log(`places ${places.length}, landmarks ${landmarks.length}`);
console.log(`index ${(is.length / 1e6).toFixed(1)} MB, tiles ${(bytes / 1e6).toFixed(1)} MB total`);
console.log(`bounds x ${minX}..${maxX}, z ${minZ}..${maxZ}; ${((Date.now() - t0) / 1000).toFixed(1)}s`);
