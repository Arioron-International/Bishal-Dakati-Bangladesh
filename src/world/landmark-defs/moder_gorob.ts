import type { LandmarkDef } from "../landmarks";

/** Moder Gorob (memorial) */
const def: LandmarkDef = {
  id: "moder_gorob",
  en: "Moder Gorob",
  bn: "মোদের গরব",
  x: 421.3,
  z: 1524.3,
  yaw: 0.0,
  // OSM landmark index (memorial); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
