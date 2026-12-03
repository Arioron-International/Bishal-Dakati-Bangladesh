import type { VehicleEntity } from "../entities/vehicles";
import { rafiqLook, randomLook, type Character } from "../entities/character";
import { SPOTS } from "../world/places";
import { near, Steps, Tipoff, TIPOFF_WARNING, type Berth, type MissionActor, type MissionDef, type MissionScript, type Spot, type Step } from "./mission-kit";
import { LATE_MISSIONS } from "./missions-late";

// ---------------------------------------------------------------------------------- 1. Running late
function runningLate(): MissionScript {
  let meherin: Character | null = null;
  let lines = 0;
  return new Steps(
    [
      {
        enter: (h) => {
          h.sound("phone");
          h.titleCard("MISSION 1", "Running Late", "দেরি কেন?");
          h.objective("Get a <em>vehicle</em>. Any vehicle. Press <kbd>F</kbd> (gamepad <kbd>Y</kbd>) next to one.");
          h.help("Walk up to a <b>CNG</b>, car or rickshaw and press <kbd>F</kbd> (gamepad <kbd>Y</kbd>) to take it. The driver won't be happy.", 9);
        },
        tick: (_dt, h, s) => {
          if (s.t > 0.6 && lines === 0) {
            lines++;
            h.say("Meherin", "ওই, কই তুই? এক ঘণ্টা ধইরা শাহবাগে খাড়ায়া আছি!", "Oi, where are you? I've been standing at Shahbag for an hour!", 5);
          }
          if (s.t > 5.5 && lines === 1) {
            lines++;
            h.say("Mushfiq", "জ্যামে আটকায়া আছি রে, আসতেছি। পাঁচ মিনিট।", "Stuck in traffic, I'm coming. Five minutes.", 4);
          }
          if (s.t > 10 && lines === 2) {
            lines++;
            h.say("Meherin", "তোর পাঁচ মিনিট মানে এক ঘণ্টা। জলদি আয়!", "Your five minutes means an hour. Hurry up!", 4);
          }
          return !!h.playerVehicle;
        },
      },
      {
        enter: (h) => {
          h.objective("Pick up <span class='p'>Meherin</span> at <em>Shahbag</em>.");
          h.marker(SPOTS.shahbag, 6, 0x4ff0ff);
          h.gps(SPOTS.shahbag);
          meherin = h.spawnCompanion();
          meherin.root.position.set(SPOTS.shahbag.x, 0, SPOTS.shahbag.z);
        },
        tick: (_dt, h) => {
          if (!h.playerVehicle) {
            h.objective("Get back in a <em>vehicle</em>.");
            return false;
          }
          h.objective("Pick up <span class='p'>Meherin</span> at <em>Shahbag</em>.");
          const v = h.playerVehicle;
          const slow = (v.physics?.speedKmh ?? 0) < 8;
          if (near(h.playerPos, SPOTS.shahbag, 7) && slow) {
            if (v.spec.kind === "bus" || v.spec.kind === "truck") {
              h.help("Meherin is <b>not</b> getting in that. Find something smaller.", 4);
              return false;
            }
            h.companionBoard(meherin!, v);
            return true;
          }
          return false;
        },
      },
      {
        enter: (h) => {
          h.say("Meherin", "এইটা কী আনছস? যাউক, হাতিরঝিল চল। কাম আছে।", "What did you bring? Whatever, head to Hatirjheel. We've got work.", 5);
          h.objective("Drive to the <span class='p'>hideout</span> at <em>Hatirjheel</em>.");
          h.marker(SPOTS.hideout, 7, 0xff5fa8);
          h.gps(SPOTS.hideout);
          lines = 0;
        },
        tick: (_dt, h, s) => {
          if (s.t > 14 && lines === 0) {
            lines++;
            h.say("Meherin", "আস্তে চালা! এইটা ঢাকা, রেসিং ট্র্যাক না।", "Slow down! This is Dhaka, not a race track.", 4);
          }
          if (s.t > 30 && lines === 1) {
            lines++;
            h.say("Mushfiq", "বিশাল ভাইয়ের কাম? এবার কত?", "Bishal bhai's job? How much this time?", 4);
          }
          if (s.t > 35 && lines === 2) {
            lines++;
            h.say("Meherin", "আগে পৌঁছা। তারপর কথা।", "Get there first. Then we talk.", 3);
          }
          if (!h.playerVehicle) {
            h.objective("Get back in the <em>vehicle</em>, Meherin is waiting.");
            return false;
          }
          h.objective("Drive to the <span class='p'>hideout</span> at <em>Hatirjheel</em>.");
          if (h.wantedLevel > 0) {
            h.objective("Lose the <span class='b'>police</span> before going to the hideout.");
            return false;
          }
          return near(h.playerPos, SPOTS.hideout, 8) && (h.playerVehicle.physics?.speedKmh ?? 0) < 12;
        },
      },
      {
        enter: (h) => {
          h.marker(null);
          h.gps(null);
          h.objective(null);
          h.say("Meherin", "কাল সকালে নিউ মার্কেটের দিকে কাম আছে। ঘুমাইস না।", "There's a job round New Market tomorrow. Don't oversleep.", 5);
        },
        tick: (_dt, _h, s) => s.t > 3,
      },
    ],
    (h) => {
      if (meherin) h.removeCompanion(meherin);
    },
  );
}

