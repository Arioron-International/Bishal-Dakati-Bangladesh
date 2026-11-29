import type { LandmarkDef } from "../landmarks";

/** Memory Eternal (monument) */
const def: LandmarkDef = {
  id: "memory_eternal",
  en: "Memory Eternal",
  bn: "",
  x: -200,
  z: 1218.8,
  yaw: 0.0,
  // OSM landmark index (monument); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
