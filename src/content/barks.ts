/** Street dialogue. Bangla as people actually talk it, with English subtitles.
 *  Lines with a `clean` variant are swapped when the profanity filter is on. */
export type BarkKind =
  | "hit"
  | "nearMiss"
  | "carjack"
  | "police"
  | "busHelper"
  | "rickshaw"
  | "punched"
  | "witness"
  | "mushfiqCrash"
  | "meherinCrash"
  | "honked";

export interface Line {
  bn: string;
  en: string;
  clean?: { bn: string; en: string };
}

export const BARKS: Record<BarkKind, Line[]> = {
  hit: [
    { bn: "এই! চোখে দেখস না?", en: "Hey! Are you blind?" },
    { bn: "হারামজাদা! থাম!", en: "You bastard! Stop!", clean: { bn: "এই! থামেন!", en: "Hey! Stop!" } },
    { bn: "কুত্তার বাচ্চা, মাইরা ফালাইলি!", en: "Son of a dog, you nearly killed me!", clean: { bn: "ভাই, মাইরা ফালাইলেন!", en: "Brother, you nearly killed me!" } },
    { bn: "তোর বাপের রাস্তা নাকি?", en: "Is this your father's road?" },
    { bn: "ধুর বাল! আমার পা গেল!", en: "Damn it! My leg!", clean: { bn: "উফ! আমার পা গেল!", en: "Ow! My leg!" } },
  ],
  nearMiss: [
    { bn: "আস্তে চালা, মরবি নাকি?", en: "Slow down, you want to die?" },
    { bn: "মামা, মাথা খারাপ নাকি?", en: "Mama, have you lost your mind?" },
    { bn: "শালা, গাড়ি চালাস না রকেট?", en: "Bloody hell, is that a car or a rocket?", clean: { bn: "ভাই, গাড়ি না রকেট?", en: "Brother, is that a car or a rocket?" } },
    { bn: "হর্ন দিয়া কী লাভ, ব্রেক দে!", en: "What's the horn for? Use the brake!" },
  ],
  carjack: [
    { bn: "আমার গাড়ি! চোর! চোর!", en: "My car! Thief! Thief!" },
    { bn: "ধর! ধর! ছিনতাইকারী!", en: "Get him! Get him! Mugger!" },
    { bn: "খানকির পোলা, গাড়ি ফেরত দে!", en: "Son of a whore, give my car back!", clean: { bn: "বদমাইশ, গাড়ি ফেরত দে!", en: "Scoundrel, give my car back!" } },
  ],
  police: [
    { bn: "থাম! পুলিশ!", en: "Stop! Police!" },
    { bn: "গাড়ি সাইড কর!", en: "Pull over!" },
    { bn: "ওই মিয়া, থামেন কইলাম!", en: "Hey mister, I said stop!" },
    { bn: "হাত উপরে! নড়বি না!", en: "Hands up! Don't move!" },
  ],
  busHelper: [
    { bn: "গুলিস্তান! গুলিস্তান! খালি গাড়ি!", en: "Gulistan! Gulistan! Empty bus!" },
    { bn: "ওস্তাদ, বাঁয়ে প্লাস্টিক!", en: "Boss, watch the left!" },
    { bn: "আস্তে লেডিস! আস্তে!", en: "Easy, ladies boarding! Easy!" },
    { bn: "ফার্মগেট, মিরপুর, ডাইরেক্ট!", en: "Farmgate, Mirpur, direct!" },
  ],
  rickshaw: [
    { bn: "মামা, যাইবেন? পঞ্চাশ টাকা।", en: "Mama, going somewhere? Fifty taka." },
    { bn: "জ্যামে আটকাইলে ভাড়া বেশি।", en: "Stuck in a jam costs extra." },
    { bn: "সরেন, সরেন! রিকশা আসতেছে!", en: "Move, move! Rickshaw coming!" },
    { bn: "কোন দিকে যাবেন, ভাই?", en: "Where are you headed, brother?" },
    { bn: "গলি দিয়া গেলে আগে পৌঁছাইবেন।", en: "We'll get there sooner through the alleys." },
  ],
  punched: [
    { bn: "আল্লাহ গো! মাইরা ফালাইলো!", en: "Oh God! He's killing me!" },
    { bn: "মার খাওয়ার শখ হইছে তোর?", en: "You itching for a beating?" },
    { bn: "শুয়োরের বাচ্চা!", en: "Son of a pig!", clean: { bn: "বেয়াদব!", en: "You disrespectful lout!" } },
  ],
  witness: [
    { bn: "পুলিশ! পুলিশ ডাকো!", en: "Police! Call the police!" },
    { bn: "ভিডিও কর, ভিডিও কর!", en: "Film it, film it!" },
    { bn: "দেশটা গেল রে!", en: "This country's gone to the dogs!" },
    { bn: "ভাই, ঠিক আছেন? পানি দেই?", en: "Brother, are you okay? Shall I get you some water?" },
    { bn: "ওই গাড়িটার নম্বরটা লিখে রাখেন!", en: "Write down that car's number!" },
  ],
  mushfiqCrash: [
    { bn: "ধুর!", en: "Damn!" },
    { bn: "এইটা রাস্তা না গর্ত?", en: "Is this a road or a pothole?" },
    { bn: "মাদার...! আস্তে!", en: "Mother...! Easy!", clean: { bn: "আল্লাহ! আস্তে!", en: "God! Easy!" } },
  ],
  meherinCrash: [
    { bn: "উফ, আল্লাহ!", en: "Ugh, God!" },
    { bn: "কে লাইসেন্স দিছে এদের?", en: "Who gave these people licences?" },
    { bn: "বাল, গাড়িটা গেল!", en: "Shit, there goes the car!", clean: { bn: "ধুর, গাড়িটা গেল!", en: "Damn, there goes the car!" } },
  ],
  honked: [
    { bn: "হর্ন দেস ক্যান? উইড়া যামু?", en: "Why are you honking? Should I fly?" },
    { bn: "জ্যাম তো আমি বানাই নাই!", en: "I didn't make the traffic jam!" },
    { bn: "সামনের গাড়ি নড়লে আমিও নড়মু!", en: "I'll move when the car in front does!" },
    { bn: "হর্ন বাজাইলে রাস্তা ফাঁকা হয় না!", en: "Honking doesn't clear the road!" },
  ],
};

export function pickBark(kind: BarkKind, filter: boolean, rnd: () => number = Math.random): { bn: string; en: string } {
  const list = BARKS[kind];
  const line = list[Math.floor(rnd() * list.length) % list.length];
  if (filter && line.clean) return line.clean;
  return { bn: line.bn, en: line.en };
}