// ---------------------------------------------------------------------------------- 2. Protection money
/**
 * The three shops that pay Bishal bhai, collected at the shopfront: `along` metres down the pavement from the
 * map point, which for Elephant Road is inside the market and for Hatirpool behind a wall.
 */
export const CHANDA_SHOPS = [
  { ...SPOTS.newMarket, en: "New Market", bn: "নিউ মার্কেট", along: 0 },
  { ...SPOTS.elephantRoad, en: "Elephant Road", bn: "এলিফ্যান্ট রোড", along: -8 },
  { ...SPOTS.hatirpool, en: "Hatirpool", bn: "হাতিরপুল", along: 6 },
] as const;

function protectionMoney(): MissionScript {
  const stops = CHANDA_SHOPS;
  let shops: { x: number; z: number; en: string; bn: string }[] = [];
  // somebody to pay up: a shopkeeper waiting outside each shop
  let keepers: MissionActor[] = [];
  let k = 0;
  let left = 300;
  let hold = 0;
  let tipoff = new Tipoff(TIPOFF_WARNING, 2);
  return new Steps(
    [
      {
        enter: (h) => {
          h.titleCard("MISSION 2", "Protection Money", "চাঁদার টাকা");
          h.sound("phone");
          h.say("Bishal Bhai", "তিন দোকান থেকে টাকা তুলবি। পাঁচ মিনিট। দেরি করলে তোরাই টাকা দিবি।", "Collect from three shops. Five minutes. Late, and you'll be paying me.", 6);
          k = 0;
          left = 300;
          const berths = stops.map((s) => h.kerb(s, s.along));
          shops = stops.map((s, i) => ({ ...s, ...berths[i] }));
          keepers = berths.map((at) => h.actor({ as: "civilian", at }));
        },
        tick: (dt, h) => {
          left -= dt;
          h.timer(left);
          if (left <= 0) return { fail: "Too slow. Bishal bhai is not amused." };
          if (keepers.some((p) => p.down)) return { fail: "You knocked out a shopkeeper. Now nobody pays." };
          const s = shops[k];
          h.marker(s, 3.5, 0xffd23f);
          h.gps(s);
          h.objective(`Collect the money at <em>${s.en}</em> <span class="bn">(${s.bn})</span> — ${k}/3 · on foot`);
          if (near(h.playerPos, keepers[k].pos, 3.5) && !h.playerVehicle) {
            hold += dt;
            if (hold > 1.6) {
              hold = 0;
              k++;
              h.addMoney(5000);
              h.sound("pickup");
              const lines: [string, string][] = [
                ["নেন ভাই, নেন। আর আইসেন না।", "Take it, brother, take it. And don't come back."],
                ["এই মাসে ব্যবসা নাই রে ভাই... আচ্ছা আচ্ছা, নেন।", "Business is dead this month... okay, okay, take it."],
                ["পুলিশরে কমু! ...না, না, মজা করলাম।", "I'll tell the police! ...No, no, just kidding."],
              ];
              h.say("Shopkeeper", lines[k - 1][0], lines[k - 1][1], 4);
              if (k >= 3) return true;
            }
          } else hold = 0;
          return false;
        },
      },
      {
        enter: (h) => {
          h.timer(null);
          tipoff = new Tipoff(TIPOFF_WARNING, 2);
          h.say("Meherin", "ধুর! কেউ পুলিশরে ফোন দিছে। পালা!", "Damn! Someone called the cops. Run!", 4);
          h.marker(null);
          h.gps(null);
        },
        tick: (_dt, h, s) => {
          if (!tipoff.update(h, s.t)) {
            h.objective(h.playerVehicle ? "Drive! The <span class='b'>police</span> are on their way." : "Get back to your <span class='y'>ride</span> before the <span class='b'>police</span> get here.");
            return false;
          }
          h.objective("Lose the <span class='b'>police</span>.");
          return h.wantedLevel === 0;
        },
      },
      {
        enter: (h) => {
          h.objective("Bring the money to the <span class='p'>hideout</span>.");
          h.marker(SPOTS.hideout, 7, 0xff5fa8);
          h.gps(SPOTS.hideout);
        },
        tick: (_dt, h) => {
          if (h.wantedLevel > 0) {
            h.objective("Lose the <span class='b'>police</span> first.");
            return false;
          }
          h.objective("Bring the money to the <span class='p'>hideout</span>.");
          return near(h.playerPos, SPOTS.hideout, 8);
        },
      },
      {
        enter: (h) => {
          h.say("Bishal Bhai", "সাবাশ। এবার বড় কাম। বাংলা মোটরের ব্যাংক।", "Good. Now the big one. The bank at Bangla Motor.", 5);
          h.marker(null);
          h.gps(null);
          h.objective(null);
        },
        tick: (_dt, _h, s) => s.t > 3,
      },
    ],
    () => {},
  );
}

