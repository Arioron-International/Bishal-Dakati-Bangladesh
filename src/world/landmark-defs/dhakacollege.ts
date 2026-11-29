import type { LandmarkDef } from "../landmarks";

/** Dhaka College Main Building — colonial red-brick campus, main block plus annex */
const def: LandmarkDef = {
  id: "dhakacollege",
  en: "Dhaka College",
  bn: "ঢাকা কলেজ",
  x: -1063.2,
  z: 971.8,
  yaw: -1.363,
  // OSM: "Dhaka College Main Building" (t/-3_2.json, two footprints, h=6.4)
  hide: ["Dhaka College Main Building"],
} satisfies LandmarkDef;

export default def;
