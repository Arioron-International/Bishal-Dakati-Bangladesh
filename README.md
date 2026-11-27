# Bishal Dakati: Bangladesh

A browser-based, open-world crime game set in Dhaka (18+). Play as **Mushfiq** and **Meherin** in a city built from real OpenStreetMap data of central Dhaka: Karwan Bazar, Shahbag, Dhanmondi, Hatirjheel, New Market and more. The streets are full of rickshaws, CNG autos, painted buses and trucks, broken roads, traffic lights nobody obeys and non-stop honking.

Stack: TypeScript, Vite, Three.js, Rapier (WASM physics). There are no external asset files: models, textures, posters, music and sound are all generated in code.

## Features
- **All of Dhaka, 1:1**: every OSM road (30,452), building footprint (558,463), river, canal, jheel, park, railway and named place from Uttara down to the Buriganga, at real scale. The city streams in 400 m tiles around the player from `public/world/dhaka/`. Real street and area names appear in English and Bangla.
- **Vehicles**:
  - fleet: rickshaw, CNG, local bus, microbus, painted truck, police pickup and sedan
  - each one has raycast-vehicle physics and its own procedural model (rickshaw art, bus liveries, "Horn Please" truck backs)
  - vehicles take damage, smoke, catch fire and explode
- **Living city**:
  - traffic drives on the left, ignores signals about 40% of the time and honks constantly
  - pedestrians jaywalk
  - traffic police wave at junctions and bus helpers hang off the door
  - potholes bump your suspension
  - day/night cycle, monsoon rain, streetlights and wet roads
- **Police and wanted level**:
  - up to 5 stars
  - police pickups chase you along the road graph (A*); line of sight decides when you're spotted
  - officers get out and chase you on foot, open fire from 3 stars, and can arrest you
- **Story**: three missions starring Mushfiq and Meherin, with Bangla dialogue and English subtitles:
  1. Running Late
  2. Protection Money
  3. The Big Heist

  There is also a free-roam mode.
- **UI**:
  - main menu over a live flyover of the city
  - loading screen with a painted skyline
  - HUD: minimap with GPS route, money, wanted stars, area and vehicle names, speedometer
  - pause menu with a full city map and click-to-set waypoints
  - settings, controls and credits screens
  - result screens when you die, get arrested or pass a mission
- **Language**: Bangla street barks, including profanity, with an optional profanity filter and subtitle modes (বাংলা / English / both).

## Run
```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # typecheck + production build into dist/
npm test         # vitest
npm run bake     # rebuild public/world/dhaka/ from data/raw/bangladesh-latest.osm.pbf (see below)
npm run models   # rebuild the detailed GLB vehicles in public/models/ with Blender (needs Blender 4+)
```

## Rebuilding the map
Download the Geofabrik Bangladesh extract (about 360 MB) to `data/raw/` (gitignored), then bake:

```bash
curl -L -o data/raw/bangladesh-latest.osm.pbf https://download.geofabrik.de/asia/bangladesh-latest.osm.pbf
```

```bash
npm run bake
```

## Controls
| | |
|---|---|
| Move / drive | W A S D |
| Sprint / handbrake | Shift / Space |
| Enter, exit or steal a vehicle | F |
| Punch | Left mouse |
| Horn / siren | H / E |
| Look behind | C |
| Flip vehicle | R |
| Switch character | Tab (outside missions) |
| Map / pause | M / Esc |

Gamepads with an Xbox layout are supported.

## Layout
- `src/core`: loop, input, audio (WebAudio synthesis), post-processing, settings and saves
- `src/world`: city builder, road graph, sky, textures, real places
- `src/physics`: Rapier world and the vehicle controller
- `src/entities`: characters, vehicles, the player
- `src/ai`: traffic, pedestrians, police
- `src/game`: game orchestrator, camera, missions, wanted level, effects
- `src/ui`: HUD, map, menus, age gate
- `tools/osm-pbf.mjs`: dependency-free OSM PBF reader
- `tools/osm-bake.mjs`: bakes the PBF into `public/world/dhaka/index.json` (roads, water, places, landmarks) and `t/<i>_<j>.json` building tiles. Bridges, flyovers, the Elevated Expressway and the Metro Line 6 viaduct get a height per point (`e`) from their OSM `bridge`/`layer` tags, ramping down to where they touch the street network; the game builds them as concrete decks on piers that you can drive on
- `src/world/city.ts` + `tiles.ts`: streams tiles around the player; `src/ui/map.ts` draws the city map in lazily rendered cells
- `tools/blender/`: Blender Python scripts that model the detailed vehicles (CNG, rickshaw) and landmarks (`sangsad.py` Jatiya Sangsad Bhaban, `ahsan.py` Ahsan Manzil, `mukarram.py` Baitul Mukarram National Mosque, `lalbagh.py` the Lalbagh Fort group; placed on its real OSM footprint by a one-file definition in `src/world/landmark-defs/<id>.ts`); `npm run models -- <name>` builds any `tools/blender/<name>.py`, vehicles to `public/models/<kind>.glb` and everything else to `public/models/landmarks/<name>.glb`; `node tools/shot.mjs --at X,Z --look X,Z --out f.png` screenshots the running dev server headlessly; `preview.py` renders a turnaround for review. `src/world/models.ts` loads them and falls back to the procedural models if a GLB is missing

## Content notes
This is fiction. All posters, billboards, brands, parties, politicians and characters in the game are invented. Real place names are used for geography only. Map data © OpenStreetMap contributors (ODbL).
