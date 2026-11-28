import type { LandmarkDef } from "../landmarks";

// Terminal 3 (2023): centroid of its OSM footprint, built square to the runway grid (yaw). The unnamed strip
// along the landside is where the model's elevated departures road stands.
export default {
    id: "airport3", en: "Shahjalal Airport Terminal 3", bn: "শাহজালাল বিমানবন্দর তৃতীয় টার্মিনাল",
    x: 1857.1, z: -10973.4, yaw: 0.632, radius: 100,
    hide: ["Hazrat Shahjalal International Airport, Terminal-3"],
    hideAt: [[2037.8, -11068.6]],
  } satisfies LandmarkDef;
