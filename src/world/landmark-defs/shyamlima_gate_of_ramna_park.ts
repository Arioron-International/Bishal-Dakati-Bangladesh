import type { LandmarkDef } from "../landmarks";

/** Shyamlima Gate of Ramna Park (castle) */
const def: LandmarkDef = {
  id: "shyamlima_gate_of_ramna_park",
  en: "Shyamlima Gate of Ramna Park",
  bn: "",
  // moved off the carriageway (was x 1094.7, z 842.4, yaw 0.0): the street centrelines run through the old spot
  x: 1094.7,
  z: 842.4,
  yaw: 1.3963,
  // OSM landmark index (castle); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
