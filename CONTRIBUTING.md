# Contributing to Bishal Dakati: Bangladesh

Thanks for helping build Dhaka. You don't need to be a game developer. A lot of the work is small and
self-contained, and much of it needs someone who knows the city better than the map data does.

## Good places to start

- **Model a landmark.** Each landmark is one Blender Python script and one short definition file. The open ones
  are in [docs/MODEL_CHECKLIST.md](docs/MODEL_CHECKLIST.md) and in issues labelled
  [`landmark`](https://github.com/Arioron-International/Bishal-Dakati-Bangladesh/labels/landmark). Your own
  neighbourhood's mosque, school or market is a great first PR.
- **Fix the map.** A street with the wrong name, a building where there is a road, a missing shop. Open a
  [map fix](https://github.com/Arioron-International/Bishal-Dakati-Bangladesh/issues/new?template=map-fix.yml)
  issue with the place and a screenshot, or fix the data yourself.
- **Bangla.** Dialogue, street barks, signs and subtitles. Native speakers catch what a dictionary can't.
- **Vehicles, people and props.** Rickshaw vans, launches, easy-bikes, vendors' carts: see section 6 of the
  checklist.
- **Bugs.** Anything broken, slow or confusing in the game.

Issues labelled [`good first issue`](https://github.com/Arioron-International/Bishal-Dakati-Bangladesh/labels/good%20first%20issue)
are scoped so you can finish one without knowing the whole codebase. Comment on an issue before you start, so
two people don't build the same thing.

## Setting up

You need Node.js 22 and Git LFS (the models and sounds are stored with it).

```bash
git lfs install
git clone https://github.com/Arioron-International/Bishal-Dakati-Bangladesh.git
cd Bishal-Dakati-Bangladesh
npm ci
npm run dev        # http://localhost:5173
```

Building models needs [Blender](https://www.blender.org/) 4 or newer (on your `PATH`, as a Flatpak, or set
`BLENDER=/path/to/blender`).

## Making a change

1. Fork the repository and create a branch from `main`.
2. Make your change. Follow the style of the files around it: the same indentation, naming and comment style.
   Keep a PR to one thing.
3. Run the checks:
   ```bash
   npm run typecheck
   npm test
   ```
4. For anything you can see in the game, add a screenshot to the PR. `tools/shot.mjs` takes one headlessly
   (see the [README](README.md#run)).
5. Open a pull request against `main` and fill in the template. CI runs the typecheck, the tests and CodeQL; a
   maintainer reviews every PR.

## Adding a landmark

The full steps are in the README under [Adding a landmark](README.md#adding-a-landmark). In short:

1. Write `tools/blender/<id>.py`, with the model's origin at the centroid of the landmark's OpenStreetMap
   footprint. Copy a similar landmark's script to start: `tools/blender/lib.py` has the helpers (boxes,
   cylinders, prisms, arches).
2. Write `src/world/landmark-defs/<id>.ts`: names in English and Bangla, position, and which OSM footprints the
   model replaces.
3. Run `npm run models -- <id>`, then `npm test`. `tests/landmark-clearance.test.ts` fails if the model stands
   on a road or a building stands inside it. Move the model a few metres, or set `scale`, until it passes.
4. Commit the script, the definition, the GLB in `public/models/landmarks/` (Git LFS stores it) and the
   regenerated `src/world/landmark-sites.json`.

Coordinates are game metres: x east, z south, origin near Karwan Bazar. The checklist gives each landmark's
position.

## Content rules

The game is fiction set in a real city:

- No real company names, brands, logos, badges, airline liveries or police and military emblems on models or
  textures. Shops, brands, parties and politicians are invented.
- Real place and building names, and OpenStreetMap geometry, are used for geography only.
- Only add work you made yourself or that is licensed for reuse, and say where any third-party asset came from.

## License

By contributing you agree that your work is licensed under the project's
[CC-BY-4.0 license](LICENSE). Map data keeps its own licenses (OpenStreetMap under the ODbL).

## Conduct and security

Everyone taking part follows the [Code of Conduct](CODE_OF_CONDUCT.md). Report security problems privately as
described in [SECURITY.md](SECURITY.md), not in a public issue.
