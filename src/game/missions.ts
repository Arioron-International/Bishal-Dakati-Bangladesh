import * as THREE from "three";
import type { VehicleKind } from "../physics/vehicle";
import type { VehicleEntity } from "../entities/vehicles";
import { rafiqLook, randomLook, type Character, type Look } from "../entities/character";
import { SPOTS } from "../world/places";

/** What a mission may do to the world. Implemented by Game. */
export interface MissionHost {
  readonly playerPos: THREE.Vector3;
  readonly playerVehicle: VehicleEntity | null;
  readonly wantedLevel: number;
  readonly who: "mushfiq" | "meherin";
  setWanted(level: number): void;
  say(who: string, bn: string, en: string, secs?: number): void;
  help(html: string, secs?: number): void;
  objective(html: string | null): void;
  marker(p: { x: number; z: number } | null, radius?: number, color?: number): void;
  gps(p: { x: number; z: number } | null): void;
  timer(secs: number | null): void;
  spawnVehicle(kind: VehicleKind, x: number, z: number, yaw: number, tint?: number): VehicleEntity;
  /** A passenger on foot. Without a look it is the other protagonist. */
  spawnCompanion(look?: Look): Character;
  companionBoard(c: Character, v: VehicleEntity): void;
  removeCompanion(c: Character): void;
  addMoney(n: number): void;
  sound(kind: "phone" | "pickup" | "sting"): void;
  titleCard(t1: string, t2: string, t3: string): void;
}

export interface MissionDef {
  id: string;
  title: { en: string; bn: string };
  brief: string;
  start: { x: number; z: number };
  reward: number;
  create(): MissionScript;
}

export interface MissionScript {
  /** returns "running" | "passed" | a failure reason */
  update(dt: number, h: MissionHost): "running" | "passed" | { fail: string };
  dispose(h: MissionHost): void;
}

const near = (p: THREE.Vector3, q: { x: number; z: number }, r: number) => Math.hypot(p.x - q.x, p.z - q.z) < r;

/** Small helper for scripting steps in order. */
class Steps implements MissionScript {
  private i = 0;
  private entered = false;
  t = 0;
  constructor(private readonly steps: { enter?: (h: MissionHost) => void; tick: (dt: number, h: MissionHost, s: Steps) => boolean | { fail: string } }[], private readonly cleanup: (h: MissionHost) => void) {}

  update(dt: number, h: MissionHost): "running" | "passed" | { fail: string } {
    if (this.i >= this.steps.length) return "passed";
    const s = this.steps[this.i];
    if (!this.entered) {
      this.entered = true;
      this.t = 0;
      s.enter?.(h);
    }
    this.t += dt;
    const r = s.tick(dt, h, this);
    if (typeof r === "object") return r;
    if (r) {
      this.i++;
      this.entered = false;
    }
    return this.i >= this.steps.length ? "passed" : "running";
  }

