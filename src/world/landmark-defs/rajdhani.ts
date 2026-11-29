import type { LandmarkDef } from "../landmarks";

/** Rajdhani Super Market — large shopping block, Jatrabari */
const def: LandmarkDef = {
  id: "rajdhani",
  en: "Rajdhani Super Market",
  bn: "রাজধানী সুপার মার্কেট",
  // rebuilt on the real OSM outline, origin at its area centroid (was x 2862.6, z 2988.0, yaw -0.964:
  // a 203 x 100 m box that hung over the streets round the block)
  x: 2842.4,
  z: 2968.6,
  yaw: 0,
  // OSM: "Rajdhani Super Market রাজধানী সুপার মার্কেট" (t/7_7.json, h=41.6)
  hide: ["Rajdhani Super Market রাজধানী সুপার মার্কেট"],
} satisfies LandmarkDef;

export default def;
