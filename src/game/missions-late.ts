import type { Character, Look } from "../entities/character";
import type { PropKind } from "../entities/props";
import type { VehicleEntity } from "../entities/vehicles";
import { rafiqLook } from "../entities/character";
import { SPOTS } from "../world/places";
import {
  blockedBy, ending, kmhOf, near, noticeRate, Ride, Steps, taka, Tipoff, TIPOFF_WARNING,
  type Berth, type MissionActor, type MissionHost, type MissionProp, type MissionScript, type Spot, type Step,
} from "./mission-kit";

/** The second half of the story. Customers, shopkeepers and gangs are invented; only the places are real. */

interface Named {
  en: string;
  bn: string;
}
const placeName = (n: Named): string => `<em>${n.en}</em> <span class="bn">(${n.bn})</span>`;

// ---------------------------------------------------------------------------------- 6. Handle with care
export interface Delivery {
  from: Spot;
  to: Spot;
  fromName: Named;
  toName: Named;
  /** Metres by road, obeying one-ways (checked against the road graph in the tests). */
  drive: number;
  item: PropKind;
  what: Named;
  /** Vehicle health that can be lost before it is ruined. An ordinary crash at 30 km/h costs about 200. */
  toughness: number;
  send: [string, string];
  thanks: [string, string];
  grumble: [string, string];
  ruined: string;
}

// Picked for open pavement well clear of junctions and flyovers. The tests check that nobody stands in a
// building or on any street.
const MOGHBAZAR = { x: 1096.2, z: -569.1 };
const SHANTINAGAR = { x: 1968.9, z: 323.9 };
/** How far down the pavement from the sender the parcel stands. */
export const PARCEL_GAP = 3;
const MOTIJHEEL = { x: 2966.3, z: 1732.7 };
const RAY_SAHEB = { x: 1929.7, z: 3357.1 };

export const DELIVERIES: readonly Delivery[] = [
  {
    from: MOGHBAZAR, to: SHANTINAGAR, drive: 1870, item: "bangles", toughness: 800,
    fromName: { en: "Moghbazar", bn: "মগবাজার" }, toName: { en: "Shantinagar", bn: "শান্তিনগর" },
    what: { en: "glass bangles", bn: "কাচের চুড়ি" },
    send: ["কাচের চুড়ি, ভাই। হাজার পিস। একটা ভাঙলে আমি ভাঙমু আপনারে।", "Glass bangles, brother. A thousand of them. Break one and I'll break you."],
    thanks: ["আহা, একটাও ভাঙে নাই! আপনে তো শিল্পী।", "Not one broken! You're an artist."],
    grumble: ["এইটা চুড়ি, না কাচের গুঁড়া?", "Is this bangles, or powdered glass?"],
    ruined: "A thousand bangles, a million pieces.",
  },
  {
    from: SHANTINAGAR, to: MOTIJHEEL, drive: 2130, item: "sweets", toughness: 950,
    fromName: { en: "Shantinagar", bn: "শান্তিনগর" }, toName: { en: "Motijheel", bn: "মতিঝিল" },
    what: { en: "wedding sweets", bn: "বিয়ার মিষ্টি" },
    send: ["বিয়ার মিষ্টি। বরপক্ষ আগেই রাগ। ঝোল যেন না পড়ে!", "Wedding sweets. The groom's family is already angry. Don't spill the syrup!"],
    thanks: ["মিষ্টি ঠিক আছে! বিয়াটা তাইলে হইতেছে।", "The sweets are fine! Then the wedding is on."],
    grumble: ["সব মিষ্টি এক বাক্সে আইসা পড়ছে! বরের মা দেখলে শেষ।", "They've all ended up in one box! If the groom's mother sees this, I'm finished."],
    ruined: "The sweets are soup. The wedding is off.",
  },
  {
    from: MOTIJHEEL, to: RAY_SAHEB, drive: 2800, item: "radio", toughness: 750,
    fromName: { en: "Motijheel", bn: "মতিঝিল" }, toName: { en: "Ray Saheb Bazar", bn: "রায় সাহেব বাজার" },
    what: { en: "an old radio", bn: "পুরান রেডিও" },
    send: ["দাদার আমলের রেডিও। বাজে না। তবু সাবধানে। কিছু জিগাইয়েন না।", "Grandfather's radio. It doesn't work. Still, be careful. And ask no questions."],
    thanks: ["রেডিওর ভিতরে যা ছিল, সব ঠিক আছে। আপনে কিছু দেখেন নাই।", "Everything inside the radio is fine. You saw nothing."],
    grumble: ["রেডিও ভাঙছে, সমস্যা নাই। ভিতরের জিনিস ভাঙছে, সমস্যা আছে।", "A broken radio is no problem. What was inside it being broken is a problem."],
    ruined: "Whatever was inside the radio is all over the road.",
  },
];

