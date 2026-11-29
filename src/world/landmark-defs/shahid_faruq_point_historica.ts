import type { LandmarkDef } from "../landmarks";

/** Shahid Faruq point, Historical landmark (pillory) */
const def: LandmarkDef = {
  id: "shahid_faruq_point_historica",
  en: "Shahid Faruq point, Historical landmark",
  bn: "",
  // moved off the carriageway (was x 652.9, z -4474.2, yaw 0.0): the street centrelines run through the old spot
  x: 656.8,
  z: -4473.2,
  yaw: -0.0873,
  // OSM landmark index (pillory); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
