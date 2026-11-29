import type { LandmarkDef } from "../landmarks";

/** The Glory of Allah (monument) */
const def: LandmarkDef = {
  id: "the_glory_of_allah",
  en: "The Glory of Allah",
  bn: "",
  // moved off the carriageway (was x -3258.2, z -1453.8, yaw 0.0): the street centrelines run through the old spot
  x: -3253.0,
  z: -1461.8,
  yaw: 0.0000,
  // OSM landmark index (monument); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