/**
 * Seconds allowed for a delivery: 18 km/h by road, plus time on foot at each end. Driving carefully at
 * 30 km/h averages about 21 in light traffic, and careful is the whole point.
 */
export function deliveryLimit(drive: number): number {
  return Math.round(90 + drive / 5);
}

/** Taka for a delivery: by distance and by the state it arrives in, with a bonus for a near-perfect one. */
export function deliveryPay(drive: number, condition: number): number {
  const base = 600 + drive * 1.2;
  return Math.round((base * condition + (condition >= 0.95 ? 1500 : 0)) / 10) * 10;
}

const COURIER_KINDS: readonly string[] = ["rickshaw", "cng", "sedan", "microbus", "motorbike", "easy_bike", "rickshaw_van"];

function handleWithCare(): MissionScript {
  const steps: Step[] = [
    {
      enter: (h) => {
        h.titleCard("MISSION 6", "Handle With Care", "সাবধানে ধরিস");
        h.sound("phone");
        h.say("Meherin", "নতুন ব্যবসা: পার্সেল। আইনত একদম ঠিকঠাক। ...মোটামুটি।", "New business: parcels. Completely legal. ...Mostly.", 5);
      },
      tick: (_dt, _h, s) => s.t > 1.5,
    },
  ];

  let parcel: MissionProp | null = null;
  let customer: MissionActor | null = null;
  let left = 0;
  let ride = new Ride(1);

  DELIVERIES.forEach((d, i) => {
    const job = `Delivery ${i + 1}/${DELIVERIES.length}`;
    let sender: MissionActor | null = null;
    let boxAt: Berth | null = null;
    let arrived = false;
    let warned = false;
    steps.push(
      {
        enter: (h) => {
          // from the second job on, this is the customer from the last one, still at the same spot
          const at = h.kerb(d.from);
          sender = customer && !customer.down && near(customer.pos, at, 1) ? customer : h.actor({ as: "civilian", at });
          customer = null;
          boxAt = h.kerb(d.from, PARCEL_GAP);
          parcel = h.prop(d.item);
          parcel.place(boxAt);
          h.marker(boxAt, 1.6, 0xffd23f);
          h.gps(boxAt);
        },
        tick: (_dt, h, s) => {
          if (sender!.down) return { fail: "You knocked out your own customer." };
          if (h.playerVehicle && near(h.playerPos, boxAt!, 25)) h.objective(`Park, get out and collect ${d.what.en}.`);
          else h.objective(`${job}: collect ${d.what.en} <span class="bn">(${d.what.bn})</span> in ${placeName(d.fromName)}.`);
          if (s.t < 2 || h.playerVehicle || !near(h.playerPos, boxAt!, 1.6)) return false; // let the last line finish
          if (h.wantedLevel > 0) {
            h.objective("Nobody hands a parcel to someone with the <span class='b'>police</span> behind them. Lose them.");
            return false;
          }
          parcel!.carry();
          h.sound("pickup");
          h.say("Customer", d.send[0], d.send[1], 5);
          sender!.leave();
          return true;
        },
      },
      {
        enter: (h) => {
          ride = new Ride(d.toughness);
          left = deliveryLimit(d.drive);
          arrived = false;
          warned = false;
          const at = h.kerb(d.to);
          customer = h.actor({ as: "civilian", at });
          h.marker(at, 1.6, 0x4ff0ff);
          h.gps(at);
          if (i === 0) h.help("Every crash and pothole damages the parcel. <b>Drive like it's your grandmother's.</b>", 7);
        },
        tick: (dt, h) => {
          left -= dt;
          h.timer(left);
          if (left <= 0) return { fail: "Too late. The customer bought another one." };
          if (customer!.down) return { fail: "You knocked out your own customer." };
          const v = h.playerVehicle;
          if (v && !COURIER_KINDS.includes(v.spec.kind)) {
            h.objective("That won't do. Use something light: a <em>rickshaw</em>, <em>CNG</em>, <em>bike</em>, <em>car</em> or <em>microbus</em>.");
            ride.update(null);
            return false;
          }
          parcel!.carry();
          const lost = ride.update(v);
          h.gauge(`${d.what.en[0].toUpperCase()}${d.what.en.slice(1)}`, ride.condition);
          if (ride.condition <= 0) return { fail: d.ruined };
          if (lost > 0.08 && !warned) {
            warned = true;
            h.say(h.who === "mushfiq" ? "Mushfiq" : "Meherin", "আওয়াজটা ভালো লাগলো না...", "I didn't like the sound of that...", 3);
          }
          if (!v && near(h.playerPos, customer!.pos, 2.2)) {
            if (h.wantedLevel > 0) {
              h.objective("The customer won't come near the <span class='b'>police</span>. Lose them.");
              return false;
            }
            const pay = deliveryPay(d.drive, ride.condition);
            const good = ride.condition >= 0.6;
            h.addMoney(pay);
            h.sound("pickup");
            h.say("Customer", ...(good ? d.thanks : d.grumble), 5);
            h.help(`Delivered at <b>${Math.round(ride.condition * 100)}%</b>: <b>${taka(pay)}</b>${ride.condition >= 0.95 ? " (perfect!)" : ""}`, 5);
            parcel!.remove();
            parcel = null;
            h.timer(null);
            h.gauge(null);
            return true;
          }
          const close = near(h.playerPos, customer!.pos, 25);
          if (close && !arrived) {
            arrived = true;
            if (v) h.help("Park and take it to the customer on foot.", 4);
          }
          h.objective(close && v ? "Park, get out and hand it over." : `${job}: take ${d.what.en} to ${placeName(d.toName)}.`);
          return false;
        },
      },
    );
  });

  steps.push(ending((h) => h.say("Meherin", "দেখলি? সৎ কামেও টাকা আছে। ...রেডিওর ভিতরে কী ছিল রে?", "See? There's money in honest work. ...What was in that radio?", 5)));
  return new Steps(steps);
}