  dispose(h: MissionHost): void {
    h.marker(null);
    h.gps(null);
    h.timer(null);
    h.objective(null);
    this.cleanup(h);
  }
}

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
function protectionMoney(): MissionScript {
  const stops = [
    { ...SPOTS.newMarket, en: "New Market", bn: "নিউ মার্কেট" },
    { ...SPOTS.elephantRoad, en: "Elephant Road", bn: "এলিফ্যান্ট রোড" },
    { ...SPOTS.hatirpool, en: "Hatirpool", bn: "হাতিরপুল" },
  ];
  let k = 0;
  let left = 300;
  let hold = 0;
  return new Steps(
    [
      {
        enter: (h) => {
          h.titleCard("MISSION 2", "Protection Money", "চাঁদার টাকা");
          h.sound("phone");
          h.say("Bishal Bhai", "তিন দোকান থেকে টাকা তুলবি। পাঁচ মিনিট। দেরি করলে তোরাই টাকা দিবি।", "Collect from three shops. Five minutes. Late, and you'll be paying me.", 6);
          k = 0;
          left = 300;
        },
        tick: (dt, h) => {
          left -= dt;
          h.timer(left);
          if (left <= 0) return { fail: "Too slow. Bishal bhai is not amused." };
          const s = stops[k];
          h.marker(s, 3.5, 0xffd23f);
          h.gps(s);
          h.objective(`Collect the money at <em>${s.en}</em> <span class="bn">(${s.bn})</span> — ${k}/3 · on foot`);
          if (near(h.playerPos, s, 3.5) && !h.playerVehicle) {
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
          h.setWanted(2);
          h.say("Meherin", "ধুর! কেউ পুলিশরে ফোন দিছে। পালা!", "Damn! Someone called the cops. Run!", 4);
          h.marker(null);
          h.gps(null);
        },
        tick: (_dt, h) => {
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
function bigHeist(): MissionScript {
  let van: VehicleEntity | null = null;
  return new Steps(
    [
      {
        enter: (h) => {
          h.titleCard("MISSION 3", "The Big Heist", "বিশাল ডাকাতি");
          h.say("Meherin", "ক্যাশ ভ্যান ব্যাংকের সামনে দাঁড়ায়। গার্ড চা খাইতে গেলে আমরা নিমু।", "The cash van parks outside the bank. When the guard goes for tea, we take it.", 6);
          const yaw = Math.random() * Math.PI * 2;
          van = h.spawnVehicle("microbus", SPOTS.bank.x + 4, SPOTS.bank.z + 3, yaw, 0x2b4a7a);
          van.health = 1600;
          h.objective("Go to <em>Bishal Bank</em> at <em>Bangla Motor</em> and steal the <span class='y'>cash van</span>.");
          h.marker({ x: van.position.x, z: van.position.z }, 4, 0xffd23f);
          h.gps(SPOTS.bank);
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
type Spot = { x: number; z: number };

export interface FareLeg {
  from: Spot;
  to: Spot;
  fromName: { en: string; bn: string };
  toName: { en: string; bn: string };
  ask: [string, string];
  thanks: [string, string];
  rough: [string, string];
}

export const FARE_LEGS: readonly FareLeg[] = [
  {
    from: SPOTS.hatirpool, to: SPOTS.elephantRoad,
    fromName: { en: "Hatirpool", bn: "হাতিরপুল" }, toName: { en: "Elephant Road", bn: "এলিফ্যান্ট রোড" },
    ask: ["ভাই, এলিফ্যান্ট রোড যাবেন? জলদি, ক্লাসের দেরি হইয়া গেছে।", "Brother, Elephant Road? Quick, I'm late for class."],
    thanks: ["ঠিক আছে ভাই, এই নেন ভাড়া।", "Good, here's your fare."],
    rough: ["আরে ভাই, আস্তে! আমার বইপত্র পইড়া যাইব!", "Hey, easy! My books will fly out!"],
  },
  {
    from: SPOTS.elephantRoad, to: SPOTS.garage,
    fromName: { en: "Elephant Road", bn: "এলিফ্যান্ট রোড" }, toName: { en: "Dhanmondi Lake", bn: "ধানমন্ডি লেক" },
    ask: ["ধানমন্ডি লেক চলেন। মিটারে যাইবেন কিন্তু।", "Dhanmondi Lake, please. And by the meter."],
    thanks: ["লেকের হাওয়া খাইয়া আসি। আপনারে ধইন্যবাদ।", "Time for some lake breeze. Thanks."],
    rough: ["এইভাবে চালায় নাকি? আমি অসুস্থ মানুষ!", "Is that how you drive? I'm not a well man!"],
  },
  {
    from: SPOTS.garage, to: SPOTS.farmgate,
    fromName: { en: "Dhanmondi Lake", bn: "ধানমন্ডি লেক" }, toName: { en: "Farmgate", bn: "ফার্মগেট" },
    ask: ["ফার্মগেট! ছয়টার বাস ধরতে হইব। পারবেন?", "Farmgate! I have a six o'clock bus to catch. Can you do it?"],
    thanks: ["বাস পাইয়া গেলাম! এই নেন, বাকিটা রাখেন।", "Made the bus! Here, keep the change."],
    rough: ["ভাই, বাসে উঠার আগে মরতে চাই না!", "Brother, I'd like to live to see the bus!"],
  },
];

const dist2 = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** Seconds a passenger will wait for a leg: generous for a rickshaw, tight for a bad driver. */
export function fareTimeLimit(metres: number): number {
  return Math.round(45 + metres * 0.18);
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

const TAXI_KINDS: readonly string[] = ["rickshaw", "cng", "easy_bike", "sedan", "microbus"];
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

  const steps: ConstructorParameters<typeof Steps>[0] = [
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
    const metres = dist2(leg.from, leg.to);
    const limit = fareTimeLimit(metres);
    const pickupText = `Fare ${i + 1}/${FARE_LEGS.length}: pick up the passenger at <em>${leg.fromName.en}</em> <span class="bn">(${leg.fromName.bn})</span>.`;
    steps.push(
      {
        enter: (h) => {
          h.objective(pickupText);
          h.marker(leg.from, 7, 0xffd23f);
          h.gps(leg.from);
          pax = h.spawnCompanion(randomLook("civilian"));
          pax.root.position.set(leg.from.x, 0, leg.from.z);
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
          if (near(h.playerPos, leg.from, 9) && (v.physics?.speedKmh ?? 0) < 8) {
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
          h.marker(leg.to, 7, 0x4ff0ff);
          h.gps(leg.to);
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
          if (near(h.playerPos, leg.to, 9) && kmh < 8) {
            const fare = fareFor(metres);
            const tip = tipFor(!rough, left, limit);
            h.addMoney(fare + tip);
            h.sound("pickup");
            h.say("Passenger", leg.thanks[0], leg.thanks[1], 4);
            h.help(`Fare paid: <b>৳${fare.toLocaleString("en-IN")}</b>${tip ? ` + <b>৳${tip}</b> tip` : ""}`, 5);
            h.timer(null);
            if (pax) h.removeCompanion(pax);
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
  reinforceAfter: 40, // seconds, then the response goes to four stars if you are still being hunted
  cleanWithin: 100, // lose the police this fast for the bonus
  cleanBonus: 10000,
  timeLimit: 300,
};

const GETAWAY_KINDS: readonly string[] = ["sedan", "cng", "microbus"];

function hotPursuit(): MissionScript {
  let rafiq: Character | null = null;
  let car: VehicleEntity | null = null;
  let chase = 0;
  let left = PURSUIT.timeLimit;
  let reinforced = false;
  let bonusPaid = false;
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
          rafiq = h.spawnCompanion(rafiqLook());
          rafiq.root.position.set(PURSUIT.pickup.x, 0, PURSUIT.pickup.z);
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
          bonusPaid = false;
          spooked = false;
          h.setWanted(PURSUIT.startStars);
          h.sound("sting");
          h.say("Rafiq", "ভাই, ভাই! পিছনে দেখেন, পুলিশ! চালান, চালান!", "Brother, brother! Look behind you, police! Drive, drive!", 5);
          h.help("Three stars. Break line of sight and stay hidden until the stars cool. The longer you take, the heavier the response.", 8);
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
            if (!reinforced && chase > PURSUIT.reinforceAfter) {
              reinforced = true;
              h.setWanted(4);
              h.say("Rafiq", "আরও গাড়ি আসতেছে! আল্লাহ!", "More cars are coming! God help us!", 4);
            } else if (!spooked && chase > 15) {
              spooked = true;
              h.say("Rafiq", "ওদের সাইরেন শুনি! আরও জোরে, ভাই!", "I can hear their sirens! Faster, brother!", 4);
            }
            return false;
          }
          if (!bonusPaid) {
            bonusPaid = true;
            if (chase <= PURSUIT.cleanWithin) {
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
  { id: "fare", title: { en: "Fare Trouble", bn: "ভাড়া নিয়ে ঝামেলা" }, brief: "The heat is on, so Bishal bhai wants you two to look ordinary. Take a rickshaw or CNG and run three fares across Hatirpool, Dhanmondi and Farmgate. Smooth rides earn tips, rough ones don't.", start: SPOTS.hideout, reward: 6000, create: fareTrouble },
  { id: "pursuit", title: { en: "Hot Pursuit", bn: "পুলিশের তাড়া" }, brief: "Rafiq, Bishal bhai's courier, is cornered in Paltan with a bag the police want. Pick him up, shake a three-star chase that only gets heavier, and deliver him to the launch terminal at Sadarghat.", start: SPOTS.hideout, reward: 40000, create: hotPursuit },
];

/** The next story mission, or null if the story is finished. */
export function nextMission(done: string[]): MissionDef | null {
  return MISSIONS.find((m) => !done.includes(m.id)) ?? null;
}
