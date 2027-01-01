/** Road network graph built from baked OSM roads. Pure logic, no rendering. */
export interface RoadIn {
  t: string;
  w: number;
  n: string;
  bn: string;
  o: number;
  p: number[];
  /** 1 on bridges and flyovers. */
  b?: number;
  /** Height above ground per point, for elevated roads (tools/osm-bake.mjs). */
  e?: number[];
}

export interface GNode {
  id: number;
  x: number;
  z: number;
  /** Height above ground (flyovers). */
  y: number;
  out: number[];
  major: boolean;
}

export interface GEdge {
  id: number;
  a: number;
  b: number;
  len: number;
  road: number;
  dx: number; // unit direction
  dz: number;
  width: number;
  speed: number; // m/s typical
  /** Part of a flyover or ramp above street level; pedestrians stay off it. */
  elev: boolean;
}

const SPEED: Record<string, number> = {
  motorway: 20, trunk: 16, primary: 14, secondary: 12, tertiary: 10, unclassified: 8,
  residential: 7, living_street: 5, service: 5,
};
export const MAJOR_TYPES = new Set([
  "motorway", "trunk", "primary", "secondary", "tertiary",
  "motorway_link", "trunk_link", "primary_link", "secondary_link", "tertiary_link",
]);

export interface EdgeHit {
  edge: GEdge;
  t: number; // distance from a along edge
  dist: number;
  x: number;
  z: number;
  y: number;
}

/** Edges people can walk along (not up on flyovers). */
export const walkable = (e: GEdge): boolean => !e.elev;

const CELL = 40;

/** Decks at least this high above the ground stand on piers (see elevatedDeck in city.ts). */
export const PIER_MIN_HEIGHT = 2.6;
export const ROAD_DECK = 1.1;
export const RAIL_DECK = 1.6;

/** A flyover or viaduct: its centre line, and its height at each point where it is raised. */
export interface RaisedLine {
  p: number[];
  e?: number[];
}

export class RoadGraph {
  readonly nodes: GNode[] = [];
  readonly edges: GEdge[] = [];
  private readonly keyMap = new Map<string, number>();
  private readonly grid = new Map<string, number[]>();
  /** Neighbour lists that ignore one-way restrictions (police, GPS on foot). */
  private readonly undirected: { to: number; len: number; elev: boolean }[][] = [];
  /** Streets with a row of piers standing in the carriageway. */
  private readonly piered = new Set<number>();

  constructor(readonly roads: RoadIn[], rails: readonly RaisedLine[] = []) {
    roads.forEach((r, ri) => {
      const major = MAJOR_TYPES.has(r.t);
      let prev = -1;
      for (let i = 0; i < r.p.length; i += 2) {
        const n = this.nodeAt(r.p[i], r.p[i + 1], r.e ? r.e[i / 2] : 0);
        if (major) this.nodes[n].major = true;
        if (prev >= 0 && prev !== n) {
          this.addEdge(prev, n, ri, r);
          if (!r.o) this.addEdge(n, prev, ri, r);
        }
        prev = n;
      }
    });
    for (const n of this.nodes) this.undirected[n.id] = [];
    for (const e of this.edges) {
      this.undirected[e.a].push({ to: e.b, len: e.len, elev: e.elev });
      this.undirected[e.b].push({ to: e.a, len: e.len, elev: e.elev });
    }
    const along = new Map<number, number>();
    for (const r of roads) this.countPiers(r, ROAD_DECK, along);
    for (const r of rails) this.countPiers(r, RAIL_DECK, along);
    // a line crossing overhead only touches a street; one running along it leaves piers all the way down
    for (const [id, metres] of along) if (this.edges[id].len > 12 && metres > this.edges[id].len * 0.4) this.piered.add(id);
  }