// ---------------------------------------------------------------------------------- 7. Gate lock
export interface BusStop extends Named {
  /** The real OpenStreetMap stop, so the bay is beside the shelter the city draws there. */
  at: Spot;
  on: number;
  off: number;
  /** Metres by road from the stop before, the way the GPS takes you. */
  drive: number;
}

export const BUS_ROUTE: readonly BusStop[] = [
  // Chosen so a 10 m bus can drive it: no U-turns or narrow lanes, and clear of Kazi Nazrul Islam Avenue,
  // where the metro's piers stand in the traffic lanes. The tests check all three.
  { en: "Science Lab", bn: "সায়েন্স ল্যাব", at: { x: -951.1, z: 615.4 }, on: 4, off: 0, drive: 0 },
  { en: "Nilkhet", bn: "নীলক্ষেত", at: { x: -798, z: 1271.5 }, on: 3, off: 1, drive: 670 },
  { en: "Shahbag", bn: "শাহবাগ", at: { x: 245.7, z: 629.4 }, on: 3, off: 2, drive: 1450 },
  { en: "Press Club", bn: "প্রেস ক্লাব", at: { x: 1461.8, z: 1532.5 }, on: 2, off: 3, drive: 1740 },
  { en: "Gulistan", bn: "গুলিস্তান", at: { x: 2002.2, z: 2303.9 }, on: 0, off: 6, drive: 1300 },
];

const BUS_HALF_WIDTH = 1.25;
const BAY = 8; // how close the middle of the bus has to be to the bay
export const BUS_FARE = 120;
export const BUS_BONUS = 8000;

/** Seconds to the next stop on time: 16 km/h, which a Dhaka bus can only dream of. */
export function busLimit(drive: number): number {
  return Math.round(60 + drive / 4.5);
}

/** Taka collected at a stop: full fare when on time, half when late, and less for a rough ride. */
export function busTakings(passengers: number, comfort: number, late: boolean): number {
  return Math.round((passengers * BUS_FARE * (0.4 + 0.6 * comfort) * (late ? 0.5 : 1)) / 10) * 10;
}

