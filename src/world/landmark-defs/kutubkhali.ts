import type { LandmarkDef } from "../landmarks";

// OSM has the mosque only as a point (4903.8, 3856.3), inside this plain footprint; the front faces Mosque Road
// (local -z), which runs right along it, so the model keeps its front a little back and the open ground narrow.
export default { id: "kutubkhali", en: "Uttar Kutubkhali Jame Masjid", bn: "উত্তর কুতুবখালী জামে মসজিদ", x: 4894.9, z: 3851.9, yaw: -0.167, hide: [], hideAt: [[4894.9, 3851.9]], clear: 1 } satisfies LandmarkDef;
