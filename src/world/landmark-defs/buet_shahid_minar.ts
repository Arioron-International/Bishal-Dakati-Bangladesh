import type { LandmarkDef } from "../landmarks";

/** BUET Shahid Minar (memorial) */
const def: LandmarkDef = {
  id: "buet_shahid_minar",
  en: "BUET Shahid Minar",
  bn: "",
  x: -116.1,
  z: 1975.5,
  yaw: 0.0,
  // OSM landmark index (memorial); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
