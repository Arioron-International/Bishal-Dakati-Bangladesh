import type { LandmarkDef } from "../landmarks";

/** Renaissance Dhaka Hotel — Gulshan 1 luxury hotel */
const def: LandmarkDef = {
  id: "renaissance",
  en: "Renaissance Dhaka Hotel",
  bn: "রেনেসাঁ ঢাকা হোটেল",
  // moved off the carriageway (was x 2476.9, z -4476.6, yaw 0): the street centrelines run through the old spot
  x: 2477.9,
  z: -4476.6,
  yaw: 0.0000,
  hide: ["Renaissance Dhaka"],
} satisfies LandmarkDef;

export default def;
