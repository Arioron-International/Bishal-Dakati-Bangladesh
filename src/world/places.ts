/** Real Dhaka places, projected with the same constants as tools/osm-bake.mjs. */
export const ORIGIN = { lat: 23.744, lon: 90.393 };
const KX = Math.cos((ORIGIN.lat * Math.PI) / 180) * 111320;
const KZ = 110540;

export function toXZ(lat: number, lon: number): { x: number; z: number } {
  return { x: (lon - ORIGIN.lon) * KX, z: -(lat - ORIGIN.lat) * KZ };
}

export interface District {
  en: string;
  bn: string;
  x: number;
  z: number;
}

const RAW: [string, string, number, number][] = [
  ["Shahbag", "শাহবাগ", 23.7383, 90.3958],
  ["Karwan Bazar", "কারওয়ান বাজার", 23.751, 90.393],
  ["Ramna", "রমনা", 23.7365, 90.402],
  ["Dhaka University", "ঢাকা বিশ্ববিদ্যালয়", 23.733, 90.3925],
  ["Eskaton", "ইস্কাটন", 23.748, 90.4],
  ["Moghbazar", "মগবাজার", 23.7495, 90.4065],
  ["Hatirjheel", "হাতিরঝিল", 23.756, 90.4],
  ["Elephant Road", "এলিফ্যান্ট রোড", 23.739, 90.386],
  ["Nilkhet", "নীলক্ষেত", 23.7325, 90.3855],
  ["New Market", "নিউ মার্কেট", 23.733, 90.383],
  ["Kathalbagan", "কাঁঠালবাগান", 23.749, 90.385],
  ["Panthapath", "পান্থপথ", 23.7515, 90.388],
  ["Kalabagan", "কলাবাগান", 23.7465, 90.381],
  ["Dhanmondi", "ধানমন্ডি", 23.744, 90.378],
  ["Hatirpool", "হাতিরপুল", 23.743, 90.39],
  ["Bangla Motor", "বাংলামোটর", 23.7465, 90.3955],
  ["Paribagh", "পরীবাগ", 23.742, 90.3975],
  ["Segunbagicha", "সেগুনবাগিচা", 23.733, 90.405],
  ["Kakrail", "কাকরাইল", 23.7385, 90.408],
  ["Shantinagar", "শান্তিনগর", 23.74, 90.413],
  ["Palashi", "পলাশী", 23.729, 90.389],
  ["Azimpur", "আজিমপুর", 23.728, 90.385],
  ["Tejgaon", "তেজগাঁও", 23.759, 90.393],
  ["Farmgate", "ফার্মগেট", 23.757, 90.389],
  ["Sher-e-Bangla Nagar", "শেরেবাংলা নগর", 23.7625, 90.3775],
  ["Paltan", "পল্টন", 23.7305, 90.4135],
  ["Lalbagh", "লালবাগ", 23.7188, 90.3876],
];

export const DISTRICTS: District[] = RAW.map(([en, bn, lat, lon]) => ({ en, bn, ...toXZ(lat, lon) }));

/** OSM suburbs, quarters and neighbourhoods across all of Dhaka (from the baked map index). */
let OSM_PLACES: District[] = [];

export function registerPlaces(places: { x: number; z: number; n: string; bn: string; k: string }[]): void {
  OSM_PLACES = places.filter((p) => p.k !== "village").map((p) => ({ en: p.n, bn: p.bn || p.n, x: p.x, z: p.z }));
}

function nearest(list: District[], x: number, z: number): [District | null, number] {
  let best: District | null = null;
  let bd = Infinity;
  for (const d of list) {
    const dd = (d.x - x) ** 2 + (d.z - z) ** 2;
    if (dd < bd) {
      bd = dd;
      best = d;
    }
  }
  return [best, Math.sqrt(bd)];
}

/** Area name for a point: the hand-picked central districts first, then the nearest OSM place. */
export function districtAt(x: number, z: number): District {
  const [d, dd] = nearest(DISTRICTS, x, z);
  if (dd < 1200 || !OSM_PLACES.length) return d!;
  return nearest(OSM_PLACES, x, z)[0]!;
}

/** Named spots used by missions, spawns and landmarks. */
export const SPOTS = {
  hideout: toXZ(23.7548, 90.3985), // by Hatirjheel
  shahbag: toXZ(23.7383, 90.3958),
  karwanBazar: toXZ(23.751, 90.3932),
  hospital: toXZ(23.7392, 90.3962), // BIRDEM, Shahbag
  thana: toXZ(23.7388, 90.3942), // fictionalised Shahbag police station
  shaheedMinar: toXZ(23.72721, 90.39664), // OSM monument node
  bank: toXZ(23.7468, 90.3952), // fictional "Bishal Bank", Bangla Motor
  garage: toXZ(23.7455, 90.3805), // Dhanmondi lake side
  newMarket: toXZ(23.733, 90.3843),
  elephantRoad: toXZ(23.7395, 90.3865),
  hatirpool: toXZ(23.7428, 90.3905),
  start: toXZ(23.7505, 90.3925), // Karwan Bazar
  // Snapped onto drivable OSM roads (tests/mission-spots.test.ts keeps them there after a re-bake).
  farmgate: { x: -431.8, z: -1458.2 },
  paltan: { x: 2087.2, z: 1482.7 }, // Purana Paltan side street
  sadarghat: { x: 1429.7, z: 3748.3 }, // Patuatuli Road, by the river terminal
};
