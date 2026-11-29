import * as THREE from "three";
import type { VehicleKind } from "../physics/vehicle";
import type { VehicleEntity } from "../entities/vehicles";
import type { Character } from "../entities/character";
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
  spawnCompanion(): Character;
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

export const MISSIONS: MissionDef[] = [
  { id: "late", title: { en: "Running Late", bn: "দেরি কেন?" }, brief: "Meherin has been waiting at Shahbag for an hour. Grab any vehicle, pick her up, and get to the Hatirjheel hideout without bringing the police with you.", start: SPOTS.start, reward: 5000, create: runningLate },
  { id: "chanda", title: { en: "Protection Money", bn: "চাঁদার টাকা" }, brief: "Bishal bhai wants his monthly cut from three shops around New Market, Elephant Road and Hatirpool. Five minutes. Then lose whoever comes looking.", start: SPOTS.hideout, reward: 15000, create: protectionMoney },
  { id: "heist", title: { en: "The Big Heist", bn: "বিশাল ডাকাতি" }, brief: "The cash van outside Bishal Bank at Bangla Motor. Take it, shake off a four-star response, and stash it at the Dhanmondi garage.", start: SPOTS.hideout, reward: 250000, create: bigHeist },
];

/** The next story mission, or null if the story is finished. */
export function nextMission(done: string[]): MissionDef | null {
  return MISSIONS.find((m) => !done.includes(m.id)) ?? null;
}