// ---------------------------------------------------------------------------------- 3. The big heist
/**
 * Where the cash van waits: at the kerb of Kazi Nazrul Islam Avenue at Bangla Motor, on the bank side, clear of the metro piers. The bank's
 * own map point is in the middle of the block behind, among buildings a van could never drive out of.
 */
export const HEIST = { van: { x: 176, z: -294 } };

function bigHeist(): MissionScript {
  let van: VehicleEntity | null = null;
  return new Steps(
    [
      {
        enter: (h) => {
          h.titleCard("MISSION 3", "The Big Heist", "বিশাল ডাকাতি");
          h.say("Meherin", "ক্যাশ ভ্যান ব্যাংকের সামনে দাঁড়ায়। গার্ড চা খাইতে গেলে আমরা নিমু।", "The cash van parks outside the bank. When the guard goes for tea, we take it.", 6);
          const berth = h.lane(HEIST.van, 0.92);
          van = h.parkVehicle("microbus", berth, 0x2b4a7a);
          van.health = 1600;
          h.objective("Go to <em>Bishal Bank</em> at <em>Bangla Motor</em> and steal the <span class='y'>cash van</span>.");
          h.marker({ x: van.position.x, z: van.position.z }, 4, 0xffd23f);
          h.gps(berth);
        },
        tick: (_dt, h) => {
          if (!van || van.health <= 0) return { fail: "The cash van was destroyed." };
          h.marker({ x: van.position.x, z: van.position.z }, 4, 0xffd23f);
          return h.playerVehicle === van;
        },
      },
      {
        enter: (h) => {
          h.setWanted(4);
          h.marker(null);
          h.gps(null);
          h.say("Mushfiq", "আলহামদুলিল্লাহ! ...ওহ না, সাইরেন।", "Alhamdulillah! ...Oh no, sirens.", 4);
          h.help("Four stars. Break line of sight and stay out of the police search area to lose them.", 7);
        },
        tick: (_dt, h) => {
          if (!van || van.health <= 0) return { fail: "The cash van was destroyed." };
          if (h.playerVehicle !== van) h.objective("Get back in the <span class='y'>cash van</span>.");
          else h.objective("Lose the <span class='b'>police</span>.");
          if (h.playerVehicle !== van) h.marker({ x: van.position.x, z: van.position.z }, 4, 0xffd23f);
          else h.marker(null);
          return h.wantedLevel === 0 && h.playerVehicle === van;
        },
      },
      {
        enter: (h) => {
          h.objective("Take the van to the <em>garage</em> by <em>Dhanmondi Lake</em>.");
          h.marker(SPOTS.garage, 7, 0xff5fa8);
          h.gps(SPOTS.garage);
          h.say("Meherin", "ধানমন্ডি লেকের গ্যারেজে যা। ওইখানে কেউ খুঁজবো না।", "Go to the garage at Dhanmondi Lake. Nobody will look there.", 5);
        },
        tick: (_dt, h) => {
          if (!van || van.health <= 0) return { fail: "The cash van was destroyed." };
          if (h.wantedLevel > 0) h.objective("Lose the <span class='b'>police</span>!");
          else if (h.playerVehicle !== van) h.objective("Get back in the <span class='y'>cash van</span>.");
          else h.objective("Take the van to the <em>garage</em> by <em>Dhanmondi Lake</em>.");
          return h.playerVehicle === van && h.wantedLevel === 0 && near(h.playerPos, SPOTS.garage, 8);
        },
      },
      {
        enter: (h) => {
          h.marker(null);
          h.gps(null);
          h.objective(null);
          h.say("Bishal Bhai", "আড়াই লাখ! তোরা তো আসলেই বিশাল ডাকাত।", "Two and a half lakh! You two really are big-time robbers.", 5);
        },
        tick: (_dt, _h, s) => s.t > 3,
      },
    ],
    () => {
      van = null; // the van stays in the world as the player's vehicle
    },
  );
}

