import type { LandmarkDef } from "../landmarks";

const def: LandmarkDef = {
  id: "sher_e_bangla",
  en: "Sher-e-Bangla National Cricket Stadium",
  bn: "শের-ই-বাংলা জাতীয় ক্রিকেট স্টেডিয়াম",
  // Milk Vita and Love Roads run along the west stands: shrunk 5% and moved 9.5 m south-east off them
  // (was x -2997.49, z -6947.84, full size). hideAt still names the OSM oval at its own centre.
  x: -2991.1,
  z: -6954.8,
  yaw: 0,
  scale: 0.95,
  radius: 135,
  // OSM: unnamed 223.9x244.8m oval footprint in Mirpur 2 (t/-8_-18.json)
  hide: [],
  hideAt: [[-2997.49, -6947.84]],
} satisfies LandmarkDef;

export default def;
