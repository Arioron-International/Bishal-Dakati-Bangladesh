import type { LandmarkDef } from "../landmarks";

/** Central Law College (yes) */
const def: LandmarkDef = {
  id: "central_law_college",
  en: "Central Law College",
  bn: "সেন্ট্রাল ল' কলেজ",
  x: 1735.5,
  z: 926.1,
  yaw: -0.052,
  // OSM landmark index (yes); no building footprint unless hide is set
  hide: ["Central Law College"],
} satisfies LandmarkDef;

export default def;
