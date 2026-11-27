import type { LandmarkDef } from "../landmarks";

// origin = the OSM monument node; the model's forecourt is the OSM courtyard area (drawn as a 29 m block otherwise)
// that opens north from the monument, so the frames face north (-z) into it
export default {
  id: "shaheedminar", en: "Central Shaheed Minar", bn: "কেন্দ্রীয় শহীদ মিনার", x: 370.6, z: 1855.8, yaw: 0,
  hide: ["শহীদ মিনার চত্ত্বর"],
} satisfies LandmarkDef;
