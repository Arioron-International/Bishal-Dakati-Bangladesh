import type { LandmarkDef } from "../landmarks";

/** Shaheed Minar (monument) */
const def: LandmarkDef = {
  id: "shaheed_minar_2",
  en: "Shaheed Minar",
  bn: "",
  x: 3334.6,
  z: 5214.6,
  yaw: 0.0,
  // OSM landmark index (monument); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
