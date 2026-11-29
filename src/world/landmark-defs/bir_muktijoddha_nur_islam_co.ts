import type { LandmarkDef } from "../landmarks";

/** bir muktijoddha nur islam communder chottor (castle) */
const def: LandmarkDef = {
  id: "bir_muktijoddha_nur_islam_co",
  en: "bir muktijoddha nur islam communder chottor",
  bn: "",
  // moved off the carriageway (was x 454, z 4729.2): the street centrelines run through the old spot
  x: 432.6,
  z: 4711.9,
  yaw: 0.0,
  // OSM landmark index (castle); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