  /** Adds up how many metres of a raised line run inside each ground-level street. */
  private countPiers(line: RaisedLine, deck: number, along: Map<number, number>): void {
    const { p, e: h } = line, STEP = 4;
    for (let i = 0; h && i + 3 < p.length; i += 2) {
      const len = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]);
      for (let s = 0; s < len; s += STEP) {
        const f = s / len;
        if (h[i / 2] + (h[i / 2 + 1] - h[i / 2]) * f - deck <= PIER_MIN_HEIGHT) continue;
        const x = p[i] + (p[i + 2] - p[i]) * f, z = p[i + 1] + (p[i + 3] - p[i + 1]) * f;
        for (const id of this.grid.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []) {
          const e = this.edges[id], A = this.nodes[e.a];
          if (e.elev) continue;
          const t = Math.max(0, Math.min(e.len, (x - A.x) * e.dx + (z - A.z) * e.dz));
          if (Math.hypot(x - A.x - e.dx * t, z - A.z - e.dz * t) < e.width / 2) along.set(id, (along.get(id) ?? 0) + Math.min(STEP, len - s));
        }
      }
    }
  }

  /** Nodes are shared by position and deck level, so a flyover never joins the road under it. */
  private nodeAt(x: number, z: number, y: number): number {
    const k = `${Math.round(x * 2)},${Math.round(z * 2)},${Math.round(y / 3)}`;
    let id = this.keyMap.get(k);
    if (id === undefined) {
      id = this.nodes.length;
      this.nodes.push({ id, x, z, y, out: [], major: false });
      this.keyMap.set(k, id);
    }
    return id;
  }

  private addEdge(a: number, b: number, road: number, r: RoadIn): void {
    const A = this.nodes[a];
    const B = this.nodes[b];
    const len = Math.hypot(B.x - A.x, B.z - A.z);
    if (len < 0.01) return;
    const e: GEdge = {
      id: this.edges.length, a, b, len, road,
      dx: (B.x - A.x) / len, dz: (B.z - A.z) / len,
      width: r.w, speed: SPEED[r.t] ?? 8,
      elev: Math.max(A.y, B.y) > 0.5,
    };
    this.edges.push(e);
    A.out.push(e.id);
    const steps = Math.max(1, Math.ceil(len / (CELL / 2)));
    const seen = new Set<string>();
    for (let s = 0; s <= steps; s++) {
      const x = A.x + (B.x - A.x) * (s / steps);
      const z = A.z + (B.z - A.z) * (s / steps);
      const k = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
      if (seen.has(k)) continue;
      seen.add(k);
      let list = this.grid.get(k);
      if (!list) this.grid.set(k, (list = []));
      list.push(e.id);
    }
  }

  /** Closest edge to a point, optionally filtered. Searches up to `rings` cells out. */
  nearestEdge(x: number, z: number, filter?: (e: GEdge) => boolean, rings = 3): EdgeHit | null {
    const cx = Math.floor(x / CELL);
    const cz = Math.floor(z / CELL);
    let best = null as EdgeHit | null;
    for (let r = 0; r <= rings; r++) {
      for (let i = -r; i <= r; i++) {
        for (let j = -r; j <= r; j++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
          const list = this.grid.get(`${cx + i},${cz + j}`);
          if (!list) continue;
          for (const id of list) {
            const e = this.edges[id];
            if (filter && !filter(e)) continue;
            const A = this.nodes[e.a];
            const t = Math.max(0, Math.min(e.len, (x - A.x) * e.dx + (z - A.z) * e.dz));
            const px = A.x + e.dx * t;
            const pz = A.z + e.dz * t;
            const d = Math.hypot(x - px, z - pz);
            if (!best || d < best.dist) best = { edge: e, t, dist: d, x: px, z: pz, y: this.heightOn(e, t) };
          }
        }
      }
      if (best && best.dist < r * CELL) break;
    }
    return best;
  }

  /**
   * Where to turn off the road for a spot beside it, when a route ends at junction `node`: the closest point to
   * the spot on a street out of that junction. Heading straight from the junction would cut across whatever
   * stands on the corner. Null when the spot is on one of those streets, or the junction is the closest point.
   */
  leaveRoadFor(node: number, x: number, z: number): { x: number; z: number } | null {
    const N = this.nodes[node];
    const cx = Math.floor(N.x / CELL), cz = Math.floor(N.z / CELL);
    let best: { x: number; z: number; d: number } | null = null;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const id of this.grid.get(`${cx + i},${cz + j}`) ?? []) {
          const e = this.edges[id];
          if (e.elev || (e.a !== node && e.b !== node)) continue;
          const A = this.nodes[e.a];
          const t = Math.max(0, Math.min(e.len, (x - A.x) * e.dx + (z - A.z) * e.dz));
          const px = A.x + e.dx * t, pz = A.z + e.dz * t;
          const d = Math.hypot(x - px, z - pz);
          if (d <= e.width / 2) return null;
          if (!best || d < best.d) best = { x: px, z: pz, d };
        }
    if (!best || Math.hypot(best.x - N.x, best.z - N.z) < 2) return null;
    return { x: best.x, z: best.z };
  }

  /**
   * The end of a route (junction `ids`) from `from` to a spot beside the road: the junctions to keep, and where to
   * turn off. Already on the street that passes the spot, head for the turn-off, not on to the next junction and back.
   */
  approach(ids: number[], from: { x: number; z: number }, x: number, z: number): { ids: number[]; off: { x: number; z: number } | null } {
    const here = this.nearestEdge(from.x, from.z, walkable, 1)?.edge;
    const last = ids[ids.length - 1];
    if (last === undefined) {
      // nearly there, no junction left: turn off from the street underfoot
      if (!here) return { ids, off: null };
      const A = this.nodes[here.a];
      const t = Math.max(0, Math.min(here.len, (x - A.x) * here.dx + (z - A.z) * here.dz));
      const px = A.x + here.dx * t, pz = A.z + here.dz * t;
      const near = Math.hypot(x - px, z - pz) <= here.width / 2 || Math.hypot(from.x - px, from.z - pz) < 2;
      return { ids, off: near ? null : { x: px, z: pz } };
    }
    const off = this.leaveRoadFor(last, x, z);
    if (!off) return { ids, off };
    const there = this.nearestEdge(off.x, off.z, walkable, 1)?.edge;
    const same = !!here && !!there && (here.id === there.id || (here.a === there.b && here.b === there.a));
    return { ids: same ? [] : ids, off };
  }

  /** Metres from a point to the edge of the nearest carriageway on the ground; negative when it is on one. */
  clearance(x: number, z: number): number {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    let best = Infinity;
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const id of this.grid.get(`${cx + i},${cz + j}`) ?? []) {
          const e = this.edges[id];
          if (e.elev) continue;
          const A = this.nodes[e.a];
          const t = Math.max(0, Math.min(e.len, (x - A.x) * e.dx + (z - A.z) * e.dz));
          best = Math.min(best, Math.hypot(x - A.x - e.dx * t, z - A.z - e.dz * t) - e.width / 2);
        }
    return best;
  }

  /**
   * A spot on the pavement at the corner of a junction, `room` metres clear of every carriageway, facing
   * into it: where a traffic policeman stands. Null if the junction has no corner that clear.
   */
  junctionCorner(x: number, z: number, room = 0.8): { x: number; z: number; yaw: number } | null {
    for (let r = 3; r <= 16; r += 0.5)
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2 + 0.2;
        const px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
        if (this.clearance(px, pz) >= room) return { x: px, z: pz, yaw: Math.atan2(px - x, pz - z) };
      }
    return null;
  }

  /** Deck height `t` metres along an edge. */
  heightOn(e: GEdge, t: number): number {
    const A = this.nodes[e.a];
    return A.y + (this.nodes[e.b].y - A.y) * (t / e.len);
  }

  roadNameAt(x: number, z: number, maxDist = 30): { en: string; bn: string } | null {
    const hit = this.nearestEdge(x, z, (e) => !!this.roads[e.road].n, 1);
    if (!hit || hit.dist > maxDist) return null;
    const r = this.roads[hit.edge.road];
    return { en: r.n, bn: r.bn };
  }

  nearestNode(x: number, z: number, filter?: (e: GEdge) => boolean): number {
    const hit = this.nearestEdge(x, z, filter, 8);
    if (!hit) return 0;
    return hit.t < hit.edge.len / 2 ? hit.edge.a : hit.edge.b;
  }

  /**
   * Every edge whose carriageway covers a point, or the closest ones when it is off the road. Slip roads
   * overlap the streets they leave, so the nearest centre line alone can be the wrong road.
   */
  private edgesAt(x: number, z: number, filter: (e: GEdge, t: number) => boolean): { e: GEdge; t: number; d: number }[] {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    for (let r = 1; r <= 8; r *= 2) {
      const found: { e: GEdge; t: number; d: number }[] = [];
      const seen = new Set<number>();
      for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++)
        for (const id of this.grid.get(`${cx + i},${cz + j}`) ?? []) {
          if (seen.has(id)) continue;
          seen.add(id);
          const e = this.edges[id], A = this.nodes[e.a];
          const t = Math.max(0, Math.min(e.len, (x - A.x) * e.dx + (z - A.z) * e.dz));
          if (filter(e, t)) found.push({ e, t, d: Math.hypot(x - A.x - e.dx * t, z - A.z - e.dz * t) });
        }
      if (!found.length) continue;
      const nearest = Math.min(...found.map((f) => f.d));
      return found.filter((f) => f.d <= Math.max(f.e.width / 2, nearest + 0.5));
    }
    return [];
  }

  /**
   * How much longer than its length a street counts as when choosing a drive. Two vehicles can't pass in
   * a narrow two-way lane, and one oncoming rickshaw blocks it, so lanes are only worth it when they save a lot.
   * Nor is weaving between the piers of a flyover or the metro.
   */
  private reluctance(e: GEdge): number {
    if (e.width < 6 && !this.roads[e.road].o) return 2.2; // one-way slip roads are narrow too, but nothing comes the other way
    return (MAJOR_TYPES.has(this.roads[e.road].t) ? 1 : 1.3) * (this.piered.has(e.id) ? 2.5 : 1);
  }

  /**
   * The best legal drive between two points, by one-way streets and preferring main roads. It starts from the road ahead of the
   * car (turning round costs extra) and reaches the target the way its road runs. `ids` is empty when the
   * target is further along the same stretch of road; `metres` is the real distance. Null when there is no way through.
   */
  drive(from: { x: number; y?: number; z: number }, heading: { x: number; z: number } | null, to: { x: number; z: number }, maxIter = 40000): { ids: number[]; metres: number } | null {
    const y = from.y ?? 0;
    const starts = this.edgesAt(from.x, from.z, (e, t) => Math.abs(this.heightOn(e, t) - y) < 3.5);
    // targets are on the ground, so a flyover overhead doesn't count, unless the only road near is a ramp
    const gap = (l: { d: number }[]) => Math.min(Infinity, ...l.map((f) => f.d));
    const ground = this.edgesAt(to.x, to.z, walkable), any = this.edgesAt(to.x, to.z, () => true);
    const ends = gap(ground) < gap(any) + 30 ? ground : any;
    const uTurn = (e: GEdge) => (heading && heading.x * e.dx + heading.z * e.dz < -0.3 ? 60 : 0);

    let best = Infinity, bestEnd = -1, direct = 0;
    const g = new Map<number, number>(), came = new Map<number, GEdge>(), goals = new Map<number, number>();
    const first = new Map<number, number>(), last = new Map<number, number>(); // real metres at each end
    for (const s of starts) {
      const k = this.reluctance(s.e), metres = s.e.len - s.t + uTurn(s.e);
      if (metres * k < (g.get(s.e.b) ?? Infinity)) {
        g.set(s.e.b, metres * k);
        first.set(s.e.b, metres);
      }
      for (const t of ends) {
        if (t.e !== s.e || t.t < s.t) continue;
        const m = t.t - s.t + uTurn(s.e);
        if (m * k < best) {
          best = m * k;
          direct = m;
        }
      }
    }
    for (const t of ends) {
      const cost = t.t * this.reluctance(t.e);
      if (cost >= (goals.get(t.e.a) ?? Infinity)) continue;
      goals.set(t.e.a, cost);
      last.set(t.e.a, t.t);
    }
    const h = (n: number) => {
      let m = Infinity;
      for (const [id, cost] of goals) m = Math.min(m, Math.hypot(this.nodes[n].x - this.nodes[id].x, this.nodes[n].z - this.nodes[id].z) + cost);
      return m;
    };
    const open = new MinHeap(), closed = new Set<number>();
    for (const [n, cost] of g) open.push(n, cost + h(n));
    for (let iter = 0; open.size && iter < maxIter; iter++) {
      const cur = open.pop();
      if (closed.has(cur)) continue;
      const gc = g.get(cur)!;
      if (gc + h(cur) >= best) break; // nothing left can beat what we have
      closed.add(cur);
      const end = goals.get(cur);
      if (end !== undefined && gc + end < best) {
        best = gc + end;
        bestEnd = cur;
      }
      for (const id of this.nodes[cur].out) {
        const e = this.edges[id];
        const cost = gc + e.len * this.reluctance(e);
        if (cost >= (g.get(e.b) ?? Infinity)) continue;
        g.set(e.b, cost);
        came.set(e.b, e);
        open.push(e.b, cost + h(e.b));
      }
    }
    if (best === Infinity) return null;
    if (bestEnd < 0) return { ids: [], metres: direct };
    const ids = [bestEnd];
    let metres = last.get(bestEnd)!;
    for (let e = came.get(bestEnd); e; e = came.get(e.a)) {
      metres += e.len;
      ids.push(e.a);
    }
    return { ids: ids.reverse(), metres: metres + first.get(ids[0])! };
  }

  /** Pick the next edge leaving `node`, avoiding an immediate U-turn when possible. */
  nextEdge(node: number, from: GEdge | null, rnd: () => number, filter?: (e: GEdge) => boolean): GEdge | null {
    const outs = this.nodes[node].out.map((i) => this.edges[i]).filter((e) => !filter || filter(e));
    if (outs.length === 0) return null;
    const forward = from ? outs.filter((e) => e.b !== from.a) : outs;
    const pool = forward.length ? forward : outs;
    const weights = pool.map((e) => {
      const straight = from ? e.dx * from.dx + e.dz * from.dz + 1.2 : 1;
      return straight * (e.speed / 8);
    });
    const sum = weights.reduce((a, b) => a + b, 0);
    let pick = rnd() * sum;
    for (let i = 0; i < pool.length; i++) {
      pick -= weights[i];
      if (pick <= 0) return pool[i];
    }
    return pool[pool.length - 1];
  }

  /** A* shortest path, returns node ids (inclusive) or [] if unreachable. */
  /**
   * A* over the road network. `ignoreOneWay` lets police (and pedestrians) go against traffic;
   * `noElevated` keeps the route off flyovers and ramps, which people on foot cannot use.
   */
  path(from: number, to: number, maxIter = 40000, ignoreOneWay = false, noElevated = false): number[] {
    if (from === to) return [from];
    const goal = this.nodes[to];
    const g = new Map<number, number>([[from, 0]]);
    const came = new Map<number, number>();
    const open = new MinHeap();
    const h = (n: number) => Math.hypot(this.nodes[n].x - goal.x, this.nodes[n].z - goal.z);
    open.push(from, h(from));
    const closed = new Set<number>();
    let iter = 0;
    while (open.size && iter++ < maxIter) {
      const cur = open.pop();
      if (cur === to) {
        const out = [cur];
        let c = cur;
        while (came.has(c)) {
          c = came.get(c)!;
          out.push(c);
        }
        return out.reverse();
      }
      if (closed.has(cur)) continue;
      closed.add(cur);
      const gc = g.get(cur)!;
      const next = ignoreOneWay
        ? this.undirected[cur]
        : this.nodes[cur].out.map((ei) => ({ to: this.edges[ei].b, len: this.edges[ei].len, elev: this.edges[ei].elev }));
      for (const { to: nb, len, elev } of next) {
        if (noElevated && elev) continue;
        const ng = gc + len;
        if (ng < (g.get(nb) ?? Infinity)) {
          g.set(nb, ng);
          came.set(nb, cur);
          open.push(nb, ng + h(nb));
        }
      }
    }
    return [];
  }
}

class MinHeap {
  private ids: number[] = [];
  private keys: number[] = [];
  get size(): number {
    return this.ids.length;
  }
  push(id: number, key: number): void {
    const { ids, keys } = this;
    ids.push(id);
    keys.push(key);
    let i = ids.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (keys[p] <= keys[i]) break;
      [ids[p], ids[i]] = [ids[i], ids[p]];
      [keys[p], keys[i]] = [keys[i], keys[p]];
      i = p;
    }
  }
  pop(): number {
    const { ids, keys } = this;
    const top = ids[0];
    const lastId = ids.pop()!;
    const lastKey = keys.pop()!;
    if (ids.length) {
      ids[0] = lastId;
      keys[0] = lastKey;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < ids.length && keys[l] < keys[m]) m = l;
        if (r < ids.length && keys[r] < keys[m]) m = r;
        if (m === i) break;
        [ids[m], ids[i]] = [ids[i], ids[m]];
        [keys[m], keys[i]] = [keys[i], keys[m]];
        i = m;
      }
    }
    return top;
  }
}
