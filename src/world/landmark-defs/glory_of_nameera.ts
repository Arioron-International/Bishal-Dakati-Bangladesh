import type { LandmarkDef } from "../landmarks";

/** Glory of Nameera (monument) */
const def: LandmarkDef = {
  id: "glory_of_nameera",
  en: "Glory of Nameera",
  bn: "",
  // moved off the carriageway (was x -3472.2, z -2037, yaw 0.0): the street centrelines run through the old spot
  x: -3472.4,
  z: -2037.4,
  yaw: 0.0000,
  // OSM landmark index (monument); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