function gateLock(): MissionScript {
  let bus: VehicleEntity | null = null;
  let helper: Character | null = null;
  const ride = new Ride(800);
  let aboard = 0;
  let total = 0;
  let onTime = true;

  const bayOf = (h: MissionHost, s: BusStop): Berth => h.lane(s.at, BUS_HALF_WIDTH);
  const queue = (h: MissionHost, s: BusStop): MissionActor[] =>
    Array.from({ length: s.on }, (_, i) => h.actor({ as: "civilian", at: h.kerb(s.at, (i - (s.on - 1) / 2) * 0.95) }));

  const steps: Step[] = [
    {
      enter: (h) => {
        h.titleCard("MISSION 7", "Gate Lock Service", "গেটলক সার্ভিস");
        h.sound("phone");
        h.say("Bishal Bhai", "আমার একটা বাসের ড্রাইভার পলাইছে। আজকে তোরা চালাবি। গেটলক, মানে মাঝপথে থামা নিষেধ।", "One of my bus drivers has run off, so today it's you two. It's a gate-lock service: no stopping between stops.", 7);
        bus = h.parkVehicle("bus", bayOf(h, BUS_ROUTE[0]));
      },
      tick: (_dt, h) => {
        if (!bus || bus.health <= 0) return { fail: "The bus was wrecked." };
        h.objective(`Get in the <span class='y'>bus</span> at ${placeName(BUS_ROUTE[0])}.`);
        h.marker(bus.position, 6, 0xffd23f);
        h.gps(bus.position);
        if (h.playerVehicle !== bus) return false;
        helper = h.spawnCompanion();
        h.companionHangOn(helper, bus);
        const name = h.who === "mushfiq" ? "Meherin" : "Mushfiq";
        h.say(name, "আমি হেল্পার! আসেন আসেন, শাহবাগ-গুলিস্তান! সিট খালি! (খালি নাই।)", "I'm the helper! Come on, Shahbag, Gulistan! Plenty of seats! (There aren't.)", 6);
        h.help("Pull in at each stop and <b>stop completely</b>. Crashes make the passengers angry.", 7);
        return true;
      },
    },
  ];

  BUS_ROUTE.forEach((stop, i) => {
    const last = i === BUS_ROUTE.length - 1;
    const limit = busLimit(stop.drive);
    let waiting: MissionActor[] = [];
    let bay: Berth | null = null;
    let left = 0;
    let late = false;
    let toLeave = 0;
    let gap = 0;
    let served = false;
    steps.push({
      enter: (h) => {
        bay = bayOf(h, stop);
        waiting = queue(h, stop);
        left = limit;
        late = false;
        toLeave = Math.min(stop.off, aboard);
        gap = 0;
        served = false;
        h.marker(bay, 6, 0x4ff0ff);
        h.gps(bay);
      },
      tick: (dt, h) => {
        if (!bus || bus.health <= 0) return { fail: "The bus was wrecked." };
        ride.update(bus);
        h.gauge("Comfort", ride.condition);
        if (ride.condition <= 0) return { fail: "The passengers have thrown you off your own bus." };
        waiting = waiting.filter((w) => !w.down);

        const stopped = h.playerVehicle === bus && kmhOf(bus) < 2.5 && near(bus.position, bay!, BAY);
        if (!served && i > 0) {
          left -= dt;
          h.timer(Math.max(0, left));
          if (left <= 0 && !late) {
            late = true;
            onTime = false;
            h.say("Passenger", "ওই ড্রাইভার! গেটলক না ছাই! হাইটা গেলেও আগে যাইতাম!", "Oi, driver! Gate-lock, my foot! I'd have got there faster walking!", 5);
            h.help("You're late: <b>half fare</b> at this stop.", 4);
          }
        }
        if (h.playerVehicle !== bus) {
          h.objective("Get back in the <span class='y'>bus</span>.");
          h.marker(bus.position, 6, 0xffd23f);
          return false;
        }
        h.marker(stopped ? null : bay, 6, 0x4ff0ff); // out of the way while people get on and off
        if (!stopped) {
          h.objective(served
            ? "Wait, people are still <em>getting on</em>! Stop in the bay."
            : near(bus.position, bay!, 30) ? "Pull into the bay and <em>stop</em>." : `Next stop ${i + 1}/${BUS_ROUTE.length}: ${placeName(stop)}`);
          return false;
        }
        if (h.wantedLevel > 0) {
          h.objective("Nobody gets on with the <span class='b'>police</span> behind you. Lose them.");
          return false;
        }

        const door = h.doorway(bus);
        if (!served) {
          served = true;
          h.timer(null);
          if (toLeave > 0) {
            const got = busTakings(toLeave, ride.condition, late);
            total += got;
            h.addMoney(got);
            h.sound("pickup");
            h.help(`${toLeave} off at ${stop.en}: <b>${taka(got)}</b>`, 4);
          }
        }
        // people get off first, one at a time, then the queue gets on
        gap -= dt;
        if (toLeave > 0) {
          h.objective(`<em>${stop.en}</em>: ${toLeave} getting off...`);
          if (gap <= 0) {
            gap = 0.8;
            toLeave--;
            aboard--;
            const kerb = h.kerb(door);
            h.actor({ as: "civilian", at: { ...door, yaw: kerb.yaw } }).leave(kerb);
          }
          return false;
        }
        if (waiting.length) {
          h.objective(`<em>${stop.en}</em>: ${waiting.length} getting on...`);
          // only the front of the queue heads for the door; the rest wait their turn
          if (gap <= 0 && waiting[0].walkTo(door, 2.2)) {
            gap = 0.35;
            waiting.shift()!.remove();
            aboard++;
          }
          return false;
        }
        if (!last && i > 0 && i % 2 === 1)
          h.say(h.who === "mushfiq" ? "Meherin" : "Mushfiq", "ডাবল! ডাবল! টান দেন ওস্তাদ!", "All aboard! Hit it, boss!", 3);
        return true;
      },
    });
  });

  steps.push(ending((h) => {
    if (helper) h.companionAlight(helper);
    helper = null;
    if (onTime && ride.condition >= 0.7) {
      h.addMoney(BUS_BONUS);
      total += BUS_BONUS;
      h.help(`On time and in one piece. A Dhaka first! Bonus <b>${taka(BUS_BONUS)}</b> (${taka(total)} in all)`, 7);
    } else h.help(`Fares collected: <b>${taka(total)}</b>`, 6);
    h.say("Bishal Bhai", "বাসে যাত্রী আছে, ভাড়াও আছে! তোরা তো ড্রাইভারের চাইতে ভালো। চাকরি লাগব?", "Passengers and fares! You're better than the driver. Want the job?", 5);
  }));
  return new Steps(steps, (h) => {
    if (helper) h.removeCompanion(helper);
    helper = null;
    bus = null;
  });
}

