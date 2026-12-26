import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2 } from 'three';
import { places, type PlaceName, type Point } from './places';

/** One city unit is 40 metres, so a storey is as tall as in the invented cities. */
export const METRES = 40;
/** Facades, continuing the styles in formations.ts. */
export const K = { grass: 2, blue: 3, teal: 4, panel: 5, brick: 6, grid: 7, ribbon: 8, dark: 9, cream: 10, slits: 12, louvre: 13 } as const;

const area = (r: Point[]) => r.reduce((s, p, i) => { const q = r[(i + r.length - 1) % r.length]; return s + q[0] * p[1] - p[0] * q[1]; }, 0) / 2;
const inside = (x: number, y: number, r: Point[]) => {
  let c = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < ((r[j][0] - r[i][0]) * (y - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
  return c;
};

/** Collects walls and roofs into one mesh. */
class Walls {
  pos: number[] = []; run: number[] = []; wall: number[] = [];
  private put(p: Point, h: number, along: number, top: number, len: number, kind: number) {
    this.pos.push(p[0] / METRES, h / METRES, -p[1] / METRES); this.run.push(along, top); this.wall.push(len / METRES, kind);
  }
  /** An outline pulled up from one height to another. `tops` gives each corner its own height. */
  prism(outline: Point[], from: number, to: number, kind: number, tops?: number[]) {
    const flip = area(outline) < 0, ring = flip ? [...outline].reverse() : outline, hs = tops && flip ? [...tops].reverse() : tops;
    const top = (i: number) => hs?.[i] ?? to;
    ring.forEach((a, i) => {
      const j = (i + 1) % ring.length, b = ring[j], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (const [p, h, u] of [[a, from, 0], [b, from, 1], [b, top(j), 1], [a, from, 0], [b, top(j), 1], [a, top(i), 0]] as [Point, number, number][]) this.put(p, h, u, 0, len, kind);
    });
    for (const f of ShapeUtils.triangulateShape(ring.map((p) => new Vector2(...p)), [])) for (const i of f) this.put(ring[i], top(i), 0, 1, 1, kind);
  }
  /** Like a prism, but the top outline can sit elsewhere, so a face can lean. Both outlines run counter-clockwise. */
  loft(low: Point[], high: Point[], from: number, to: number, kind: number) {
    if (area(low) < 0) { low = [...low].reverse(); high = [...high].reverse(); }
    low.forEach((a, i) => {
      const j = (i + 1) % low.length, b = low[j], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (const [p, h, u] of [[a, from, 0], [b, from, 1], [high[j], to, 1], [a, from, 0], [high[j], to, 1], [high[i], to, 0]] as [Point, number, number][]) this.put(p, h, u, 0, len, kind);
    });
    for (const f of ShapeUtils.triangulateShape(high.map((p) => new Vector2(...p)), [])) for (const i of f) this.put(high[i], to, 0, 1, 1, kind);
  }
  geometry() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    g.setAttribute('aRun', new Float32BufferAttribute(this.run, 2));
    g.setAttribute('aWall', new Float32BufferAttribute(this.wall, 2));
    return g;
  }
}
const middle = (r: Point[]): Point => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
const grow = (r: Point[], k: number): Point[] => { const m = middle(r); return r.map((p) => [m[0] + (p[0] - m[0]) * k, m[1] + (p[1] - m[1]) * k]); };
const circle = (c: Point, r: number, n = 20): Point[] => Array.from({ length: n }, (_, i) => [c[0] + Math.cos((i / n) * 6.2832) * r, c[1] + Math.sin((i / n) * 6.2832) * r]);
/** A thin bar along part of a wall, standing `out` metres proud of it. */
const rail = (a: Point, b: Point, s: number, e: number, out: number): Point[] => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = (dy / l) * out, ny = (-dx / l) * out;
  const p = (t: number, k: number): Point => [a[0] + dx * t + nx * k, a[1] + dy * t + ny * k];
  return [p(s, -0.4), p(e, -0.4), p(e, 1), p(s, 1)];
};

