import type { LandmarkDef } from "../landmarks";

/** Pilkhana No. 4 Gate (monument) */
const def: LandmarkDef = {
  id: "pilkhana_no_4_gate",
  en: "Pilkhana No. 4 Gate",
  bn: "",
  // moved off the carriageway (was x -1706, z 642.5, yaw 0.0): the street centrelines run through the old spot
  x: -1713.3,
  z: 650.1,
  yaw: -1.0472,
  // OSM landmark index (monument); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
