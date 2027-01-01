# Bishal Dakati: Bangladesh

> An open-world crime game set in Dhaka — 18+

<table>
<tr>
<td><img src="docs/screenshots/city_day.jpg" alt="Bir Uttam CR Datta Road, Hatirpool, by day" width="420"/></td>
<td><img src="docs/screenshots/city_night.jpg" alt="The same street at night" width="420"/></td>
</tr>
<tr>
<td align="center"><em>Hatirpool by day</em></td>
<td align="center"><em>The same street at night</em></td>
</tr>
</table>

Play as **Mushfiq** and **Meherin** in a 1:1 Dhaka built from real map data, from Uttara down to the Buriganga. The streets are full of rickshaws, CNG autos, painted buses and trucks, broken roads, traffic lights nobody obeys and non-stop honking.

**Stack:** TypeScript · Vite · Three.js · Rapier (WASM physics)  
Every vehicle and landmark model is built by a Blender Python script in `tools/blender/`; every texture, sign, poster, track and sound effect is generated in code.

---

## Screenshots

### The city

<table>
<tr>
<td><img src="docs/screenshots/city_metro.jpg" alt="Metro Line 6 viaduct over Paribagh" width="280"/></td>
<td><img src="docs/screenshots/city_old_dhaka.jpg" alt="A rickshaw in a Nawabpur lane" width="280"/></td>
<td><img src="docs/screenshots/city_skyline.jpg" alt="Lit windows across the city at night" width="280"/></td>
</tr>
<tr>
<td align="center"><em>Metro Line 6 over Paribagh</em></td>
<td align="center"><em>A Nawabpur lane, Old Dhaka</em></td>
<td align="center"><em>The city at night</em></td>
</tr>
</table>

### Vehicles

<table>
<tr>
<td><img src="docs/screenshots/vehicle_bus.jpg" alt="Local bus" width="168"/></td>
<td><img src="docs/screenshots/vehicle_rickshaw.jpg" alt="Rickshaw" width="168"/></td>
<td><img src="docs/screenshots/vehicle_cng.jpg" alt="CNG auto" width="168"/></td>
<td><img src="docs/screenshots/vehicle_truck.jpg" alt="Painted truck" width="168"/></td>
<td><img src="docs/screenshots/vehicle_police.jpg" alt="Police pickup" width="168"/></td>
</tr>
<tr>
<td align="center"><em>Local bus</em></td>
<td align="center"><em>Rickshaw</em></td>
<td align="center"><em>CNG auto</em></td>
<td align="center"><em>Painted truck</em></td>
<td align="center"><em>Police pickup</em></td>
</tr>
</table>

### Landmarks

<table>
<tr>
<td><img src="docs/screenshots/landmark_shaheed_minar.jpg" alt="Central Shaheed Minar" width="280"/></td>
<td><img src="docs/screenshots/landmark_sangsad.jpg" alt="Jatiya Sangsad Bhaban" width="280"/></td>
<td><img src="docs/screenshots/landmark_lalbagh.jpg" alt="Lalbagh Fort" width="280"/></td>
</tr>
<tr>
<td align="center"><em>Central Shaheed Minar</em></td>
<td align="center"><em>Jatiya Sangsad Bhaban</em></td>
<td align="center"><em>Lalbagh Fort</em></td>
</tr>
<tr>
<td><img src="docs/screenshots/landmark_kamalapur.jpg" alt="Kamalapur Railway Station" width="280"/></td>
<td><img src="docs/screenshots/landmark_sadarghat.jpg" alt="Sadarghat River Terminal" width="280"/></td>
<td><img src="docs/screenshots/landmark_ahsan_manzil.jpg" alt="Ahsan Manzil" width="280"/></td>
</tr>
<tr>
<td align="center"><em>Kamalapur Railway Station</em></td>
<td align="center"><em>Sadarghat River Terminal</em></td>
<td align="center"><em>Ahsan Manzil</em></td>
</tr>
<tr>
<td><img src="docs/screenshots/landmark_baitul_mukarram.jpg" alt="Baitul Mukarram over the Paltan rooftops" width="280"/></td>
<td><img src="docs/screenshots/landmark_motijheel.jpg" alt="Motijheel towers from Shapla Square" width="280"/></td>
<td><img src="docs/screenshots/landmark_hatirjheel.jpg" alt="Hatirjheel" width="280"/></td>
</tr>
<tr>
<td align="center"><em>Baitul Mukarram</em></td>
<td align="center"><em>Motijheel</em></td>
<td align="center"><em>Hatirjheel</em></td>
</tr>
</table>

