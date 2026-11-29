import type { LandmarkDef } from "../landmarks";

/** Dr. Fazle Rabbi Hall Gate (city_gate) */
const def: LandmarkDef = {
  id: "dr_fazle_rabbi_hall_gate",
  en: "Dr. Fazle Rabbi Hall Gate",
  bn: "",
  // moved off the carriageway (was x 258.8, z 2195.9, yaw 0.0): the street centrelines run through the old spot
  x: 254.2,
  z: 2197.9,
  yaw: -1.2217,
  // OSM landmark index (city_gate); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
