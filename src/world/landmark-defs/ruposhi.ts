import type { LandmarkDef } from "../landmarks";

const def: LandmarkDef = {
  id: "ruposhi",
  en: "Ruposhi Bangla Hotel",
  bn: "রূপসী বাংলা হোটেল",
  // moved off the carriageway (was x 1565.25, z -2991.95, yaw 0): the street centrelines run through the old spot
  x: 1559.3,
  z: -2991.4,
  yaw: 0.0000,
  // OSM: "Trade Intercontinental" (cx=1565.25, cz=-2991.95, 63.7×34.1m, h=102.4)
  // Fictional hotel name used in game — no real brand on the model.
  hide: ["Trade Intercontinental"],
} satisfies LandmarkDef;

export default def;