/** Future Legacy: The Exchange Tower, Business Bay. A tall white frame behind, and in front of it a lower one that leans out as it rises. Both hold deep blue glass. */
function exchange(w: Walls) {
  const o: Point = [-612.5, -235.1], at = (u: number, v: number): Point => [o[0] + u * 0.627 + v * 0.779, o[1] + u * 0.779 - v * 0.627];
  const plan = (u0: number, u1: number, v0: number, v1: number): Point[] => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)];
  const box = (u0: number, u1: number, v0: number, v1: number, h0: number, h1: number, kind: number) => w.prism(plan(u0, u1, v0, v1), h0, h1, kind);
  w.prism([[-618.5, -189.1], [-551.5, -239.1], [-597.5, -291.1], [-662.5, -238.1]], 0, 13, K.panel);
  // Behind: glass between two white walls, under an open beam.
  box(-20, 18.5, -20.5, -4.5, 13, 138, K.blue);
  box(-24, -20, -22, -3, 13, 150, K.slits); box(18.5, 22.5, -22, -3, 13, 150, K.slits);
  box(-20, 18.5, -22, -3, 145, 150, K.panel);
  for (const u of [-24, 18.5]) box(u, u + 4, -3, -2.6, 13, 150, K.panel);
  // In front: every face follows the same lean, from 21 m out at the foot to 31 m at the top.
  const FOOT = 26, TOP = 135, out = (h: number) => 21 + ((h - FOOT) / (TOP - FOOT)) * 10;
  const lean = (u0: number, u1: number, back: number, h0: number, h1: number, kind: number, v0 = -5) => w.loft(plan(u0, u1, v0, out(h0) - back), plan(u0, u1, v0, out(h1) - back), h0, h1, kind);
  lean(-11, 10.4, 2.6, FOOT, 128, K.blue);
  for (const [u0, u1] of [[-14.8, -11], [10.4, 14.2]]) { lean(u0, u1, 0.4, FOOT, TOP, K.slits); w.loft(plan(u0, u1, out(FOOT) - 0.4, out(FOOT)), plan(u0, u1, out(TOP) - 0.4, out(TOP)), FOOT, TOP, K.panel); }
  lean(-11, 10.4, 0, 129.5, TOP, K.panel, 14); 
  // Shadow lines between the storeys, three floors apart, stepping across the face.
  for (let i = 0; i < 8; i++) { const h = 36 + i * 11.7; w.prism(plan(-11, 10.4, out(h) - 2.8, out(h) - 1.7), h, h + 0.7, K.dark); w.prism(plan(-11 + i * 2.2, 10.4, out(h) - 2.8, out(h) - 1.2), h + 5.6, h + 6.1, K.dark); }
  // The white bridge, and the ringed glass drum that passes through it.
  box(-19, 18, 14, 27, 20, FOOT, K.panel); box(-14.8, -10, 14, 21, 13, 20, K.panel); box(9.4, 14.2, 14, 21, 13, 20, K.panel);
  const door = at(1.5, 27);
  w.prism(circle(door, 4.6, 28), 0, 41, K.blue);
  for (const [h, r, tall] of [[9, 5, 1], [16, 5, 1], [27, 5.6, 2.4], [31.4, 5.6, 2.4], [35.8, 5.6, 2.4], [40, 5.2, 1.4]]) w.prism(circle(door, r, 28), h, h + tall, K.panel);
  box(-30, -17, 26.5, 27.6, 3, 11, K.blue); box(13, 23, 26.5, 27.6, 3, 11, K.blue);
}
/** Unique Asset Experts: Bayswater by Omniyat. Dark teal glass, thin white lines that turn the corner, and a roof that rises to a point. */
function bayswater(w: Walls) {
  w.prism([[-242.5, -441.2], [-179.5, -500.2], [-217.5, -540.2], [-279.5, -483.2]], 0, 7, K.dark);
  const deck: Point[] = [[-241, -440], [-178, -500], [-217.5, -541.7], [-281, -483.2]];
  w.prism(deck, 7, 20, K.louvre); w.prism(deck, 6, 7.4, K.panel); w.prism(grow(deck, 1.006), 13, 14, K.panel); w.prism(deck, 19.4, 21, K.panel);
  const tower: Point[] = [[-251.7, -454.2], [-212.7, -486.2], [-223.7, -499.2], [-219.7, -503.2], [-226.7, -511.2], [-269.7, -475.2]];
  w.prism(tower, 21, 132, K.teal, [139, 128, 125, 125, 127, 144]);
  // Each line starts part way along one face and may run on round the corner.
  const south: [Point, Point] = [tower[5], tower[4]], west: [Point, Point] = [tower[0], tower[5]], north: [Point, Point] = [tower[1], tower[0]], east: [Point, Point] = [tower[4], tower[3]], inner: [Point, Point] = [tower[2], tower[1]];
  const line = ([a, b]: [Point, Point], s: number, e: number, h: number) => w.prism(rail(a, b, s, e, 0.9), h, h + 0.55, K.panel);
  for (let i = 0; i < 13; i++) {
    const h = 27 + i * 7.8, k = i % 4;
    line(south, [0, 0.38, 0, 0.55][k], [0.7, 1.01, 0.45, 1.01][k], h);
    if (k !== 1) line(west, k === 3 ? 0.4 : 0, 1.02, h);
    if (k % 2) { line(east, 0, 1, h); line(inner, 0, 1, h); }
    line(north, [0.3, 0, 0.5, 0][k], [1.01, 0.6, 1.01, 0.8][k], h + 3.9);
  }
}
/** Lazulite: Makateb 4 and its twin, Dubai Production City. White bands, ribbon windows and a dark blade with a thin white edge. */
function makateb(w: Walls) {
  const a: Point[] = [[-148.5, -7.6], [-172.5, -25.6], [-191.5, -35.6], [-195.5, -26.6], [-198.5, -14.6], [-194.5, -14.6], [-187.5, -7.6], [-160.5, 10.4], [-152.5, 1.4]];
  const b: Point[] = [[-174.5, 23.4], [-180.5, 35.4], [-188.5, 46.4], [-197.5, 56.4], [-225.5, 38.4], [-218, 16], [-208.5, -0.6]];
  for (const r of [a, b]) {
    w.prism(grow(r, 0.88), 0, 5, K.dark);
    r.forEach((p, i) => { const q = r[(i + 1) % r.length], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 8)); for (let k = 0; k < n; k++) w.prism(circle(grow([[p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n], middle(r)], 1)[0], 0.55, 8), 0, 5, K.panel); });
    w.prism(r, 4.6, 32, K.ribbon); w.prism(grow(r, 1.012), 31.4, 32.8, K.panel);
    w.prism(grow(r, 0.5), 32.8, 35.6, K.panel); w.prism(grow(r, 0.22), 35.6, 37.4, K.panel);
  }
  w.prism([[-184.5, -6.6], [-194.5, 8.4], [-180.5, 18.4], [-169.5, 3.4]], 0, 20, K.blue);
  const blade = (p: Point, q: Point) => { w.prism(rail(p, q, -0.16, 1.06, 1.5), 0, 40, K.dark, [45, 34, 34, 45]); w.prism(rail(p, q, -0.18, -0.15, 1.7), 0, 45.4, K.panel); };
  blade(a[2], a[4]); blade(b[4], b[6]);
}
/** Globe Capital Market: Ansal Bhawan, KG Marg. Weathered concrete with deep windows and a stepped top, over a wide podium wrapped in louvres. */
function ansal(w: Walls) {
  const o: Point = [264.5, -277], ux = 0.904, uy = 0.427, at = (u: number, v: number): Point => [o[0] + u * ux - v * uy, o[1] + u * uy + v * ux];
  const box = (u0: number, u1: number, v0: number, v1: number, h0: number, h1: number, kind: number) => w.prism([at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], h0, h1, kind);
  box(-28, 28, -11, 9.5, 0, 7, K.dark);
  for (let i = 0; i < 9; i++) for (const v of [-15.5, 11]) box(-31 + i * 7.6, -30 + i * 7.6, v, v + 1, 0, 7, K.cream);
  box(-33, 33, -17, 13, 7, 8.6, K.panel); box(-32.4, 32.4, -16.4, 12.4, 8.6, 13, K.louvre); box(-33, 33, -17, 13, 13, 15.4, K.panel);
  // Five bays, each at its own depth and height.
  const bays = [[-27, -16, -7, 6, 56], [-17, -6, -9.5, 7.5, 63], [-7, 8, -8, 9.5, 68], [7, 18, -9.5, 7.5, 63], [17, 27, -7, 6, 56]];
  for (const [u0, u1, v0, v1, h] of bays) {
    box(u0, u1, v0, v1, 15.4, h, K.grid); box(u0 - 0.3, u1 + 0.3, v0 - 0.3, v1 + 0.3, h, h + 1, K.cream);
    for (let u = u0; u <= u1; u += (u1 - u0) / 3) { box(u - 0.4, u + 0.4, v0 - 1.2, v0, 15.4, h - 3, K.cream); box(u - 0.4, u + 0.4, v1, v1 + 1.2, 15.4, h - 3, K.cream); }
  }
  box(-4, 5, -4, 4, 69, 74, K.cream);
}
/** Amity University: dark red brick blocks with a pale top storey, glazed stairs, and a round glass entrance on the largest fronts. */
function campus(w: Walls, ring: Point[], h: number) {
  const r = area(ring) < 0 ? [...ring].reverse() : ring;
  w.prism(r, 0, h, K.brick);
  const wall = (i: number) => { const a = r[i], b = r[(i + 1) % r.length]; return Math.hypot(b[0] - a[0], b[1] - a[1]); };
  const front = r.reduce((n, _, i) => (wall(i) > wall(n) ? i : n), 0);
  r.forEach((a, i) => {
    const b = r[(i + 1) % r.length], len = wall(i), mid: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (len < 5) return;
    w.prism(rail(a, b, 0, 1, 0.5), h - 0.2, h + 1, K.cream); w.prism(rail(a, b, 0, 1, 0.35), 3.9, 4.5, K.cream);
    if (len > 14) w.prism(rail(a, b, 0.06, 0.94, 0.45), h - 4.4, h - 0.2, K.grid);
    if (len < 24) return;
    const k = 4.5 / len;
    if (i === front) {
      // Brick shoulders hold a glass drum that rises above the roof, over a low pale porch.
      for (const s of [-1, 1]) w.prism(rail(a, b, 0.5 + s * k * 2.3 - k * 0.8, 0.5 + s * k * 2.3 + k * 0.8, 3), 0, h + 7, K.brick);
      w.prism(circle(mid, 7.5, 28), 0, h + 5, K.dark); w.prism(circle(mid, 8.1, 28), h + 5, h + 6.4, K.cream);
      for (let n = 0; n < 14; n++) { const q = circle(mid, 7.8, 14)[n]; w.prism(circle(q, 0.45, 6), 0, h + 5, K.cream); }
      w.prism(rail(a, b, 0.5 - k * 2.6, 0.5 + k * 2.6, 14), 0, 7.6, K.grid); w.prism(rail(a, b, 0.5 - k * 2.7, 0.5 + k * 2.7, 14.6), 7.6, 8.6, K.cream);
    } else {
      w.prism(rail(a, b, 0.5 - k, 0.5 + k, 1.6), 0, h + 4, K.brick); w.prism(rail(a, b, 0.5 - k * 0.5, 0.5 + k * 0.5, 2), 3, h + 1.5, K.dark);
    }
  });
}

