import type { LandmarkDef } from "../landmarks";

/** Emran-Habib (viewpoint) */
const def: LandmarkDef = {
  id: "emran_habib",
  en: "Emran-Habib",
  bn: "",
  // moved off the carriageway (was x -2975.2, z 114.8, yaw 0.0): the street centrelines run through the old spot
  x: -2972.9,
  z: 116.7,
  yaw: 0.0000,
  // OSM landmark index (viewpoint); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
