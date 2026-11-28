import type { LandmarkDef } from "../landmarks";

// Terminals 1 and 2: the long vaulted main terminal plus the Domestic Terminal (south) and the International
// Terminal annex (north). Origin sits between them; the model is built square to the runway grid (yaw).
// The two unnamed strips along the forecourt are where the model's elevated departures drive stands.
export default {
    id: "airport", en: "Hazrat Shahjalal International Airport", bn: "হযরত শাহজালাল আন্তর্জাতিক বিমানবন্দর",
    x: 1270, z: -11500, yaw: 0.635, radius: 230,
    hide: ["Hazrat Shah Jalal International Airport", "International Terminal", "Shahjalal International Airport Domestic Terminal"],
    hideAt: [[1278.1, -11560.1], [1348.5, -11460.8]],
  } satisfies LandmarkDef;
