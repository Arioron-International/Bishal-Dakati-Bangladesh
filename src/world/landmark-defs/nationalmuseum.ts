import type { LandmarkDef } from "../landmarks";

// area centroid of the 97 x 95 m OSM footprint; the unnamed footprint inside it is the central hall
export default {
    // moved off the carriageway (was x 151.2, z 719.9): the lane along its south side ran through the old spot
    id: "nationalmuseum", en: "Bangladesh National Museum", bn: "বাংলাদেশ জাতীয় জাদুঘর", x: 150.7, z: 717.5, yaw: 0,
    hide: ["Bangladesh National Museum"], hideAt: [[152.6, 720.4]],
  } satisfies LandmarkDef;
