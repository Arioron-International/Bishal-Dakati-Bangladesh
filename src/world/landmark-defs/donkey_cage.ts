import type { LandmarkDef } from "../landmarks";

/** Donkey cage (attraction) */
const def: LandmarkDef = {
  id: "donkey_cage",
  en: "Donkey cage",
  bn: "গাধার খাচা",
  x: -4988.4,
  z: -7779.1,
  yaw: 0.0,
  // OSM landmark index (attraction); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
