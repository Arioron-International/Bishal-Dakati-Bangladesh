import type { LandmarkDef } from "../landmarks";

/** Peafowl Cage (attraction) */
const def: LandmarkDef = {
  id: "peafowl_cage",
  en: "Peafowl Cage",
  bn: "ময়ূরের খাচা",
  x: -4872.4,
  z: -7937,
  yaw: 0.0,
  // OSM landmark index (attraction); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