// ---------------------------------------------------------------------------------- 4. Fare trouble
export interface FareLeg {
  from: Spot;
  to: Spot;
  /** Metres by road, obeying one-ways (checked against the road graph in the tests). */
  drive: number;
  fromName: { en: string; bn: string };
  toName: { en: string; bn: string };
  ask: [string, string];
  thanks: [string, string];
  rough: [string, string];
}

// Clear pavement on wide streets, so no fare starts or ends down a lane where one rickshaw blocks the way.
const HATIRPOOL_KERB: Spot = { x: -198.8, z: 270.6 };
const ELEPHANT_KERB: Spot = { x: -657.5, z: 539.4 };
const ASAD_GATE: Spot = { x: -2033.3, z: -1753.3 }; // a real bus stop

export const FARE_LEGS: readonly FareLeg[] = [
  {
    from: HATIRPOOL_KERB, to: ELEPHANT_KERB, drive: 740,
    fromName: { en: "Hatirpool", bn: "হাতিরপুল" }, toName: { en: "Elephant Road", bn: "এলিফ্যান্ট রোড" },
    ask: ["ভাই, এলিফ্যান্ট রোড যাবেন? জলদি, ক্লাসের দেরি হইয়া গেছে।", "Brother, Elephant Road? Quick, I'm late for class."],
    thanks: ["ঠিক আছে ভাই, এই নেন ভাড়া।", "Good, here's your fare."],
    rough: ["আরে ভাই, আস্তে! আমার বইপত্র পইড়া যাইব!", "Hey, easy! My books will fly out!"],
  },
  {
    from: ELEPHANT_KERB, to: SPOTS.garage, drive: 1640,
    fromName: { en: "Elephant Road", bn: "এলিফ্যান্ট রোড" }, toName: { en: "Dhanmondi Lake", bn: "ধানমন্ডি লেক" },
    ask: ["ধানমন্ডি লেক চলেন। মিটারে যাইবেন কিন্তু।", "Dhanmondi Lake, please. And by the meter."],
    thanks: ["লেকের হাওয়া খাইয়া আসি। আপনারে ধইন্যবাদ।", "Time for some lake breeze. Thanks."],
    rough: ["এইভাবে চালায় নাকি? আমি অসুস্থ মানুষ!", "Is that how you drive? I'm not a well man!"],
  },
  {
    from: SPOTS.garage, to: ASAD_GATE, drive: 1890,
    fromName: { en: "Dhanmondi Lake", bn: "ধানমন্ডি লেক" }, toName: { en: "Asad Gate", bn: "আসাদ গেট" },
    ask: ["আসাদ গেট! ছয়টার বাস ধরতে হইব। পারবেন?", "Asad Gate! I have a six o'clock bus to catch. Can you do it?"],
    thanks: ["বাস পাইয়া গেলাম! এই নেন, বাকিটা রাখেন।", "Made the bus! Here, keep the change."],
    rough: ["ভাই, বাসে উঠার আগে মরতে চাই না!", "Brother, I'd like to live to see the bus!"],
  },
];

