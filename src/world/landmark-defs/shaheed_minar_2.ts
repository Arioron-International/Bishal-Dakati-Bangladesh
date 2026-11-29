import type { LandmarkDef } from "../landmarks";

/** Shaheed Minar (monument) */
const def: LandmarkDef = {
  id: "shaheed_minar_2",
  en: "Shaheed Minar",
  bn: "",
  // moved off the carriageway (was x 3334.6, z 5214.6, yaw 0.0): the street centrelines run through the old spot
  x: 3331.4,
  z: 5216.1,
  yaw: 0.0000,
  // OSM landmark index (monument); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
