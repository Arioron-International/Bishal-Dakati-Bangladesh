import type { LandmarkDef } from "../landmarks";

/** Sea-lion Cage (attraction) */
const def: LandmarkDef = {
  id: "sea_lion_cage",
  en: "Sea-lion Cage",
  bn: "",
  x: -4994.9,
  z: -7531.5,
  yaw: 0.0,
  // OSM landmark index (attraction); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
