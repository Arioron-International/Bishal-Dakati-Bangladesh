import type { LandmarkDef } from "../landmarks";

// 105 m covered river-launch terminal on the Buriganga (unnamed OSM footprint)
export default {
  id: "sadarghat",
  en: "Sadarghat River Terminal",
  bn: "সদরঘাট লঞ্চ টার্মিনাল",
  x: 1588.12,
  z: 4047.2,
  yaw: -0.6456,
  hide: [],
  // the city matches footprints by vertex-average centroid, not the area-weighted one the model is placed on
  hideAt: [[1596.5, 4036.5]],
} satisfies LandmarkDef;
