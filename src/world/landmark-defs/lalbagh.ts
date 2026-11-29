import type { LandmarkDef } from "../landmarks";

// Pari Bibi's tomb at the centre; the mosque, Diwan-i-Aam and the unnamed south-wall footprint are part of the model.
// The unnamed 32 m block between the tomb and the Diwan-i-Aam is not a building inside the fort, so it is hidden too.
export default {
    id: "lalbagh", en: "Lalbagh Fort", bn: "লালবাগ কেল্লা", x: -549.0, z: 2783.8, yaw: 0, radius: 130,
    hide: ["Poribibir Mazar", "Lalbagh Fort Mosque", "Lalbagh Fort Museum"], hideAt: [[-540.8, 2854.4], [-491, 2782]],
  } satisfies LandmarkDef;
