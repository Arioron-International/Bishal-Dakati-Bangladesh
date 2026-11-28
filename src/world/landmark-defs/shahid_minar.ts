import type { LandmarkDef } from "../landmarks";

/** Shahid Minar (memorial) */
const def: LandmarkDef = {
  id: "shahid_minar",
  en: "Shahid Minar",
  bn: "শহীদ মিনার",
  x: -1785.6,
  z: -3020.8,
  yaw: 0.0,
  // OSM landmark index (memorial); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
