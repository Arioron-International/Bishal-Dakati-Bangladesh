import type { LandmarkDef } from "../landmarks";

// The concourse across the head of the tracks, on the station's OSM outline (way 429426172), which the bake
// left out. The two platform sheds OSM maps as buildings between the tracks are not hidden but dropped (the
// model's canopies stand in them), so they leave no invisible collider across the platforms. The forecourt on
// the west stays open to the Outer Circular Road.
const def: LandmarkDef = {
  id: "kamalapur",
  en: "Kamalapur Railway Station",
  bn: "কমলাপুর রেলওয়ে স্টেশন",
  x: 3386,
  z: 1330,
  yaw: 0,
  hide: [],
  clear: 10,
} satisfies LandmarkDef;

export default def;
