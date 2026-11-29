import type { LandmarkDef } from "../landmarks";

/** Boro Katra (archaeological_site) */
const def: LandmarkDef = {
  id: "boro_katra",
  en: "Boro Katra",
  bn: "",
  x: 227.8,
  z: 3244.5,
  yaw: 0.0,
  // OSM landmark index (archaeological_site); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