// ---------------------------------------------------------------------------------- 8. Whose turf?
export interface TurfShop extends Named {
  at: Spot;
  lines: [string, string];
  pays: number;
}

export const TURF_SHOPS: readonly TurfShop[] = [
  { en: "Bakshibazar", bn: "বকশীবাজার", at: { x: 261.8, z: 2418.3 }, pays: 6000,
    lines: ["আবার আপনেরা? আইচ্ছা, নেন। আমার চা-টা শেষ করতে দেন।", "You two again? Fine, take it. Just let me finish my tea."] },
  { en: "Chankharpul", bn: "চানখারপুল", at: { x: 734.1, z: 2246.1 }, pays: 0,
    lines: ["টাকা নাই! কানা বাবুর পোলাপান সব নিয়া গেছে! ওরা নয়াবাজার গেছে।", "There's nothing left! Kana Babu's boys took it all! They went to Naya Bazar."] },
];
export const TURF_AMBUSH = { en: "Naya Bazar", bn: "নয়াবাজার", at: { x: 1540.9, z: 3274.6 } };
export const GANG = { goons: 3, goonHp: 3, bossHp: 8, bag: 20000, fleeRange: 70 };

/** Kana ("one-eyed") Babu: the big one in white, with dark glasses and a red gamchha. */
const BOSS: Look = {
  skin: 0x8a5838, hair: 0x15110e, top: 0xf1ead8, bottom: "pants", bottomColor: 0xe4dcc6,
  height: 1.14, extras: ["sunglasses", "beard", "gamchha", "watch"],
};
/** His boys, in loud shirts, so you can tell who is who in a scrap. */
const GOONS: readonly Look[] = [0xe53935, 0xfdd835, 0x1e88e5].map((top, i) => ({
  skin: [0x9a6343, 0x7a4b30, 0xa87553][i], hair: 0x15110e, top, bottom: "pants", bottomColor: 0x3b4048,
  height: 1.02, extras: i === 1 ? ["beard"] : ["sunglasses"],
}));

