import type { LandmarkDef } from "../landmarks";

/** Postal Museum (museum) */
const def: LandmarkDef = {
  id: "postal_museum",
  en: "Postal Museum",
  bn: "",
  x: 1818.5,
  z: 1733.3,
  yaw: 0.0,
  // OSM landmark index (museum); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
