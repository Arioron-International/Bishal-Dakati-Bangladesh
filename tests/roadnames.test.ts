import { describe, expect, it } from "vitest";
import rawIndex from "../public/world/dhaka/index.json";
import { MAX_GAP, spellingKey, tidyName, tidyRoadNames, type NamedRoad } from "../src/world/roadnames";

const road = (n: string, p: number[], t = "primary", bn = ""): NamedRoad => ({ t, n, bn, p });

describe("tidyName", () => {
  it.each([
    ["Road No. 5", "Road 5"],
    ["Road No.5", "Road 5"],
    ["Road No-5", "Road 5"],
    ["Road no 5", "Road 5"],
    ["Road-5", "Road 5"],
    ["Rd 5", "Road 5"],
    ["Road. 8", "Road 8"],
    ["road-7", "Road 7"],
    ["Road No 37a", "Road 37A"],
    ["Road No:6", "Road 6"],
    ["Road-4/1", "Road 4/1"],
    ["N Block Road No 47A2", "N Block Road 47A2"],
    ["Road-15 and 16", "Road-15 and 16"],
    ["M Block Road No-24", "M Block Road 24"],
    ["Mirpur road-14", "Mirpur Road 14"],
    ["Hazi Badsha Mia Rd", "Hazi Badsha Mia Road"],
    ["Bir Uttam Rafiqul Islam Ave", "Bir Uttam Rafiqul Islam Avenue"],
    ["Azimpur- Lalbagh road", "Azimpur-Lalbagh Road"],
    ["Dhaka - Demra Highway", "Dhaka-Demra Highway"],
    ["zinjira Beribadh Rd", "Zinjira Beribadh Road"],
    ["dogair-singboard road", "Dogair-Singboard Road"],
    ["Shatti-il-ma Mosque Road", "Shatti-il-ma Mosque Road"],
    ["Lead into the Market", "Lead into the Market"],
    ["Nizambagh Main Road;Monir Chairman Goli;Chairman Goli", "Nizambagh Main Road"],
    ["  Kalshi   Road ", "Kalshi Road"],
    ["Road 22", "Road 22"],
    ["Dhaka–Cumilla Highway", "Dhaka–Cumilla Highway"],
  ])("%s -> %s", (n, want) => {
    expect(tidyName(n, "").n).toBe(want);
  });

  it("moves a Bangla-only name into bn", () => {
    expect(tidyName("কাকরাইল রোড", "")).toEqual({ n: "", bn: "কাকরাইল রোড" });
    expect(tidyName("উদয়ন স্কুল রোড (14 no.)", "")).toEqual({ n: "", bn: "উদয়ন স্কুল রোড (14 no.)" });
    // an existing name:bn wins
    expect(tidyName("কাকরাইল রোড", "কাকরাইল সড়ক")).toEqual({ n: "", bn: "কাকরাইল সড়ক" });
  });

  it("splits 'English (বাংলা)' into the two", () => {
    expect(tidyName("Sipahibagh Road (সিপাহীবাগ রোড)", "")).toEqual({ n: "Sipahibagh Road", bn: "সিপাহীবাগ রোড" });
  });

  it("is idempotent", () => {
    for (const n of ["Road No. 5", "dogair-singboard road", "Sipahibagh Road (সিপাহীবাগ রোড)", "কাকরাইল রোড", "Hatirjheel link road"]) {
      const once = tidyName(n, "");
      expect(tidyName(once.n, once.bn)).toEqual(once);
    }
  });
});

describe("spellingKey", () => {
  it("ignores case, punctuation, doubled letters and h, but not digits or Bangla", () => {
    expect(spellingKey("Kalsi Road")).toBe(spellingKey("Kalshi Road"));
    expect(spellingKey("Bazaar Road")).toBe(spellingKey("Bazar Road"));
    expect(spellingKey("Dhaka-Mymensingh, Highway")).toBe(spellingKey("Dhaka-Mymensingh Highway"));
    expect(spellingKey("Road 1")).not.toBe(spellingKey("Road 11"));
    expect(spellingKey("বউ বাজার Part of Paikpara")).not.toBe(spellingKey("Part of Paikpara"));
  });
});