/** Seconds a passenger will wait: 18 km/h by road, so even a cycle rickshaw (26 km/h flat out) can make it. */
export function fareTimeLimit(metres: number): number {
  return Math.round(45 + metres / 5);
}

/** Taka for a leg: flag-fall plus distance. */
export function fareFor(metres: number): number {
  return Math.round((80 + metres * 1.1) / 10) * 10;
}

/** Tip for a leg: nothing if the ride was rough or the police showed up, a bonus for being quick. */
export function tipFor(smooth: boolean, timeLeft: number, limit: number): number {
  if (!smooth) return 0;
  return timeLeft > limit / 2 ? 500 : 300;
}

const TAXI_KINDS: readonly string[] = ["rickshaw", "cng", "sedan", "microbus"];
const ROUGH_DAMAGE = 120; // health lost during one ride before the passenger complains
const ROUGH_SPEED = 45; // km/h, for anything that is not a cycle rickshaw

function fareTrouble(): MissionScript {
  let pax: Character | null = null;
  let ride: VehicleEntity | null = null;
  let left = 0;
  let startHealth = 0;
  let rough = false;
  let fastFor = 0;
  let complained = false;
  let hint = 0;

  const steps: Step[] = [
    {
      enter: (h) => {
        h.titleCard("MISSION 4", "Fare Trouble", "ভাড়া নিয়ে ঝামেলা");
        h.sound("phone");
        h.say("Bishal Bhai", "এখন সবার নজর তোদের উপর। কিছুদিন সাধারণ মানুষ সাজ। একটা রিকশা বা সিএনজি নিয়া ভাড়া খাট।", "All eyes are on you two. Play ordinary for a while: grab a rickshaw or CNG and run fares.", 7);
        h.objective("Get a <em>rickshaw</em>, <em>CNG</em> or car. Press <kbd>F</kbd> next to one.");
      },
      tick: (dt, h) => {
        const v = h.playerVehicle;
        if (v && !TAXI_KINDS.includes(v.spec.kind)) {
          hint -= dt;
          if (hint <= 0) {
            hint = 6;
            h.help("Nobody hails a <b>bus</b>, <b>truck</b> or police pickup. Find a rickshaw or CNG.", 4);
          }
          return false;
        }
        return !!v;
      },
    },
  ];

  FARE_LEGS.forEach((leg, i) => {
    const metres = leg.drive;
    let from: Berth = { ...leg.from, yaw: 0 };
    let to: Berth = { ...leg.to, yaw: 0 };
    const limit = fareTimeLimit(metres);
    const pickupText = `Fare ${i + 1}/${FARE_LEGS.length}: pick up the passenger at <em>${leg.fromName.en}</em> <span class="bn">(${leg.fromName.bn})</span>.`;
    steps.push(
      {
        enter: (h) => {
          h.objective(pickupText);
          // pull in at the kerb; the passenger is on the pavement beside it, flagging you down
          from = h.lane(leg.from);
          h.marker(from, 7, 0xffd23f);
          h.gps(from);
          const kerb = h.kerb(leg.from);
          pax = h.spawnCompanion(randomLook("civilian"));
          pax.root.position.set(kerb.x, 0, kerb.z);
          pax.root.rotation.y = kerb.yaw;
          pax.pose = "wave";
        },
        tick: (_dt, h) => {
          const v = h.playerVehicle;
          if (!v) {
            h.objective("Get back in your <em>ride</em>, the fare is waiting.");
            return false;
          }
          if (!TAXI_KINDS.includes(v.spec.kind)) return false;
          if (h.wantedLevel > 0) {
            h.objective("Lose the <span class='b'>police</span> before taking a fare.");
            return false;
          }
          h.objective(pickupText);
          if (near(h.playerPos, from, 8) && (v.physics?.speedKmh ?? 0) < 8) {
            h.companionBoard(pax!, v);
            ride = v;
            return true;
          }
          return false;
        },
      },
      {
        enter: (h) => {
          left = limit;
          startHealth = ride?.health ?? 1000;
          rough = false;
          fastFor = 0;
          complained = false;
          h.say("Passenger", leg.ask[0], leg.ask[1], 5);
          to = h.lane(leg.to);
          h.marker(to, 7, 0x4ff0ff);
          h.gps(to);
        },
        tick: (dt, h) => {
          left -= dt;
          h.timer(left);
          if (left <= 0) return { fail: "The passenger got out and walked." };
          if (!ride || ride.health <= 0) return { fail: "Your ride was wrecked." };
          if (h.playerVehicle !== ride) {
            h.objective("Get back in your <em>ride</em>, the passenger is waiting.");
            return false;
          }
          const kmh = ride.physics?.speedKmh ?? 0;
          if (ride.spec.kind !== "rickshaw" && kmh > ROUGH_SPEED) fastFor += dt;
          else fastFor = Math.max(0, fastFor - dt);
          if (!rough && (fastFor > 3 || startHealth - ride.health > ROUGH_DAMAGE)) rough = true;
          if (rough && !complained) {
            complained = true;
            h.say("Passenger", leg.rough[0], leg.rough[1], 4);
            h.help("The passenger is rattled: <b>no tip</b> on this fare.", 4);
          }
          if (h.wantedLevel > 0) {
            rough = true;
            h.objective("Lose the <span class='b'>police</span>, the passenger is terrified.");
            return false;
          }
          h.objective(`Drop the passenger at <em>${leg.toName.en}</em> <span class="bn">(${leg.toName.bn})</span>.`);
          if (near(h.playerPos, to, 8) && kmh < 8) {
            const fare = fareFor(metres);
            const tip = tipFor(!rough, left, limit);
            h.addMoney(fare + tip);
            h.sound("pickup");
            h.say("Passenger", leg.thanks[0], leg.thanks[1], 4);
            h.help(`Fare paid: <b>৳${fare.toLocaleString("en-IN")}</b>${tip ? ` + <b>৳${tip}</b> tip` : ""}`, 5);
            h.timer(null);
            if (pax) h.companionAlight(pax);
            pax = null;
            ride = null;
            return true;
          }
          return false;
        },
      },
    );
  });

  steps.push({
    enter: (h) => {
      h.marker(null);
      h.gps(null);
      h.objective(null);
      h.say("Bishal Bhai", "ভাড়ার টাকাও কম না, কী বলিস? যা, বিশ্রাম নে। আবার ডাকব।", "Not a bad living, is it? Go and rest. I'll call again.", 5);
    },
    tick: (_dt, _h, s) => s.t > 3,
  });

  return new Steps(steps, (h) => {
    if (pax) h.removeCompanion(pax);
    pax = null;
    ride = null;
  });
}

