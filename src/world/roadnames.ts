/**
 * Tidies the street names baked from OpenStreetMap, once at load, before anything reads them
 * (see issue #32). OSM is the source of truth and fixing a name there fixes it for everyone; this only
 * smooths over the patterns that make the HUD street name flicker or read wrong while driving:
 *
 *  - one name per road: "A;B;C" keeps "A";
 *  - a Bangla-only name goes in `bn` (the game shows `n` as the English line), and "English (বাংলা)"
 *    is split into the two, and a Bangla-only piece takes the English name of a nearby piece with the same
 *    Bangla name ("কাকরাইল রোড" next to "Kakrail Road" / "কাকরাইল রোড");
 *  - "Rd" / "Ave" spelled out, numbered roads written one way ("Road No.5", "Road No-5", "Road-5",
 *    "Rd 5" all become "Road 5"), spaces round hyphens dropped, lower-case words capitalised;
 *  - spellings that differ only by case, punctuation, a doubled letter or an "h" ("Kalsi" / "Kalshi",
 *    "Bazar" / "Bazaar") take the most common one among pieces that lie near each other;
 *  - a short unnamed piece in the middle of a named road (both ends meet that road, same road class)
 *    takes its name, so the name doesn't drop out halfway along.
 */

export interface NamedRoad {
  t: string;
  n: string;
  bn: string;
  p: number[];
  e?: number[];
}

const BANGLA = /[ঀ-৿]/;
const LATIN = /[A-Za-z]/;
/** Words left lower-case when a name is capitalised (not as the first word). */
const SMALL = new Set(["of", "the", "and", "to", "into", "in", "on", "at", "for", "by", "er"]);
/** Longest unnamed run that can be filled in from the road on both sides of it. */
export const MAX_GAP = 800;
/** Pieces with near-identical spellings are treated as one street when they lie this close. */
const NEAR = 300;

/** Tidy one name pair. Pure: the same input always gives the same output. */
export function tidyName(n: string, bn: string): { n: string; bn: string } {
  n = (n ?? "").split(";")[0].replace(/\s+/g, " ").trim();
  bn = (bn ?? "").trim();
  if (BANGLA.test(n)) {
    // "Sipahibagh Road (সিপাহীবাগ রোড)": English outside, Bangla in brackets
    const m = n.match(/^([^()]*?)\s*\(([^()]*)\)\s*$/);
    if (m && LATIN.test(m[1]) && !BANGLA.test(m[1]) && BANGLA.test(m[2]) && !LATIN.test(m[2])) {
      n = m[1].trim();
      bn ||= m[2].trim();
    } else if (!LATIN.test(n.replace(/\([^)]*\)/g, ""))) {
      // a Bangla name (any Latin only inside brackets, like "(14 no.)"): it belongs in bn
      bn ||= n;
      n = "";
    }
  }
  if (!n) return { n, bn };
  n = n
    .replace(/\s*-\s*(?=\S)/g, (s, i: number) => (i === 0 ? s : "-")) // "Azimpur- Lalbagh" -> "Azimpur-Lalbagh"
    .replace(/\bRd\b\.?/gi, "Road")
    .replace(/\bAve\b\.?$/i, "Avenue")
    // numbered roads: "Road No. 5", "Road No-5", "Road no 5", "Road-5", "Road. 8" -> "Road 5"
    .replace(/\bRoad\b\.?\s*(?:No\b\.?)?\s*[-.:]?\s*(\d+[A-Za-z]?\d*(?:\/\d+[A-Za-z]?)?)$/i, (_, d: string) => `Road ${d.toUpperCase()}`)
    .replace(/\s+/g, " ")
    .trim();
  // capitalise lower-case words ("zinjira Beribadh Road", "Hatirjheel link road"); inside hyphenated words
  // only when the whole name was lower-case ("dogair-singboard road"), so "Shatti-il-ma" stays as written
  const lower = n === n.toLowerCase();
  n = n
    .split(" ")
    .map((w, i) => (/^[a-z]/.test(w) && (i === 0 || !SMALL.has(w)) ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ")
    .replace(/-([a-z])/g, (s, c: string) => (lower ? "-" + c.toUpperCase() : s));
  return { n, bn };
}

/** Spelling key: case, punctuation, doubled letters and "h" don't count. Digits always do. */
export function spellingKey(n: string): string {
  return n
    .toLowerCase()
    .replace(/[^a-z0-9\u0980-\u09FF]/g, "")
    .replace(/h/g, "")
    .replace(/([a-z])\1+/g, "$1");
}

const roadLength = (p: number[]): number => {
  let L = 0;
  for (let i = 2; i < p.length; i += 2) L += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]);
  return L;
};

interface Box { x0: number; z0: number; x1: number; z1: number }
const boxOf = (p: number[]): Box => {
  const b = { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity };
  for (let i = 0; i < p.length; i += 2) {
    b.x0 = Math.min(b.x0, p[i]); b.x1 = Math.max(b.x1, p[i]);
    b.z0 = Math.min(b.z0, p[i + 1]); b.z1 = Math.max(b.z1, p[i + 1]);
  }
  return b;
};
const boxGap = (a: Box, b: Box): number =>
  Math.hypot(Math.max(0, a.x0 - b.x1, b.x0 - a.x1), Math.max(0, a.z0 - b.z1, b.z0 - a.z1));

