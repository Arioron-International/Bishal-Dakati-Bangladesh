import type { LandmarkDef } from "../landmarks";

/** Royal Bengal Tiger Cage (attraction) */
const def: LandmarkDef = {
  id: "royal_bengal_tiger_cage",
  en: "Royal Bengal Tiger Cage",
  bn: "রয়েল বেঙ্গল বাঘের খাচা",
  x: -4652.2,
  z: -7939.2,
  yaw: 0.0,
  // OSM landmark index (attraction); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
