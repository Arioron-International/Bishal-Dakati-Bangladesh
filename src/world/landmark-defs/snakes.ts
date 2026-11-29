import type { LandmarkDef } from "../landmarks";

/** Snakes (attraction) */
const def: LandmarkDef = {
  id: "snakes",
  en: "Snakes",
  bn: "সাপের খাচা",
  x: -4831.6,
  z: -7930.9,
  yaw: 0.0,
  // OSM landmark index (attraction); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