/** Variant spellings of one street, near each other, all take the spelling with the most road length. */
function unifySpellings<R extends NamedRoad>(roads: R[], len: number[]): void {
  const groups = new Map<string, number[]>();
  roads.forEach((r, i) => {
    if (!r.n) return;
    const k = spellingKey(r.n);
    let g = groups.get(k);
    if (!g) groups.set(k, (g = []));
    g.push(i);
  });
  for (const g of groups.values()) {
    if (new Set(g.map((i) => roads[i].n)).size < 2) continue;
    // cluster the pieces that lie within NEAR of each other (union-find)
    const boxes = g.map((i) => boxOf(roads[i].p));
    const up = g.map((_, j) => j);
    const find = (j: number): number => (up[j] === j ? j : (up[j] = find(up[j])));
    for (let a = 0; a < g.length; a++)
      for (let b = a + 1; b < g.length; b++) if (boxGap(boxes[a], boxes[b]) < NEAR) up[find(a)] = find(b);
    const clusters = new Map<number, number[]>();
    g.forEach((i, j) => {
      const c = find(j);
      let l = clusters.get(c);
      if (!l) clusters.set(c, (l = []));
      l.push(i);
    });
    for (const c of clusters.values()) {
      const total = new Map<string, number>();
      for (const i of c) total.set(roads[i].n, (total.get(roads[i].n) ?? 0) + len[i]);
      if (total.size < 2) continue;
      const best = [...total].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
      const bn = c.map((i) => roads[i].bn).find(Boolean) ?? "";
      for (const i of c) {
        roads[i].n = best;
        roads[i].bn ||= bn;
      }
    }
  }
}

/** A Bangla-only piece takes the English name of a nearby piece that has the same Bangla name. */
function borrowEnglish<R extends NamedRoad>(roads: R[]): void {
  const byBn = new Map<string, number[]>();
  roads.forEach((r, i) => {
    if (!r.n || !r.bn) return;
    let l = byBn.get(r.bn);
    if (!l) byBn.set(r.bn, (l = []));
    l.push(i);
  });
  for (const r of roads) {
    if (r.n || !r.bn) continue;
    const box = boxOf(r.p);
    let best = "", d = NEAR;
    for (const j of byBn.get(r.bn) ?? []) {
      const g = boxGap(box, boxOf(roads[j].p));
      if (g < d) [best, d] = [roads[j].n, g];
    }
    if (best) r.n = best;
  }
}

/** Endpoint key, shared by position and deck level like the road graph's nodes. */
const endKey = (r: NamedRoad, last: boolean): string => {
  const i = last ? r.p.length - 2 : 0;
  const y = r.e ? r.e[last ? r.e.length - 1 : 0] : 0;
  return `${Math.round(r.p[i] * 2)},${Math.round(r.p[i + 1] * 2)},${Math.round(y / 3)}`;
};

/** A short unnamed run with the same named road at both ends, and the same road class, takes its name. */
function fillGaps<R extends NamedRoad>(roads: R[], len: number[]): number {
  const at = new Map<string, number[]>();
  const ends = roads.map((r, i) => {
    const k = [endKey(r, false), endKey(r, true)];
    for (const key of k) {
      let l = at.get(key);
      if (!l) at.set(key, (l = []));
      l.push(i);
    }
    return k;
  });
  const seen = new Uint8Array(roads.length);
  let filled = 0;
  roads.forEach((r0, i0) => {
    if (r0.n || r0.bn || seen[i0] || r0.t === "service") return;
    const run: number[] = [];
    const stack = [i0];
    seen[i0] = 1;
    let L = 0;
    // name -> the run ends (endpoint keys) where a road of that name carries on, and its Bangla name
    const named = new Map<string, { keys: Set<string>; bn: string }>();
    while (stack.length) {
      const i = stack.pop()!;
      run.push(i);
      L += len[i];
      for (const key of ends[i])
        for (const j of at.get(key)!) {
          if (j === i || roads[j].t !== r0.t) continue;
          if (roads[j].n) {
            let m = named.get(roads[j].n);
            if (!m) named.set(roads[j].n, (m = { keys: new Set(), bn: "" }));
            m.keys.add(key);
            m.bn ||= roads[j].bn;
          } else if (!roads[j].bn && !seen[j]) {
            seen[j] = 1;
            stack.push(j);
          }
        }
    }
    // exactly one road meets the run at two or more of its ends (a cross street at one end doesn't count)
    const through = [...named].filter(([, m]) => m.keys.size >= 2);
    if (L > MAX_GAP || through.length !== 1) return;
    const [n, { bn }] = through[0];
    for (const i of run) {
      roads[i].n = n;
      roads[i].bn = bn;
    }
    filled += run.length;
  });
  return filled;
}

/** Tidy every road's name in place. Returns the roads for chaining. */
export function tidyRoadNames<R extends NamedRoad>(roads: R[]): R[] {
  for (const r of roads) {
    const t = tidyName(r.n, r.bn);
    r.n = t.n;
    r.bn = t.bn;
  }
  borrowEnglish(roads);
  const len = roads.map((r) => roadLength(r.p));
  unifySpellings(roads, len);
  fillGaps(roads, len);
  return roads;
}