export type Lane = { line: Point[]; at: number[]; length: number };
export type Real = { walls: BufferGeometry; ground: BufferGeometry; trees: [x: number, z: number, size: number][]; lanes: Lane[] };
/** Where the camera spends its time, so trees and cars gather there. */
const FOCUS: Record<PlaceName, Point[]> = { amity: [[50, -10]], cp: [[230, -260], [-80, 260]], prod: [[-175, 0]], bay: [[-600, -260], [-240, -500], [-420, -380]] };
const WIDTH = [15, 13, 11, 9.5, 8.5, 7];

export function buildReal(name: PlaceName): Real | null {
  const place = places[name];
  if (!place) return null;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const w = new Walls(), dubai = name === 'bay' || name === 'prod';
  for (const b of place.buildings) {
    if (b.campus) { campus(w, b.ring, b.height); continue; }
    const tall = b.height > 55, k = rnd();
    const kind = tall ? (k < 0.66 ? k * 0.85 : 0.82 + k * 0.17) : dubai ? (k < 0.3 ? k : k < 0.62 ? 0.7 : 0.88) : name === 'cp' && b.height < 20 ? 0.9 : k < 0.6 ? 0.7 : 0.88;
    w.prism(b.ring, b.from, b.height, kind);
    if (b.height > 24 && b.height < 400) w.prism(grow(b.ring, 0.5), b.height, b.height + 3.4, 0.7);
  }
  if (name === 'bay') { exchange(w); bayswater(w); }
  if (name === 'prod') makateb(w);
  if (name === 'cp') ansal(w);

  // Flat things are painted in order: ground, lawns, water, pavements, roads.
  const pos: number[] = [], flat: number[] = [];
  const dot = (p: Point, kind: number, across = 0, along = 0, width = 0) => { pos.push(p[0] / METRES, 0, -p[1] / METRES); flat.push(kind, across, along, width); };
  const fill = (ring: Point[], kind: number) => { const r = area(ring) < 0 ? [...ring].reverse() : ring; for (const f of ShapeUtils.triangulateShape(r.map((p) => new Vector2(...p)), [])) for (const i of f) dot(r[i], kind); };
  fill([[-2600, -2600], [2600, -2600], [2600, 2600], [-2600, 2600]], dubai ? 0 : 6);
  if (name === 'amity') { fill([[-130, -70], [60, -190], [260, 70], [150, 200], [40, 130]], 1); for (const [at, r] of [[[22, -34], 25], [[92, 38], 20]] as [Point, number][]) for (let i = 0; i < 6; i++) fill(circle(at, r - i * 3, 40), i % 2 ? 1 : 5);
    for (const [a, b] of [[[-70, -110], [6, -48]], [[38, -20], [78, 26]], [[106, 52], [200, 128]]] as [Point, Point][]) fill(rail(a, b, 0, 1, 4), 5); }
  if (name === 'prod') { fill([[-140, -12], [-176, -46], [-206, -44], [-212, -4], [-236, 40], [-196, 66], [-166, 30], [-136, 8]], 5); fill([[-150, -28], [-172, -48], [-168, -54], [-144, -34]], 1); fill([[-182, -48], [-206, -50], [-210, -58], [-180, -56]], 1); }
  if (name === 'cp') fill(circle([-80, 262], 118, 48), 1);
  place.green.forEach((r) => fill(r, 1));
  place.water.forEach((r) => fill(r, 2));
  const ribbon = (line: Point[], width: number, kind: number) => {
    let run = 0;
    const side = line.map((p, i): [Point, Point] => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l1 = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, l2 = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
      const dx = (p[0] - a[0]) / l1 + (b[0] - p[0]) / l2, dy = (p[1] - a[1]) / l1 + (b[1] - p[1]) / l2, l = Math.hypot(dx, dy) || 1, ends = i === 0 || i === line.length - 1;
      const k = (width / 2) * (ends ? 1 : Math.min(1.5, 2 / l));
      return [[p[0] - (dy / l) * k, p[1] + (dx / l) * k], [p[0] + (dy / l) * k, p[1] - (dx / l) * k]];
    });
    for (let i = 1; i < line.length; i++) {
      const next = run + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]), [l0, r0] = side[i - 1], [l1, r1] = side[i];
      dot(r0, kind, 1, run, width); dot(r1, kind, 1, next, width); dot(l1, kind, -1, next, width);
      dot(r0, kind, 1, run, width); dot(l1, kind, -1, next, width); dot(l0, kind, -1, run, width);
      run = next;
    }
  };
  const roads = [...place.roads].filter((r) => r.line.length > 1).sort((a, b) => b.kind - a.kind);
  const wide = (r: (typeof roads)[number]) => (r.link ? 7 : r.lanes > 1 ? Math.min(r.lanes, 7) * 3.5 : WIDTH[r.kind]);
  roads.forEach((r) => r.kind > 0 && ribbon(r.line, wide(r) + 4.5, 5));
  roads.forEach((r) => ribbon(r.line, wide(r), 3));

  const focus = FOCUS[name], close = (p: Point) => Math.min(...focus.map((f) => Math.hypot(p[0] - f[0], p[1] - f[1])));
  const solid = place.buildings.filter((b) => close(b.ring[0]) < 700).map((b) => ({ r: b.ring, x0: Math.min(...b.ring.map((p) => p[0])), x1: Math.max(...b.ring.map((p) => p[0])) }));
  const free = (x: number, y: number) => !solid.some((s) => x > s.x0 - 2 && x < s.x1 + 2 && inside(x, y, s.r)) && !place.water.some((r) => inside(x, y, r));
  const trees: Real['trees'] = [];
  const plant = (x: number, y: number) => { if (trees.length < 1100 && free(x, y)) trees.push([x / METRES, -y / METRES, 0.05 + rnd() * 0.055]); };
  if (name === 'amity') for (let i = 0; i < 260; i++) { const x = -130 + rnd() * 390, y = -190 + rnd() * 380; if (inside(x, y, [[-130, -70], [60, -190], [260, 70], [150, 200], [40, 130]]) && Math.hypot(x - 22, y + 34) > 28 && Math.hypot(x - 92, y - 38) > 24) plant(x, y); }
  for (const g of place.green) {
    if (close(middle(g)) > 650) continue;
    const xs = g.map((p) => p[0]), ys = g.map((p) => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), dx = Math.max(...xs) - x0, dy = Math.max(...ys) - y0;
    for (let i = 0; i < Math.min(90, (dx * dy) / 220); i++) { const x = x0 + rnd() * dx, y = y0 + rnd() * dy; if (inside(x, y, g)) plant(x, y); }
  }
  const lanes: Lane[] = [];
  for (const r of roads) {
    const at = [0];
    for (let i = 1; i < r.line.length; i++) at.push(at[i - 1] + Math.hypot(r.line[i][0] - r.line[i - 1][0], r.line[i][1] - r.line[i - 1][1]));
    const length = at[at.length - 1], near = Math.min(...r.line.map(close));
    if (near < 480 && length > 60 && !r.link) lanes.push({ line: r.line, at, length });
    if (near < 420 && r.kind > 0 && !r.link) for (let d = 8; d < length; d += dubai ? 21 : 14) {
      const i = Math.max(1, at.findIndex((v) => v >= d)), a = r.line[i - 1], b = r.line[i], l = at[i] - at[i - 1] || 1, f = (d - at[i - 1]) / l, s = (rnd() < 0.5 ? 1 : -1) * (wide(r) / 2 + 3.4);
      plant(a[0] + (b[0] - a[0]) * f - ((b[1] - a[1]) / l) * s, a[1] + (b[1] - a[1]) * f + ((b[0] - a[0]) / l) * s);
    }
  }
  const ground = new BufferGeometry();
  ground.setAttribute('position', new Float32BufferAttribute(pos, 3));
  ground.setAttribute('normal', new Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  ground.setAttribute('aFlat', new Float32BufferAttribute(flat, 4));
  return { walls: w.geometry(), ground, trees, lanes };
}
