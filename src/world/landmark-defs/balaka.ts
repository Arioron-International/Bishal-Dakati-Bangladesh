import type { LandmarkDef } from "../landmarks";

/** Balaka (monument) */
const def: LandmarkDef = {
  id: "balaka",
  en: "Balaka",
  bn: "",
  x: 2433.4,
  z: 1761.2,
  yaw: 0.0,
  // OSM landmark index (monument); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
