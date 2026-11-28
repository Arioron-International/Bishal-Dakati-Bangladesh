import type { LandmarkDef } from "../landmarks";

/** Hero Gate (museum) */
const def: LandmarkDef = {
  id: "hero_gate",
  en: "Hero Gate",
  bn: "",
  x: 1006.7,
  z: -7409.5,
  yaw: 0.0,
  // OSM landmark index (museum); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
