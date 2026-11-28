import type { LandmarkDef } from "../landmarks";

/** Samber Deer Cage (attraction) */
const def: LandmarkDef = {
  id: "samber_deer_cage",
  en: "Samber Deer Cage",
  bn: "সাম্বার হরিণের খাচা",
  x: -4671.3,
  z: -7834.5,
  yaw: 0.0,
  // OSM landmark index (attraction); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
