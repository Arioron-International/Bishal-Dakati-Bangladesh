import type { LandmarkDef } from "../landmarks";

/** Greater Flamingo (attraction) */
const def: LandmarkDef = {
  id: "greater_flamingo",
  en: "Greater Flamingo",
  bn: "",
  x: -4860.1,
  z: -7583.3,
  yaw: 0.0,
  // OSM landmark index (attraction); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