describe("tidyRoadNames", () => {
  it("names a short unnamed piece between two pieces of the same road", () => {
    const rs = [road("Outer Circular Road", [0, 0, 100, 0], "primary", "আউটার সার্কুলার রোড"), road("", [100, 0, 300, 0]), road("Outer Circular Road", [300, 0, 400, 0])];
    tidyRoadNames(rs);
    expect(rs[1]).toMatchObject({ n: "Outer Circular Road", bn: "আউটার সার্কুলার রোড" });
  });

  it("fills a gap of several pieces, even with a cross street at one end", () => {
    const rs = [
      road("A Road", [0, 0, 100, 0]), road("", [100, 0, 200, 0]), road("", [200, 0, 300, 0]), road("A Road", [300, 0, 400, 0]),
      road("B Road", [200, 0, 200, 100]), // crosses in the middle of the gap
      road("C Road", [100, 0, 100, -100]), // and at one end
    ];
    tidyRoadNames(rs);
    expect(rs[1].n).toBe("A Road");
    expect(rs[2].n).toBe("A Road");
    expect(rs[4].n).toBe("B Road");
  });

  it("leaves a gap alone when the ends differ, the road class differs, or it is too long", () => {
    const ends = [road("A Road", [0, 0, 100, 0]), road("", [100, 0, 200, 0]), road("B Road", [200, 0, 300, 0])];
    const cls = [road("A Road", [0, 0, 100, 0]), road("", [100, 0, 200, 0], "residential"), road("A Road", [200, 0, 300, 0])];
    const long = [road("A Road", [0, 0, 100, 0]), road("", [100, 0, 100 + MAX_GAP + 50, 0]), road("A Road", [100 + MAX_GAP + 50, 0, 1100 + MAX_GAP, 0])];
    const svc = [road("A Road", [0, 0, 100, 0], "service"), road("", [100, 0, 200, 0], "service"), road("A Road", [200, 0, 300, 0], "service")];
    for (const rs of [ends, cls, long, svc]) expect(tidyRoadNames(rs)[1].n).toBe("");
  });

  it("gives near-identical spellings of one street its main spelling, but not a far-off namesake", () => {
    const rs = [road("Kalshi Road", [0, 0, 500, 0]), road("Kalsi Road", [500, 0, 600, 0]), road("Kalsi Road", [5000, 0, 5100, 0])];
    tidyRoadNames(rs);
    expect(rs.map((r) => r.n)).toEqual(["Kalshi Road", "Kalshi Road", "Kalsi Road"]);
  });

  it("gives a Bangla-only piece the English name of the same road next to it", () => {
    const rs = [road("Kakrail Road", [0, 0, 100, 0], "primary", "কাকরাইল রোড"), road("কাকরাইল রোড", [100, 0, 200, 0]), road("কাকরাইল রোড", [9000, 0, 9100, 0])];
    tidyRoadNames(rs);
    expect(rs[1]).toMatchObject({ n: "Kakrail Road", bn: "কাকরাইল রোড" });
    expect(rs[2]).toMatchObject({ n: "", bn: "কাকরাইল রোড" }); // too far to be the same road
  });
});

describe("the baked Dhaka roads", () => {
  const src = (rawIndex as unknown as { roads: NamedRoad[] }).roads;
  const roads = tidyRoadNames(structuredClone(src));
  const KX = Math.cos((23.744 * Math.PI) / 180) * 111320;
  const at = (lat: number, lon: number) => [(lon - 90.393) * KX, -(lat - 23.744) * 110540] as const;
  const near = (lat: number, lon: number, t: string) => {
    const [x, z] = at(lat, lon);
    return roads.filter((r) => r.t === t && r.p.some((_, k) => k % 2 === 0 && Math.hypot(r.p[k] - x, r.p[k + 1] - z) < 120));
  };

  it("no road loses its name, and no English name is Bangla-only any more", () => {
    src.forEach((o, i) => {
      if (o.n || o.bn) expect(roads[i].n || roads[i].bn).toBeTruthy();
      expect(/[ঀ-৿]/.test(roads[i].n) && !/[A-Za-z]/.test(roads[i].n)).toBe(false);
    });
  });

  it("fills the known gaps in Outer Circular Road and Chitta Ranjan Avenue (#32)", () => {
    expect(near(23.74685, 90.41043, "primary").every((r) => r.n === "Outer Circular Road" || r.n === "DIT Road")).toBe(true);
    expect(near(23.70936, 90.41273, "secondary").filter((r) => !r.n)).toEqual([]);
  });

  it("names Kakrail Road in English and Bangla", () => {
    const k = near(23.7375, 90.40536, "primary").filter((r) => r.bn === "কাকরাইল রোড");
    expect(k.length).toBeGreaterThan(1);
    for (const r of k) expect(r.n).toBe("Kakrail Road");
  });

  it("writes numbered roads one way", () => {
    // a single numbered road (not a list like "Road-15 and 16" or "Road No. 1, Kolwala Para")
    const odd = roads.filter((r) => /\bRoad\s*(No\b|[-.:]\s*\d)/i.test(r.n) && /\d[A-Za-z]?$/.test(r.n) && !/,|&| and /.test(r.n));
    expect(odd.map((r) => r.n)).toEqual([]);
  });
});
