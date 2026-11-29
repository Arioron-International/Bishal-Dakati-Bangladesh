import type { LandmarkDef } from "../landmarks";

/** BRAC University Building — university campus, Mohakhali */
const def: LandmarkDef = {
  id: "brac_uni",
  en: "BRAC University",
  bn: "ব্র্যাক বিশ্ববিদ্যালয়",
  // shrunk a little so it clears the streets either side (was z -3991.6, full size)
  x: 1445.6,
  z: -3991.1,
  yaw: 0,
  scale: 0.9,
  hide: ["BRAC University Building 1"],
} satisfies LandmarkDef;

export default def;
