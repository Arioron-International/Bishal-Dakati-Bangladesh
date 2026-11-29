import type { LandmarkDef } from "../landmarks";

/** Westin Hotel Dhaka — luxury hotel in Gulshan 2 */
const def: LandmarkDef = {
  id: "westin",
  en: "Westin Hotel Dhaka",
  bn: "ওয়েস্টিন হোটেল ঢাকা",
  // shrunk and nudged so its podium clears Gulshan Avenue and Road 45 (was x 2198.2, z -5442.5, full size)
  x: 2197.5,
  z: -5441.8,
  yaw: 0,
  scale: 0.85,
  hide: ["Westin Hotel Dhaka"],
} satisfies LandmarkDef;

export default def;