function whoseTurf(): MissionScript {
  const steps: Step[] = [
    {
      enter: (h) => {
        h.titleCard("MISSION 8", "Whose Turf?", "এলাকা কার?");
        h.sound("phone");
        h.say("Bishal Bhai", "পুরান ঢাকায় দোকান তুলতে যা। শুনি কানা বাবু নাকি আমার এলাকায় হাত দিছে।", "Go and collect in Old Dhaka. I hear Kana Babu has been putting his hands on my turf.", 7);
      },
      tick: (_dt, _h, s) => s.t > 1.5,
    },
  ];

  TURF_SHOPS.forEach((shop, i) => {
    let keeper: MissionActor | null = null;
    let hold = 0;
    steps.push({
      enter: (h) => {
        const at = h.kerb(shop.at);
        keeper = h.actor({ as: "civilian", at });
        hold = 0;
        h.marker(at, 2.2, 0xffd23f);
        h.gps(at);
      },
      tick: (dt, h) => {
        if (keeper!.down) return { fail: "You knocked out the shopkeeper. Now nobody pays." };
        h.objective(`Talk to the shopkeeper in ${placeName(shop)} · ${i + 1}/${TURF_SHOPS.length} · on foot`);
        if (h.playerVehicle || !near(h.playerPos, keeper!.pos, 2.4)) {
          hold = 0;
          return false;
        }
        hold += dt;
        if (hold < 1.2) return false;
        h.say("Shopkeeper", shop.lines[0], shop.lines[1], 5);
        if (shop.pays) {
          h.addMoney(shop.pays);
          h.sound("pickup");
        }
        return true;
      },
    });
  });

  let gang: MissionActor[] = [];
  let ground: Berth | null = null;
  let bag: MissionProp | null = null;
  let bagAt: Spot = { x: 0, z: 0 };
  let rafiq: MissionActor | null = null;
  let tipoff = new Tipoff(TIPOFF_WARNING, 2);
  const hits = GANG.goons + 1;

  steps.push(
    {
      enter: (h) => {
        ground = h.kerb(TURF_AMBUSH.at);
        h.marker(ground, 5, 0xe2382c);
        h.gps(ground);
        // the boss in front, his boys spread along the pavement behind him
        gang = Array.from({ length: hits }, (_, i) =>
          h.actor({ as: i === 0 ? BOSS : GOONS[i - 1], at: h.kerb(TURF_AMBUSH.at, i === 0 ? 0 : (i % 2 ? 1 : -1) * (1.2 + i * 0.5)), hp: i === 0 ? GANG.bossHp : GANG.goonHp }));
      },
      tick: (_dt, h) => {
        h.objective(`Find <span class='b'>Kana Babu</span> in ${placeName(TURF_AMBUSH)}.`);
        // running them all down on the way in is one way to settle it
        return gang.every((g) => g.down) || near(h.playerPos, ground!, h.playerVehicle ? 14 : 9);
      },
    },
    {
      enter: (h) => {
        h.marker(null);
        h.gps(null);
        for (const g of gang) g.fight();
        h.sound("sting");
        h.say("Kana Babu", "বিশালের চামচা! এই এলাকা এখন আমার। ধর ওরে!", "Bishal's little helper! This turf is mine now. Get them!", 5);
        h.help(`${h.playerVehicle ? "Get out and fight." : "Fight!"} <b>Left click</b> (gamepad <kbd>X</kbd>) to punch. Back off when they swing, then hit back.`, 8);
      },
      tick: (_dt, h) => {
        const up = gang.filter((g) => !g.down);
        h.gauge("Kana Babu's gang", up.length / hits);
        if (up.length === 0) {
          const boss = gang[0];
          bagAt = { x: boss.pos.x, z: boss.pos.z };
          return true;
        }
        if (!near(h.playerPos, ground!, GANG.fleeRange)) return { fail: "You ran. Now all of Old Dhaka knows whose turf it is." };
        h.objective(h.playerVehicle
          ? `Get out and <span class='y'>beat Kana Babu's gang</span>: ${up.length} left.`
          : `<span class='y'>Beat Kana Babu's gang</span>: ${up.length} left.`);
        return false;
      },
    },
    {
      enter: (h) => {
        h.gauge(null);
        bag = h.prop("cashbag");
        bag.place(bagAt);
        h.marker(bagAt, 1.6, 0x6fbf73);
        h.say(h.who === "mushfiq" ? "Mushfiq" : "Meherin", "কানা বাবু, এইবার চোখ খুলছে?", "Eyes open now, Kana Babu?", 4);
      },
      tick: (_dt, h, s) => {
        h.objective("Pick up the <span class='y'>bag of cash</span>.");
        if (s.t < 1.5 || h.playerVehicle || !near(h.playerPos, bagAt, 1.6)) return false;
        bag!.carry();
        h.addMoney(GANG.bag);
        h.sound("pickup");
        return true;
      },
    },
    {
      enter: (h) => {
        tipoff = new Tipoff(TIPOFF_WARNING, 2);
        h.say("Passer-by", "পুলিশ আইতাছে! পলান!", "The police are coming! Run!", 4);
        const at = h.kerb(SPOTS.sadarghat);
        rafiq = h.actor({ as: rafiqLook(), at });
        h.marker(at, 2.4, 0xff5fa8);
        h.gps(at);
      },
      tick: (_dt, h, s) => {
        bag!.carry();
        // somebody has called the thana: a few seconds to get back to a ride before the sirens arrive
        if (!tipoff.update(h, s.t)) {
          h.objective(h.playerVehicle ? "Drive! The <span class='b'>police</span> are on their way." : "Get back to a <span class='y'>ride</span> before the <span class='b'>police</span> get here.");
          return false;
        }
        if (rafiq!.down) return { fail: "You knocked out Rafiq. Bishal bhai is not amused." };
        if (h.wantedLevel > 0) {
          h.objective("Lose the <span class='b'>police</span>, then meet Rafiq at <em>Sadarghat</em>.");
          return false;
        }
        h.objective("Take the cash to <span class='p'>Rafiq</span> at <em>Sadarghat</em> · on foot");
        if (h.playerVehicle || !near(h.playerPos, rafiq!.pos, 2.4)) return false;
        bag!.remove();
        bag = null;
        return true;
      },
    },
    ending((h) => h.say("Rafiq", "লঞ্চে উঠাইয়া দিমু। আর কানা বাবু? হাসপাতালে বইসা এখন দুই চোখেই তারা দেখতেছে।", "I'll put it on the launch. As for Kana Babu, he's in hospital, seeing stars with both eyes.", 5)),
  );
  return new Steps(steps);
}

