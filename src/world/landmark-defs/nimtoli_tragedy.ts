import type { LandmarkDef } from "../landmarks";

/** Nimtoli Tragedy (monument) */
const def: LandmarkDef = {
  id: "nimtoli_tragedy",
  en: "Nimtoli Tragedy",
  bn: "",
  // moved off the carriageway (was x 830.5, z 2355.7, yaw 0.0): the street centrelines run through the old spot
  x: 831.5,
  z: 2354.0,
  yaw: 0.0000,
  // OSM landmark index (monument); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
