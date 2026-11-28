import type { LandmarkDef } from "../landmarks";

// area centroid of the main building's footprint, turned 9.4 degrees to its long edges; the narrow
// unnamed footprint in front of the west entrance is the model's colonnaded entrance gallery
export default {
    id: "supremecourt", en: "Supreme Court of Bangladesh", bn: "বাংলাদেশ সুপ্রিম কোর্ট", x: 1009.5, z: 1430.8, yaw: 0.164,
    hide: ["Supreme Court Main Building"], hideAt: [[935.5, 1439.8]],
  } satisfies LandmarkDef;