All screenshots are taken in the game with `tools/shot.mjs`. More renders, including before/after comparisons for the map work, are in [`docs/map-redesign/night-1/`](docs/map-redesign/night-1/).

---

## Features

- **All of Dhaka, 1:1:** every OpenStreetMap road (30,452), river, canal, jheel, park and railway, and 645,834 building footprints (OpenStreetMap, filled out with Overture Maps), from Uttara down to the Buriganga at real scale. Building heights come from Google Open Buildings 2.5D, with impossible readings repaired on load. The city streams in 400 m tiles around the player from `public/world/dhaka/`.
- **Recognisable streets:** real street names on green Bangla and English signs at junctions; real building names on boards over their entrances; 17,850 named shops and services on shopfronts; real bus stops and 95 real traffic signals. Area and street names show in the HUD in English and Bangla.
- **Metro Line 6:** the elevated viaduct with its concrete track slab, overhead-line masts every 50 m and all 16 stations, at their real positions.
- **A lived-in city:** walk-ups weathered by the monsoon, rooftop water tanks, AC units, washing lines and plant pots, rooftop billboards, sagging cable bundles on every pole, street vendors, shade trees, Old Dhaka's narrow lanes with plain asphalt and no centre line.
- **Vehicles:** rickshaw, CNG auto, local bus, microbus, painted truck, police pickup and sedan, each with raycast-vehicle physics and its own Blender model. Vehicles take damage, smoke, catch fire and explode.
- **Traffic and crowds:** traffic drives on the left, ignores signals about 40% of the time and honks constantly; main roads carry buses and cars, the lanes carry rickshaws and CNGs. Pedestrians in lungis, sarees and panjabis jaywalk and crowd the streets near you; traffic police wave at junctions; bus helpers hang off the door; potholes bump your suspension.
- **Day, night and weather:** a day/night cycle with a hazy sky and drifting clouds, lit windows and streetlights at night, monsoon rain and wet roads.
- **Police and wanted level:** up to 5 stars; police pickups chase you along the road graph (A*); line of sight decides when you're spotted; officers get out, chase you on foot, open fire from 3 stars and can arrest you.
- **Landmarks:** 48 hand-modelled Dhaka landmarks on their real OpenStreetMap footprints, including Ahsan Manzil, Lalbagh Fort, Jatiya Sangsad, Baitul Mukarram, the Central Shaheed Minar, Kamalapur Station, Sadarghat, Curzon Hall and the Bangladesh Bank Tower. There are also 76 smaller heritage sites (Shaheed Minars, gates, memorials, museums, Old Dhaka katras and the zoo's enclosures) built from type-based models at their real positions. Nothing is built inside a landmark and no landmark stands on a street: OSM buildings that would stand in a model's walls or halls are dropped, and the models that disagreed with the street centrelines have been moved, nudged or slightly shrunk to fit. Lalbagh Fort's walled grounds have open gates, and Kamalapur Station has its row of tent roofs on the real station outline.
- **Story:** nine missions starring Mushfiq and Meherin, with Bangla dialogue and English subtitles, plus free roam: Running Late, Protection Money, The Big Heist, Fare Trouble (rickshaw and CNG fares), Hot Pursuit (a police chase to Sadarghat), Handle With Care (fragile parcels you load, drive and carry), Gate Lock Service (a bus route between real stops, with passengers queuing at the shelters), Whose Turf? (a street fight in Old Dhaka) and Night Shift (steal a guarded van at night, dodging the guards' torch beams).
- **Free Roam activities:** a timed Dhaka street race with GPS checkpoints, nitro boost, a taka reward, persistent wins and personal-best times, plus a separate autosave of cash, character, location and vehicle that never overwrites Story Mode.
- **UI:** main menu over a live city flyover; loading skyline; HUD with minimap, GPS route, money, wanted stars, area and vehicle names and speedometer; a full city map with click-to-set waypoints (the route shows on the minimap, a light beam marks the destination, chevrons run along the road ahead, and an on-screen marker gives distance and ETA; on foot the route ignores one-ways and flyovers, in a car it follows traffic direction); settings, controls and credits.
- **Quality presets:** low, medium, high and ultra set resolution, shadows, post-processing, draw distance and how many vehicles and people are on the streets.
- **Language:** Bangla street barks (including profanity), with an optional profanity filter and subtitle modes (বাংলা / English / both).

---

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # typecheck + production build → dist/
npm test         # vitest (283 tests)
npm run bake     # rebuild public/world/dhaka/ from OSM PBF (see below)
npm run models   # rebuild GLB assets with Blender 4+ (or: npm run models -- kamalapur)
```

Headless screenshots (Playwright Chromium with SwiftShader, against a running dev server):

```bash
node tools/shot.mjs --app http://127.0.0.1:5173/ --at -33,-214 --look -33,-120 --out shot.png
```

`--at` and `--look` are game metres (x east, z south, origin near Karwan Bazar). See the top of `tools/shot.mjs` for time of day, height, pitch, vehicles and the pause map.

## Rebuilding the map

```bash
curl -L -o data/raw/bangladesh-latest.osm.pbf \
  https://download.geofabrik.de/asia/bangladesh-latest.osm.pbf
npm run bake
```

Optional: blocks OpenStreetMap has not mapped are filled from Overture Maps building footprints (machine-detected
outlines from Google and Microsoft, about 100k in Dhaka). Fetch the Dhaka box of the `theme=buildings/type=building`
GeoParquet from `s3://overturemaps-us-west-2/release/<release>/` (anonymous access, filter on `bbox` to lon
90.33–90.5, lat 23.68–23.885) to `data/raw/overture-dhaka-buildings.parquet`, then:

```bash
python3 tools/overture-buildings.py data/raw/overture-dhaka-buildings.parquet data/raw/overture-dhaka.json
npm run bake     # merges data/raw/overture-dhaka.json when it exists
```

Optional: real building heights from Google Open Buildings 2.5D Temporal (2023, CC-BY 4.0). The script reads only
the 4 m overview of the public cloud-optimised GeoTIFFs over Dhaka (about 150 MB of range requests) and writes a
height grid on the game's coordinates; the bake calibrates it against OSM's mapped heights and uses it for every
building without one. At load the game caps heights no real building has (more than four times the footprint's
width, or an unnamed tower in the Old Dhaka core) and applies a short list of named corrections
(`saneHeights` in `src/world/city.ts`).

```bash
python3 tools/building-heights.py data/raw/dhaka-heights.bin
npm run bake     # uses data/raw/dhaka-heights.bin when it exists
```

## Adding a landmark

1. Write `tools/blender/<id>.py`: the model, with its origin at the centroid of the landmark's OSM footprint.
2. Write `src/world/landmark-defs/<id>.ts`: name, position and which OSM footprints the model replaces (`hide` by
   name, `hideAt` by footprint centroid; `hideAt` uses the plain vertex average of the footprint's points, and a
   test checks every `hideAt` point against the baked tiles). `clear` sets how many metres of open ground (a
   forecourt, a plaza) the infill leaves round the model; the default is 6. `scale` (default 1) shrinks a model
   built a little larger than its site.
3. `npm run models -- <id>`, then check it in the game with `tools/shot.mjs`. This also rewrites
   `src/world/landmark-sites.json` (`node tools/landmark-sites.mjs` rewrites it alone): each model's box and a
   2 m grid of where it blocks the way at street level, meaning something stands 1.5 to 4.5 m up, plus the
   enclosed floor of its halls. Gate arches, canopies and porches stay open. The city drops any OSM building
   that would stand inside the model, the infill keeps off its box, and OSM service ways inside it (garden walks,
   campus drives) are not paved as streets. `tests/landmark-clearance.test.ts` checks all of that across the
   whole baked city, along with: no landmark stands on a carriageway at grade (service drives may pass under
   gates), and no road runs through a building. If a model clips a street, move it a few metres, or set
   `scale`, until the test passes.

---

## Controls

| Action | Key |
|---|---|
| Move / drive | W A S D |
| Sprint / handbrake | Shift / Space |
| Enter, exit or steal a vehicle | F |
| Punch | Left mouse |
| Horn / siren | H / E |
| Look behind | C |
| Flip vehicle | R |
| Repair damaged vehicle (at the Dhanmondi garage) | G |
| Save Story Mode progress (at the Hatirjheel hideout) | G |
| Switch character | Tab (outside missions) |
| Map / pause | M / Esc |

Standard gamepad controls are supported:

| Action | Button |
|---|---|
| Move / steer | Left stick |
| Look around | Right stick |
| Jump / handbrake | A |
| Enter / exit vehicle | Y |
| Punch | X |
| Flip / reset vehicle | B |
| Repair damaged vehicle (at the Dhanmondi garage) | Click right stick |
| Save Story Mode progress (at the Hatirjheel hideout) | Click right stick |
| Accelerate / reverse | RT / LT |
| Horn / switch character | LB / RB |
| Map / pause | Back / Start |
| Sprint | Click left stick |

---

## Project layout

```
src/
  core/        loop, input, audio (WebAudio synthesis), post-processing, settings
  world/       city builder, road graph, sky, textures, real places, landmark defs
  physics/     Rapier world, vehicle controller
  entities/    characters, vehicles, player
  ai/          traffic, pedestrians, police
  content/     Bangla street barks
  game/        orchestrator, camera, missions, navigation, wanted level, effects
  ui/          HUD, map, menus, age gate

tests/         vitest: tiles, filler lots, signs, heights, landmark footprints, navigation, vehicles, models, game logic

tools/
  osm-pbf.mjs      dependency-free OSM PBF reader
  osm-bake.mjs     bakes PBF → public/world/dhaka/ (roads, water, places, buildings, shops, metro stations)
  overture-buildings.py  Overture footprints → data/raw/overture-dhaka.json for the bake
  building-heights.py    Open Buildings 2.5D heights → data/raw/dhaka-heights.bin for the bake
  gen-heritage.py  generates the type-based heritage landmark scripts and defs
  blender/         Blender Python scripts for every vehicle and landmark GLB
  build-models.mjs runs Blender headlessly; output → public/models/
  shot.mjs         headless in-game screenshot via Playwright

public/
  world/dhaka/     the baked city: index.json and 2,474 streaming tiles
  models/          GLB vehicles and landmark models (Git LFS)

docs/
  screenshots/     in-game screenshots used in this README
  map-redesign/    renders and before/after comparisons from the map work
```

---

## Content notes

This is fiction. All posters, billboards, brands, parties, politicians and characters in the game are invented. Real place names, building names and OpenStreetMap geometry are used for geography only.

Map data © OpenStreetMap contributors ([ODbL](https://opendatacommons.org/licenses/odbl/)); Overture Maps Foundation; building heights from Google Open Buildings 2.5D Temporal ([CC-BY 4.0](https://creativecommons.org/licenses/by/4.0/)).

## Contributing

New landmarks, map fixes, Bangla dialogue, vehicles and bug reports are all welcome. Start with
[CONTRIBUTING.md](CONTRIBUTING.md) and the issues labelled
[`good first issue`](https://github.com/Arioron-International/Bishal-Dakati-Bangladesh/labels/good%20first%20issue).
Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## License

The game's code, models, textures and other original work are licensed under [Creative Commons Attribution 4.0 International](LICENSE) (CC-BY-4.0). The map data keeps its own licenses, listed above: OpenStreetMap data stays under the ODbL.

## Security

To report a vulnerability, see [SECURITY.md](SECURITY.md). Don't open a public issue.
