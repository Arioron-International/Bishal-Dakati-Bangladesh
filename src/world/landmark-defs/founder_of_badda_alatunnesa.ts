import type { LandmarkDef } from "../landmarks";

/** Founder of Badda Alatunnesa (memorial) */
const def: LandmarkDef = {
  id: "founder_of_badda_alatunnesa",
  en: "Founder of Badda Alatunnesa",
  bn: "",
  // moved off the carriageway (was x 3127.8, z -3598, yaw 0.0): the street centrelines run through the old spot
  x: 3121.4,
  z: -3597.0,
  yaw: 0.0000,
  // OSM landmark index (memorial); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
