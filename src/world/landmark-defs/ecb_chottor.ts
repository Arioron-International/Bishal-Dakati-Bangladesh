import type { LandmarkDef } from "../landmarks";

/** ECB Chottor (monument) */
const def: LandmarkDef = {
  id: "ecb_chottor",
  en: "ECB Chottor",
  bn: "",
  x: 44.4,
  z: -8685.5,
  yaw: 0.0,
  // OSM landmark index (monument); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
