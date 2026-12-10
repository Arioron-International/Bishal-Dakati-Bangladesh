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

export class RoadGraph {
  readonly nodes: GNode[] = [];
  readonly edges: GEdge[] = [];
  private readonly keyMap = new Map<string, number>();
  private readonly grid = new Map<string, number[]>();
  /** Neighbour lists that ignore one-way restrictions (police, GPS on foot). */
  private readonly undirected: { to: number; len: number; elev: boolean }[][] = [];

  constructor(readonly roads: RoadIn[]) {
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

  /** Deck height `t` metres along an edge. */
  heightOn(e: GEdge, t: number): number {
    const A = this.nodes[e.a];
    return A.y + (this.nodes[e.b].y - A.y) * (t / e.len);
  }

  roadNameAt(x: number, z: number, maxDist = 30): { en: string; bn: string } | null {
    const hit = this.nearestEdge(x, z, (e) => !!(this.roads[e.road].n || this.roads[e.road].bn), 1);
    if (!hit || hit.dist > maxDist) return null;
    const r = this.roads[hit.edge.road];
    return { en: r.n, bn: r.bn };
  }

  nearestNode(x: number, z: number, filter?: (e: GEdge) => boolean): number {
    const hit = this.nearestEdge(x, z, filter, 8);
    if (!hit) return 0;
    return hit.t < hit.edge.len / 2 ? hit.edge.a : hit.edge.b;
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