// ---------------------------------------------------------------------------------- 5. Hot pursuit
export const PURSUIT = {
  pickup: SPOTS.paltan,
  dropoff: SPOTS.sadarghat,
  startStars: 3,
  /**
   * Seconds before the response goes to four stars, if you haven't lost them. Losing them before that is
   * the clean getaway. Three stars take 66 s to lose without being seen once, so this leaves room for mistakes.
   */
  reinforceAfter: 120,
  cleanBonus: 10000,
  /** Metres by road from Paltan to Sadarghat. */
  drive: 3340,
  timeLimit: 900, // careful city driving averages about 6 m/s, and losing the police takes you off the direct road
};

const GETAWAY_KINDS: readonly string[] = ["sedan", "cng", "microbus"];

function hotPursuit(): MissionScript {
  let rafiq: Character | null = null;
  let car: VehicleEntity | null = null;
  let chase = 0;
  let left = PURSUIT.timeLimit;
  let reinforced = false;
  let lost = false; // shaken them off at least once
  let spooked = false;
  let hint = 0;

  return new Steps(
    [
      {
        enter: (h) => {
          h.titleCard("MISSION 5", "Hot Pursuit", "পুলিশের তাড়া");
          h.sound("phone");
          h.say("Bishal Bhai", "রফিক পল্টনে ব্যাগ নিয়া দাঁড়ায়া আছে। পুলিশ ওর পিছনে। তুলে নিয়া সদরঘাটে আন। জলদি!", "Rafiq is waiting in Paltan with the bag, and the police are on him. Pick him up and bring him to Sadarghat. Fast!", 7);
          h.objective("Get a <em>car</em> or <em>CNG</em>. Press <kbd>F</kbd> next to one. You need something fast.");
        },
        tick: (dt, h) => {
          const v = h.playerVehicle;
          if (v && !GETAWAY_KINDS.includes(v.spec.kind)) {
            hint -= dt;
            if (hint <= 0) {
              hint = 6;
              h.help("You will not outrun the police in a <b>rickshaw</b>, <b>bus</b> or <b>truck</b>.", 4);
            }
            return false;
          }
          return !!v;
        },
      },
      {
        enter: (h) => {
          h.objective("Pick up <span class='p'>Rafiq</span> in <em>Paltan</em>.");
          h.marker(PURSUIT.pickup, 7, 0xffd23f);
          h.gps(PURSUIT.pickup);
          const kerb = h.kerb(PURSUIT.pickup);
          rafiq = h.spawnCompanion(rafiqLook());
          rafiq.root.position.set(kerb.x, 0, kerb.z);
          rafiq.root.rotation.y = kerb.yaw;
          rafiq.pose = "wave";
        },
        tick: (_dt, h) => {
          const v = h.playerVehicle;
          if (!v) {
            h.objective("Get back in a <em>car</em>, Rafiq is waiting.");
            return false;
          }
          if (!GETAWAY_KINDS.includes(v.spec.kind)) return false;
          if (h.wantedLevel > 0) {
            h.objective("Lose the <span class='b'>police</span> before the pickup.");
            return false;
          }
          h.objective("Pick up <span class='p'>Rafiq</span> in <em>Paltan</em>.");
          if (near(h.playerPos, PURSUIT.pickup, 9) && (v.physics?.speedKmh ?? 0) < 10) {
            h.companionBoard(rafiq!, v);
            car = v;
            return true;
          }
          return false;
        },
      },
      {
        enter: (h) => {
          chase = 0;
          left = PURSUIT.timeLimit;
          reinforced = false;
          lost = false;
          spooked = false;
          h.setWanted(PURSUIT.startStars);
          h.sound("sting");
          h.say("Rafiq", "ভাই, ভাই! পিছনে দেখেন, পুলিশ! চালান, চালান!", "Brother, brother! Look behind you, police! Drive, drive!", 5);
          h.help("Three stars. Break line of sight and stay hidden until they cool. Lose them within <b>two minutes</b>, before more cars arrive.", 8);
          h.gps(PURSUIT.dropoff);
        },
        tick: (dt, h) => {
          chase += dt;
          left -= dt;
          h.timer(left);
          if (left <= 0) return { fail: "The launch left Sadarghat without you." };
          if (!car || car.health <= 0) return { fail: "The car was wrecked." };

          if (h.playerVehicle !== car) {
            h.objective("Get back in the <span class='y'>car</span>, Rafiq is inside.");
            h.marker({ x: car.position.x, z: car.position.z }, 4, 0xffd23f);
            return false;
          }
          if (h.wantedLevel > 0) {
            h.objective("Lose the <span class='b'>police</span>.");
            h.marker(null);
            if (!reinforced && !lost && chase > PURSUIT.reinforceAfter) {
              reinforced = true;
              h.setWanted(4);
              h.say("Rafiq", "আরও গাড়ি আসতেছে! আল্লাহ!", "More cars are coming! God help us!", 4);
            } else if (!spooked && chase > 15) {
              spooked = true;
              h.say("Rafiq", "ওদের সাইরেন শুনি! আরও জোরে, ভাই!", "I can hear their sirens! Faster, brother!", 4);
            }
            return false;
          }
          if (!lost) {
            lost = true;
            if (!reinforced) {
              h.addMoney(PURSUIT.cleanBonus);
              h.sound("pickup");
              h.help(`Clean getaway! <b>+৳${PURSUIT.cleanBonus.toLocaleString("en-IN")}</b> from Bishal bhai.`, 6);
            } else h.help("You lost them, but it took a while. No bonus. Now get to Sadarghat.", 5);
            h.say("Rafiq", "বাঁচলাম! এখন সদরঘাট চলেন।", "We're clear! Now Sadarghat.", 4);
          }
          h.objective("Take Rafiq to the <span class='p'>launch terminal</span> at <em>Sadarghat</em>.");
          h.marker(PURSUIT.dropoff, 8, 0xff5fa8);
          return near(h.playerPos, PURSUIT.dropoff, 9) && (car.physics?.speedKmh ?? 0) < 12;
        },
      },
      {
        enter: (h) => {
          h.marker(null);
          h.gps(null);
          h.objective(null);
          h.timer(null);
          h.say("Rafiq", "আপনারা না থাকলে আজ জেলে থাকতাম। বিশাল ভাইরে বইলেন, কাম হইয়া গেছে।", "Without you two I'd be in a cell tonight. Tell Bishal bhai it's done.", 5);
        },
        tick: (_dt, _h, s) => s.t > 3.5,
      },
    ],
    (h) => {
      if (rafiq) h.removeCompanion(rafiq);
      rafiq = null;
      car = null;
    },
  );
}

