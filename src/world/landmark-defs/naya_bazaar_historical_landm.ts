import type { LandmarkDef } from "../landmarks";

/** Naya Bazaar, Historical landmark, Dholaikhal Rd, Dhaka (pillory) */
const def: LandmarkDef = {
  id: "naya_bazaar_historical_landm",
  en: "Naya Bazaar, Historical landmark, Dholaikhal Rd, Dhaka",
  bn: "",
  // moved off the carriageway (was x 1601.2, z 3262.2, yaw 0.0): the street centrelines run through the old spot
  x: 1611.0,
  z: 3255.3,
  yaw: 0.0000,
  // OSM landmark index (pillory); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
