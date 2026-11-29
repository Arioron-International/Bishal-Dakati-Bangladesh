import type { LandmarkDef } from "../landmarks";

const def: LandmarkDef = {
  id: "dncc",
  en: "DNCC Nagar Bhaban",
  bn: "ঢাকা উত্তর সিটি কর্পোরেশন নগর ভবন",
  // moved off the carriageway (was x 2223.96, z -5714.66, yaw 0): the street centrelines run through the old spot
  x: 2224.5,
  z: -5714.7,
  yaw: 0.0000,
  // OSM: "Dhaka North City Corporation" in Gulshan 2 (t/5_-15.json, h=64)
  hide: ["Dhaka North City Corporation"],
} satisfies LandmarkDef;

export default def;
