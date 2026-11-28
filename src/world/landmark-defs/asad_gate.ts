import type { LandmarkDef } from "../landmarks";

/** Asad Gate (memorial) */
const def: LandmarkDef = {
  id: "asad_gate",
  en: "Asad Gate",
  bn: "আসাদ গেট",
  x: -2066,
  z: -1783,
  yaw: 0.0,
  // OSM landmark index (memorial); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
