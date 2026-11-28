import type { LandmarkDef } from "../landmarks";

/** Baboons (attraction) */
const def: LandmarkDef = {
  id: "baboons",
  en: "Baboons",
  bn: "বেবুন",
  x: -4788.2,
  z: -7955.7,
  yaw: 0.0,
  // OSM landmark index (attraction); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