export const MISSIONS: MissionDef[] = [
  { id: "late", title: { en: "Running Late", bn: "দেরি কেন?" }, brief: "Meherin has been waiting at Shahbag for an hour. Grab any vehicle, pick her up, and get to the Hatirjheel hideout without bringing the police with you.", start: SPOTS.start, reward: 5000, create: runningLate },
  { id: "chanda", title: { en: "Protection Money", bn: "চাঁদার টাকা" }, brief: "Bishal bhai wants his monthly cut from three shops around New Market, Elephant Road and Hatirpool. Five minutes. Then lose whoever comes looking.", start: SPOTS.hideout, reward: 15000, create: protectionMoney },
  { id: "heist", title: { en: "The Big Heist", bn: "বিশাল ডাকাতি" }, brief: "The cash van outside Bishal Bank at Bangla Motor. Take it, shake off a four-star response, and stash it at the Dhanmondi garage.", start: SPOTS.hideout, reward: 250000, create: bigHeist },
  { id: "fare", title: { en: "Fare Trouble", bn: "ভাড়া নিয়ে ঝামেলা" }, brief: "The heat is on, so Bishal bhai wants you two to look ordinary. Take a rickshaw or CNG and run three fares across Hatirpool, Dhanmondi and Asad Gate. Smooth rides earn tips, rough ones don't.", start: SPOTS.hideout, reward: 6000, create: fareTrouble },
  { id: "pursuit", title: { en: "Hot Pursuit", bn: "পুলিশের তাড়া" }, brief: "Rafiq, Bishal bhai's courier, is cornered in Paltan with a bag the police want. Pick him up, shake a three-star chase that only gets heavier, and deliver him to the launch terminal at Sadarghat.", start: SPOTS.hideout, reward: 40000, create: hotPursuit },
  { id: "parcels", title: { en: "Handle With Care", bn: "সাবধানে ধরিস" }, brief: "Meherin has started a courier service. Carry glass bangles, wedding sweets and a suspicious radio from Moghbazar to Old Dhaka. The better they arrive, the more you're paid.", start: SPOTS.hideout, reward: 12000, create: LATE_MISSIONS.handleWithCare },
  { id: "gatelock", title: { en: "Gate Lock Service", bn: "গেটলক সার্ভিস" }, brief: "Bishal bhai's bus driver has run off. Drive the Science Lab to Gulistan service with your partner hanging off the door, stop at every shelter, stay on time and keep the passengers comfortable.", start: SPOTS.hideout, reward: 15000, create: LATE_MISSIONS.gateLock },
  { id: "turf", title: { en: "Whose Turf?", bn: "এলাকা কার?" }, brief: "Someone else has been collecting in Old Dhaka. Follow the trail from Bakshibazar to Kana Babu's gang at Naya Bazar, beat them in a street fight, and get the cash to Rafiq at Sadarghat.", start: SPOTS.hideout, reward: 35000, create: LATE_MISSIONS.whoseTurf },
  { id: "night", title: { en: "Night Shift", bn: "রাতের কাম" }, brief: "A black microbus is parked under guard in Dilkusha, and the next big job needs it. Slip past the guards at night, take it without raising the alarm, and bring it to the Dhanmondi garage in good condition.", start: SPOTS.hideout, reward: 60000, create: LATE_MISSIONS.nightShift },
];

/** The next story mission, or null if the story is finished. */
export function nextMission(done: string[]): MissionDef | null {
  return MISSIONS.find((m) => !done.includes(m.id)) ?? null;
}
