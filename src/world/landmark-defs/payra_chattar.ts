import type { LandmarkDef } from "../landmarks";

/** Payra Chattar (memorial) */
const def: LandmarkDef = {
  id: "payra_chattar",
  en: "Payra Chattar",
  bn: "",
  // moved off the carriageway (was x 736.5, z 3198.6, yaw 0.0): the street centrelines run through the old spot
  x: 745.3,
  z: 3194.1,
  yaw: 0.0000,
  // OSM landmark index (memorial); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
