import type { LandmarkDef } from "../landmarks";

/** Black Necked Stork Cage (attraction) */
const def: LandmarkDef = {
  id: "black_necked_stork_cage",
  en: "Black Necked Stork Cage",
  bn: "কালোগলা মানিকজোড় খাচা",
  x: -4725.8,
  z: -7755.9,
  yaw: 0.0,
  // OSM landmark index (attraction); no building footprint unless hide is set
  hide: [],
} satisfies LandmarkDef;

export default def;
