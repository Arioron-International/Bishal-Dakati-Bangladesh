import type { LandmarkDef } from "../landmarks";

/** Central Shaheed Minar (monument) */
const def: LandmarkDef = {
  id: "central_shaheed_minar",
  en: "Central Shaheed Minar",
  bn: "",
  x: -1706.3,
  z: -6968.1,
  yaw: 0.0,
  // OSM landmark index (monument); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
