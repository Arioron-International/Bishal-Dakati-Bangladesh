import type { LandmarkDef } from "../landmarks";

// area centroid of the 26-point OSM footprint; the palace runs 7.6 degrees off east-west, so the model turns with it
export default {
  id: "bangabhaban", en: "Bangabhaban", bn: "বঙ্গভবন", x: 2562.25, z: 2288.21, yaw: -0.1326,
  hide: ["Bangabhaban"],
} satisfies LandmarkDef;
