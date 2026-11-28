import type { LandmarkDef } from "../landmarks";

/** Guinea Pig (attraction) */
const def: LandmarkDef = {
  id: "guinea_pig",
  en: "Guinea Pig",
  bn: "",
  x: -5018.4,
  z: -7459.7,
  yaw: 0.0,
  // OSM landmark index (attraction); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
