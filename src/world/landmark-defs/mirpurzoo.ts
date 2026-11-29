import type { LandmarkDef } from "../landmarks";

const def: LandmarkDef = {
  id: "mirpurzoo",
  en: "Bangladesh National Zoo Gate",
  bn: "জাতীয় চিড়িয়াখানা ফটক",
  // moved off the carriageway (was x -4640.0, z -7551.0, yaw 0): the street centrelines run through the old spot
  x: -4661.9,
  z: -7549.5,
  yaw: 0.0000,
  radius: 36,
  // Ceremonial entrance arch straddling Zoo Road in Mirpur 1
  hide: [],
} satisfies LandmarkDef;

export default def;
