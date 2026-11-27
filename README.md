# Bishal Dakati: Bangladesh

A browser-based, open-world crime game set in Dhaka (18+). Play as **Mushfiq** and **Meherin** in a city built from real OpenStreetMap data of central Dhaka: Karwan Bazar, Shahbag, Dhanmondi, Hatirjheel, New Market and more. The streets are full of rickshaws, CNG autos, painted buses and trucks, broken roads, traffic lights nobody obeys and non-stop honking.

Stack: TypeScript, Vite, Three.js, Rapier (WASM physics). There are no external asset files: models, textures, posters, music and sound are all generated in code.

## Features
- **Real map**: 1,357 roads, 13,605 buildings, lakes, canals, parks and mosques from OSM, baked into `public/world/dhaka.json`. Real street and area names appear in English and Bangla.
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
npm run bake     # rebuild public/world/dhaka.json from data/raw/dhaka.json (OSM Overpass export)
npm run models   # rebuild the detailed GLB vehicles in public/models/ with Blender (needs Blender 4+)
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
- `tools/osm-bake.mjs`: converts the OSM export into the game's map format
- `tools/blender/`: Blender Python scripts that model the detailed vehicles (CNG, rickshaw); `preview.py` renders a turnaround for review. `src/world/models.ts` loads them and falls back to the procedural models if a GLB is missing

## Content notes
This is fiction. All posters, billboards, brands, parties, politicians and characters in the game are invented. Real place names are used for geography only. Map data © OpenStreetMap contributors (ODbL).
