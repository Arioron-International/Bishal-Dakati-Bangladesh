import type { LandmarkDef } from "../landmarks";

/** Botanical Garden Gate 4 (attraction) */
const def: LandmarkDef = {
  id: "botanical_garden_gate_4",
  en: "Botanical Garden Gate 4",
  bn: "",
  // moved off the carriageway (was x -4200.5, z -8835.1, yaw 0.0): the street centrelines run through the old spot
  x: -4199.7,
  z: -8831.2,
  yaw: 0.0000,
  // OSM landmark index (attraction); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
