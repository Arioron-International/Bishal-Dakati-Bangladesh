import type { LandmarkDef } from "../landmarks";

/** Choto Katra (archaeological_site) */
const def: LandmarkDef = {
  id: "choto_katra",
  en: "Choto Katra",
  bn: "",
  x: 327.5,
  z: 3430.7,
  yaw: 0.0,
  // OSM landmark index (archaeological_site); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
