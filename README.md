# Bishal Dakati: Bangladesh

A browser-based, open-world crime game set in Dhaka. Play as **Mushfiq** and **Meherin** through a city built from real OpenStreetMap data, with rickshaws, CNG autos, painted buses, broken roads, monsoon floods and the noise of the real thing.

Stack: TypeScript, Vite, Three.js, Rapier (WASM physics).

## Status
Phase 1 (foundation): a drivable placeholder car on a plane, fixed-timestep loop, chase camera, HUD. Roadmap: driving and characters, OSM map pipeline, living city, story missions, full-Dhaka scale-up.

## Run
```bash
npm install
npm run dev      # http://localhost:5173
npm run build
npm test
```

Controls: W/S throttle, A/D steer, Space brake, R reset.

## Layout
- `src/core` loop, input
- `src/physics` Rapier world and vehicle controller
- `tools/` (planned) OSM fetch and bake scripts
- `public/` models, textures, audio, baked world tiles (Git LFS)

## Content notes
All posters, billboards, brands, parties and politicians in the game are fictional. Map data © OpenStreetMap contributors (ODbL).
