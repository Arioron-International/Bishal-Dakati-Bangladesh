import type { LandmarkDef } from "../landmarks";

/** New Market City Complex — central shopping block, New Market */
const def: LandmarkDef = {
  id: "newmarket",
  en: "New Market City Complex",
  bn: "নিউ মার্কেট সিটি কমপ্লেক্স",
  // moved off the carriageway (was x -1205.6, z 1135.8, yaw -0.146): the street centrelines run through the old spot
  x: -1211.1,
  z: 1135.3,
  yaw: -0.1460,
  // OSM: "New Market City Complex" (t/-4_2.json, h=48)
  hide: ["New Market City Complex"],
} satisfies LandmarkDef;

export default def;
