import type { LandmarkDef } from "../landmarks";

/** Shaheed Minar (memorial) */
const def: LandmarkDef = {
  id: "shaheed_minar",
  en: "Shaheed Minar",
  bn: "",
  x: -2034.2,
  z: -7214.3,
  yaw: 0.0,
  // OSM landmark index (memorial); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
