import type { LandmarkDef } from "../landmarks";

/** Bangladesh Telecom Tower — BTCL government telecom building, Gulshan */
const def: LandmarkDef = {
  id: "btcl",
  en: "Bangladesh Telecom Tower",
  bn: "বাংলাদেশ টেলিযোগাযোগ টাওয়ার",
  // moved off the carriageway (was x 2249.7, z -4050.8, yaw 0): the street centrelines run through the old spot
  x: 2249.4,
  z: -4051.2,
  yaw: 0.0000,
  hide: ["Bangladesh Telecommunications Company Limited"],
} satisfies LandmarkDef;

export default def;
