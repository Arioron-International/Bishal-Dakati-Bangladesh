import type { LandmarkDef } from "../landmarks";

/** Hero Gate (museum) */
const def: LandmarkDef = {
  id: "hero_gate",
  en: "Hero Gate",
  bn: "",
  // moved off the carriageway (was x 1006.7, z -7409.5, yaw 0.0): the street centrelines run through the old spot
  x: 1004.6,
  z: -7415.1,
  yaw: 0.0873,
  // OSM landmark index (museum); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