// ---------------------------------------------------------------------------------- 9. Night shift
export const NIGHT = {
  /** Where the van is parked: Toynbee Road, by the Dilkusha offices. */
  van: { x: 2901.1, z: 2046.4 },
  garage: SPOTS.garage,
  hour: 23.5,
  /** Metres by road from the van to the garage. */
  drive: 5660,
  timeLimit: 1080,
  sight: { range: 13, half: 0.62 },
  ghostBonus: 25000,
  cleanBonus: 10000,
  cleanAt: 0.8,
};

function nightShift(): MissionScript {
  let van: VehicleEntity | null = null;
  let guards: MissionActor[] = [];
  let suspicion = 0;
  let raised = false;
  let hinted = false;
  let left = NIGHT.timeLimit;
  const load = new Ride(800);

  const raise = (h: MissionHost): void => {
    raised = true;
    h.gauge(null);
    h.setWanted(3);
    h.sound("sting");
    for (const g of guards) g.fight();
    h.say("Guard", "ওই! কে? চোর! চোর!", "Hey! Who's there? Thief! Thief!", 4);
    h.help("The alarm is up: <b>no ghost bonus</b>. Get the van out anyway.", 6);
  };

  return new Steps(
    [
      {
        enter: (h) => {
          h.titleCard("MISSION 9", "Night Shift", "রাতের কাম");
          h.setClock(NIGHT.hour, "11:30 PM · রাত সাড়ে এগারোটা", 0.2);
          h.sound("phone");
          h.say("Bishal Bhai", "দিলকুশায় একটা কালো মাইক্রোবাস আছে। ওইটা ছাড়া বড় কামটা হইব না। কেউ যেন টের না পায়।", "There's a black microbus in Dilkusha. Without it, the big job is off. Nobody must notice a thing.", 7);
          const berth = h.lane(NIGHT.van, 0.92);
          van = h.parkVehicle("microbus", berth, 0x0c0c0f);
          // one guard walks the length of the van along the pavement; the other stands watch, looking around
          const a = h.kerb(NIGHT.van, -9), b = h.kerb(NIGHT.van, 6);
          guards = [
            h.actor({ as: "guard", at: a, patrol: [b, a], sight: NIGHT.sight }),
            h.actor({ as: "guard", at: h.kerb(NIGHT.van, 11), sweep: 1.3, sight: NIGHT.sight }),
          ];
        },
        tick: (_dt, h) => {
          if (!van || van.health <= 0) return { fail: "The van was destroyed." };
          h.objective("Go to the <span class='y'>black microbus</span> in <em>Dilkusha</em> <span class='bn'>(দিলকুশা)</span>.");
          h.marker(van.position, 2.4, 0xffd23f);
          h.gps(van.position);
          if (h.wantedLevel > 0) {
            h.objective("Lose the <span class='b'>police</span> before you go near the van.");
            return false;
          }
          return near(h.playerPos, van.position, 45);
        },
      },
      {
        enter: (h) => {
          h.help("Stay out of the guards' <b>light cones</b>. Sneak up from behind and one punch will drop a guard, but <b>don't let the other one see</b>.", 10);
        },
        tick: (dt, h) => {
          if (!van || van.health <= 0) return { fail: "The van was destroyed." };
          const mine = h.playerVehicle === van;
          if (!raised) {
            const body = { x: van.position.x, z: van.position.z, yaw: van.yaw, halfW: van.spec.halfExtents[0], halfL: van.spec.halfExtents[2] };
            let rate = 0;
            const bodies = guards.filter((g) => g.down).map((g) => g.pos);
            for (const g of guards) {
              if (g.down) continue;
              // a passing car is nothing unusual; someone on foot, the van moving, or a colleague on the ground is
              const targets: Spot[] = [...bodies];
              if (mine || !h.playerVehicle) targets.push(h.playerPos);
              let seen = 0;
              for (const p of targets) {
                const r = noticeRate({ x: g.pos.x, z: g.pos.z, yaw: g.yaw }, p, NIGHT.sight.range, NIGHT.sight.half);
                // buildings hide you, and so does crouching behind the van (until you're driving it)
                if (r > seen && h.canSee(g.pos, p) && (mine || !blockedBy(g.pos, p, body))) seen = r;
              }
              rate = Math.max(rate, seen);
              g.alert = seen > 0 ? Math.max(suspicion, 0.25) : suspicion * 0.5;
            }
            suspicion = rate > 0 ? Math.min(1, suspicion + rate * dt) : Math.max(0, suspicion - dt * 0.35);
            h.gauge(suspicion > 0 ? "Suspicion" : "Unseen", suspicion, "bad");
            if (suspicion > 0.35 && !hinted) {
              hinted = true;
              h.help("They've noticed something. Get out of the cone!", 3);
            }
            // driving off under a guard's nose needs no second look
            if (suspicion >= 1 || (mine && rate > 0)) raise(h);
          }
          if (mine) return true;
          h.marker(van.position, 2.4, 0xffd23f);
          h.objective(raised ? "Get in the <span class='y'>van</span> and go!" : "Get in the <span class='y'>van</span> without being seen.");
          return false;
        },
      },
      {
        enter: (h) => {
          left = NIGHT.timeLimit;
          load.update(van);
          h.gauge(null);
          if (!raised) h.say(h.who === "mushfiq" ? "Mushfiq" : "Meherin", "চাবি লাগানোই ছিল! আস্তে... আস্তে...", "The keys were in it! Easy... easy...", 4);
        },
        tick: (dt, h) => {
          if (!van || van.health <= 0) return { fail: "The van was destroyed." };
          left -= dt;
          h.timer(left);
          if (left <= 0) return { fail: "The garage has closed for the night." };
          load.update(van);
          h.gauge("Van", load.condition);
          if (load.condition <= 0) return { fail: "The van is too wrecked for the job." };
          if (h.playerVehicle !== van) {
            h.objective("Get back in the <span class='y'>van</span>.");
            h.marker(van.position, 2.4, 0xffd23f);
            return false;
          }
          h.gps(NIGHT.garage);
          h.marker(NIGHT.garage, 7, 0xff5fa8);
          if (h.wantedLevel > 0) {
            raised = true; // whatever set them off, it wasn't a clean job
            h.objective("Lose the <span class='b'>police</span> before you go to the garage.");
            return false;
          }
          h.objective("Take the van to the <em>garage</em> by <em>Dhanmondi Lake</em>.");
          return near(h.playerPos, NIGHT.garage, 8) && kmhOf(van) < 10;
        },
      },
      ending((h) => {
        const clean = load.condition >= NIGHT.cleanAt;
        const bonus = (raised ? 0 : NIGHT.ghostBonus) + (clean ? NIGHT.cleanBonus : 0);
        if (bonus) {
          h.addMoney(bonus);
          h.help([!raised && `Ghost: <b>+${taka(NIGHT.ghostBonus)}</b>`, clean && `Clean van: <b>+${taka(NIGHT.cleanBonus)}</b>`].filter(Boolean).join(" · "), 7);
        }
        if (raised) h.say("Bishal Bhai", "গাড়ি আসছে, লগে আওয়াজও আসছে। যাক। এইবার আসল কাম।", "The van's here, and so is the noise. Never mind. Now for the real job.", 5);
        else h.say("Bishal Bhai", "কেউ কিছু টেরই পায় নাই! সাবাশ। এইবার আসল কাম।", "Nobody noticed a thing! Well done. Now for the real job.", 5);
      }),
    ],
    () => {
      guards = [];
      van = null;
    },
  );
}

export const LATE_MISSIONS = {
  handleWithCare, gateLock, whoseTurf, nightShift,
};
