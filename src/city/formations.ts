import type { PlaceName } from './places';

export type Vec3 = [number, number, number];
/** Numbers per building: x, y, z, width, height, depth, roundness, taper, twist, style. */
export const STRIDE = 10;
/** Distance between city lots. Roads run halfway between them. */
export const LOT = 1.7;
export type Formation = {
  blocks: Float32Array;
  /** Which node a building belongs to, or -1 for the rest of the city. */
  group: Int16Array;
  /** Label anchor per node. */
  nodes: Vec3[];
  trees: [x: number, z: number, size: number][];
  target: Vec3;
  /** World width and height to fit inside the page's stage element. */
  size: [number, number];
  /** The city fades into haze beyond this distance (x, z). */
  edge: [number, number];
  yaw: number;
  pitch: number;
  /** Water begins in front of this z. */
  shore?: number;
  /** How fast the water deepens. Low values make a clear, shallow river. */
  deep?: number;
  /** Volumetric fog, 0 to 1. Only for places that call for it. */
  fog?: number;
  /** Where the sun stands: low to one side for long shadows, or behind the city. Otherwise it follows the clock. */
  sun?: 'side' | 'back';
  /** Extra height for a fully lit building. */
  rise?: number;
  /** Streets, cars and trees. Off for the Lab, where buildings are neurons. */
  streets?: boolean;
  /** Show a real place from places.ts instead of invented blocks. */
  real?: PlaceName;
};
export type Build = (count: number) => Formation;

function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Shape = { round?: number; taper?: number; twist?: number; style: number };
type Box = { x: number; y: number; z: number; w: number; h: number; d: number; g: number } & Shape;
type Rng = () => number;
function pack(count: number, boxes: Box[], rest: Omit<Formation, 'blocks' | 'group'>): Formation {
  const blocks = new Float32Array(count * STRIDE), group = new Int16Array(count).fill(-1);
  boxes.slice(0, count).forEach((b, i) => { blocks.set([b.x, b.y, b.z, b.w, b.h, b.d, b.round ?? 0, b.taper ?? 1, b.twist ?? 0, b.style], i * STRIDE); group[i] = b.g; });
  return { blocks, group, ...rest };
}

/** Styles: 0-0.6 glass, 0.6-0.8 stone with windows, 0.8-1 white with balconies. */
function landmark(kind: number, x: number, z: number, h: number, w: number, g: number, r: Rng): Box[] {
  const at = (y: number, bw: number, bh: number, s: Partial<Shape> & { d?: number; dx?: number; dz?: number } = {}): Box => ({ x: x + (s.dx ?? 0), y, z: z + (s.dz ?? 0), w: bw, h: bh, d: s.d ?? bw, g, style, ...s });
  const style = r() * 0.55, podium = at(0, w * 1.15, 0.16, { style: 0.7 });
  switch (kind % 6) {
    case 0: { // stepped and round, with a long spire
      const out = [podium];
      [[1, 0.42], [0.8, 0.6], [0.6, 0.76], [0.42, 0.9], [0.24, 1]].forEach(([k, top]) => out.push(at(0, w * k * 0.86, h * top, { round: 0.85, taper: 0.93, style })));
      return [...out, at(h, w * 0.07, h * 0.24, { round: 1, taper: 0.15, style: 0.9 })];
    }
    case 1: return [podium, at(0.1, w * 0.72, h, { round: 0.12, twist: 1.5, style })];
    case 2: return [podium, at(0.1, w * 0.86, h, { round: 0.3, taper: 0.5, style }), at(h + 0.08, w * 0.05, h * 0.12, { round: 1, taper: 0.3, style: 0.9 })];
    case 3: return [podium, at(0.1, w * 0.74, h * 0.95, { round: 1, style }), at(h * 0.95 + 0.1, w * 0.56, h * 0.05, { round: 1, style: 0.85 })];
    case 4: return [podium, at(0.1, w * 0.36, h, { d: w * 0.8, dx: -w * 0.24, style }), at(0.1, w * 0.36, h * 0.84, { d: w * 0.8, dx: w * 0.24, style }), at(h * 0.55, w * 0.2, 0.16, { d: w * 0.3, style: 0.7 })];
    default: return [podium, at(0.1, w * 0.76, h * 0.8, { round: 0.18, style }), at(h * 0.8 + 0.1, w * 0.58, h * 0.14, { round: 0.18, style }), at(h * 0.94 + 0.1, w * 0.36, h * 0.06, { round: 0.18, style: 0.85 })];
  }
}
function midrise(x: number, z: number, h: number, w: number, g: number, r: Rng): Box[] {
  const style = r(), d = w * (0.7 + r() * 0.3), round = r() < 0.25 ? 0.25 : 0;
  return [{ x, y: 0, z, w, h, d, g, style, round }, { x: x + w * 0.1, y: h, z, w: w * 0.4, h: 0.09, d: d * 0.4, g, style: 0.7 }];
}

type Plan = { nx: [number, number]; nz: [number, number]; used: Set<string>; r: Rng; built: number; tall: number; edge: [number, number] };
/** Fills a share of the free lots with low buildings and plants trees on the others. */
function neighbourhood({ nx, nz, used, r, built, tall, edge }: Plan) {
  const boxes: Box[] = [], trees: Formation['trees'] = [];
  for (let i = nx[0]; i <= nx[1]; i++) for (let j = nz[0]; j <= nz[1]; j++) {
    const x = i * LOT, z = j * LOT, free = !used.has(`${i},${j}`), house = free && Math.hypot(x / edge[0], z / edge[1]) < 0.86 && r() < built;
    if (house) boxes.push(...midrise(x + (r() - 0.5) * 0.12, z + (r() - 0.5) * 0.12, 0.25 + r() * r() * tall, 0.55 + r() * 0.35, -1, r));
    const n = house ? 2 : free ? 7 : 3;
    for (let k = 0; k < n; k++) {
      const edge = house || !free, a = r() * 6.2832, d = edge ? 0.56 : Math.sqrt(r()) * 0.5;
      trees.push([x + (edge ? Math.sign(Math.cos(a)) * d : Math.cos(a) * d), z + (edge ? (r() - 0.5) * 1.1 : Math.sin(a) * d), 0.07 + r() * 0.06]);
    }
  }
  return { boxes, trees };
}

/** Home: one building per fact, placed by meaning and snapped to the nearest free lot. */
export const skyline = (points: Vec3[], tall: number[]): Build => (count) => {
  const r = rng(11), used = new Set<string>(), boxes: Box[] = [], nodes: Vec3[] = [];
  const order = [...points.keys()].sort((a, b) => Number(tall.includes(b)) - Number(tall.includes(a)));
  const big: [number, number][] = [];
  for (const i of order) {
    const p = points[i], isTall = tall.includes(i);
    let best = [0, 0], d = 1e9;
    for (let x = -9; x <= 9; x++) for (let z = -5; z <= 0; z++) {
      if (used.has(`${x},${z}`) || (isTall && big.some(([a]) => Math.abs(a - x) < 3))) continue;
      const e = (x - p[0] * 9) ** 2 + (z + 2.5 - p[1] * 2.8) ** 2 * 2.4;
      if (e < d) { d = e; best = [x, z]; }
    }
    const [x, z] = best, k = tall.indexOf(i), h = isTall ? 4.1 + r() * 1.9 + (k === 1 ? 2.2 : 0) : 0.45 + r() * 0.9;
    used.add(`${x},${z}`);
    if (isTall) big.push([x, z]);
    boxes.push(...(isTall ? landmark([1, 0, 3, 4, 5, 2][k], x * LOT, z * LOT, h, 1.15, i, r) : midrise(x * LOT, z * LOT, h, 0.78, i, r)));
    nodes[i] = [x * LOT, h, z * LOT];
  }
  const rest = neighbourhood({ nx: [-11, 11], nz: [-7, 0], used, r, built: 0.16, tall: 0.6, edge: [20, 12] });
  return pack(count, [...boxes, ...rest.boxes], { nodes, trees: rest.trees, target: [0, 2.9, -1], size: [29, 12], edge: [20, 12], yaw: 0.16, pitch: 0.16, shore: 1.05, streets: true });
};

/** Work: one landmark per project. */
export const landmarks = (n: number): Build => (count) => {
  const r = rng(5), used = new Set<string>(), boxes: Box[] = [], nodes: Vec3[] = [];
  for (let i = 0; i < n; i++) {
    const back = i > 3, x = back ? (i - 4) * 2 - (n - 5) : i * 2 - 3, z = back ? 1 : -2, h = (back ? 2.7 : 4.8) + r() * 1.6;
    used.add(`${x},${z}`);
    boxes.push(...landmark(i, x * LOT, z * LOT, h, 1.2, i, r));
    nodes.push([x * LOT, h, z * LOT]);
  }
  const rest = neighbourhood({ nx: [-6, 6], nz: [-5, 1], used, r, built: 0.2, tall: 0.6, edge: [10.5, 8.5] });
  return pack(count, [...boxes, ...rest.boxes], { nodes, trees: rest.trees, target: [0, 2.5, 0], size: [16, 12], edge: [10.5, 8.5], yaw: 0.4, pitch: 0.3, shore: 2.75, sun: 'side', streets: true });
};

/** Project: a single tower whose sections are the steps of the system, first step at the base. */
export const storeys = (n: number): Build => (count) => {
  const r = rng(23), used = new Set<string>(['0,0', '1,0', '0,1', '1,1', '-1,0', '0,-1', '-1,-1', '1,-1', '-1,1']), boxes: Box[] = [], nodes: Vec3[] = [], h = 7.8 / n;
  for (let i = 0; i < n; i++) {
    const w = 2.3 - i * 0.13, y = i * h, base = { x: 0, z: 0, g: i };
    boxes.push({ ...base, y, w, h: h * 0.9, d: w, round: 0.42, taper: 0.97, style: 0.12 }, { ...base, y: y + h * 0.9, w: w * 0.8, h: h * 0.1, d: w * 0.8, round: 0.42, style: 0.72 });
    nodes.push([w * 0.55, y + h * 0.45, w * 0.5]);
  }
  boxes.push({ x: 0, y: 7.8, z: 0, w: 0.09, h: 1, d: 0.09, g: n - 1, round: 1, taper: 0.2, style: 0.9 });
  const rest = neighbourhood({ nx: [-5, 5], nz: [-5, 1], used, r, built: 0.26, tall: 0.7, edge: [8.5, 8.5] });
  return pack(count, [...boxes, ...rest.boxes], { nodes, trees: rest.trees, target: [0, 3.9, 0], size: [10.5, 10.8], edge: [8.5, 8.5], yaw: 0.6, pitch: 0.2, shore: 2.75, sun: 'side', streets: true });
};

/** Lab: every building is a neuron. 0-127 and 128-191 are hidden layers, 192-201 the outputs. */
export const network: Build = (count) => {
  const boxes: Box[] = [], nodes: Vec3[] = [];
  const put = (x: number, z: number, w: number) => { boxes.push({ x, y: 0, z, w, h: 0.2, d: w, g: nodes.length, round: 0.1, style: 0.1 }); nodes.push([x, 0.3, z]); };
  for (let i = 0; i < 128; i++) put(-8.2 + (i % 8) * 0.92, (Math.floor(i / 8) - 7.5) * 0.92, 0.6);
  for (let i = 0; i < 64; i++) put(1.2 + (i % 8) * 0.92, (Math.floor(i / 8) - 3.5) * 0.92, 0.6);
  for (let i = 0; i < 10; i++) put(10.6, (i - 4.5) * 1.45, 0.95);
  return pack(count, boxes, { nodes, trees: [], target: [1, 0.9, 0], size: [23, 15.5], edge: [22, 16], yaw: -0.42, pitch: 0.62, rise: 3 });
};

/** Research: three towers as tall as each model's accuracy. Noise slides the floors apart by the accuracy lost. */
export const models = (now: number[], lost: number[]): Build => (count) => {
  const r = rng(3), s = rng(31), boxes: Box[] = [], nodes: Vec3[] = [], floors = 26, used = new Set<string>();
  now.forEach((v, i) => {
    const x = (i - 1) * 2 * LOT, h = v * 0.075;
    used.add(`${(i - 1) * 2},0`);
    for (let f = 0; f < floors; f++) {
      const k = (lost[i] * 0.12 * f) / floors;
      boxes.push({ x: x + (r() * 2 - 1) * k, y: (f * h) / floors, z: (r() * 2 - 1) * k, w: 1.3, h: (h / floors) * 0.97, d: 1.3, g: i, round: 0.15, style: 0.1 + i * 0.18 });
    }
    nodes.push([x, h, 0]);
  });
  const rest = neighbourhood({ nx: [-5, 5], nz: [-4, 0], used, r: s, built: 0.22, tall: 0.6, edge: [9.5, 7.5] });
  return pack(count, [...boxes, ...rest.boxes], { nodes, trees: rest.trees, target: [0, 3.7, 0], size: [13, 10.5], edge: [9.5, 7.5], yaw: 0.3, pitch: 0.17, shore: 1.05, sun: 'side', fog: lost.some(Boolean) ? 1 : 0, streets: true });
};

/** Experience: one tower per job along an avenue, oldest first. */
export const avenue = (n: number, sun: 'side' | 'back'): Build => (count) => {
  const r = rng(17), used = new Set<string>(), boxes: Box[] = [], nodes: Vec3[] = [];
  for (let i = 0; i < n; i++) {
    const x = i - 3, z = i % 2 ? 0 : -1, h = 1.5 + i * 0.95;
    used.add(`${x},${z}`);
    boxes.push(...landmark([5, 4, 3, 1, 2, 0][i % 6], x * LOT, z * LOT, h, 1.15, i, r));
    nodes.push([x * LOT, h, z * LOT]);
  }
  const rest = neighbourhood({ nx: [-6, 5], nz: [-4, 0], used, r, built: 0.2, tall: 0.6, edge: [10.5, 7] });
  return pack(count, [...boxes, ...rest.boxes], { nodes, trees: rest.trees, target: [-0.8, 3, 0], size: [13.5, 11.5], edge: [10.5, 7], yaw: -0.3, pitch: 0.22, shore: 1.05, sun, streets: true });
};

/** Plain surfaces, without windows: 1.2 sandstone, 1.6 red stone, 2 grass. */
const slab = (x: number, y: number, z: number, w: number, h: number, d: number, style: number, g = -1, round = 0): Box => ({ x, y, z, w, h, d, g, style, round });
/** Film: Banbasa. Low houses under green hills, and the barrage across the Sharda river. */
export const homeSet: Build = (count) => {
  const r = rng(53), used = new Set<string>(['0,0']), boxes: Box[] = [], nodes: Vec3[] = [[0, 0.75, 0]];
  boxes.push(slab(0, 0, 0, 1, 0.42, 0.8, 0.7, 0), slab(-0.18, 0.42, -0.08, 0.6, 0.26, 0.56, 0.7, 0), slab(-0.18, 0.68, -0.08, 0.7, 0.04, 0.66, 1.6, 0), slab(0.28, 0.42, 0.1, 0.4, 0.04, 0.56, 1.6, 0));
  for (let i = 0; i < 15; i++) {
    const x = -19 + i * 2.7 + r() * 1.4, w = 6 + r() * 5;
    boxes.push({ x, y: -0.1, z: -11.5 - r() * 4, w, h: 2 + r() * 2.6, d: w * 0.8, g: -1, round: 1, taper: 0.06, style: 2 });
  }
  for (let i = 0; i < 9; i++) boxes.push(slab(8.6, 0, 4.4 + i * 0.95, 0.5, 0.62, 0.2, 1.2));
  boxes.push(slab(8.6, 0.62, 8.2, 0.62, 0.1, 8.6, 1.2), slab(8.6, 0.14, 8.2, 0.1, 0.3, 7.8, 0.85));
  const rest = neighbourhood({ nx: [-12, 12], nz: [-5, 1], used, r, built: 0.36, tall: 0.22, edge: [21, 18] });
  return pack(count, [...boxes, ...rest.boxes], { nodes, trees: rest.trees, target: [0, 2, 0], size: [24, 11], edge: [21, 18], yaw: 0, pitch: 0.17, shore: 2.75, deep: 0.2, fog: 0.26, streets: true });
};
/** Film: a real place. Nodes are label points in metres east, north and up. */
const real = (name: PlaceName, edge: number, nodes: Vec3[]): Build => (count) => pack(count, [], {
  nodes: nodes.map(([e, n, h]) => [e / 40, h / 40, -n / 40]), trees: [], target: [0, 2, 0], size: [24, 11], edge: [edge, edge], yaw: 0, pitch: 0.17, streets: true, real: name,
});
export const amitySet = real('amity', 24, [[92, 80, 31]]);
export const delhiSet = real('cp', 28, [[264, -277, 71], [-80, 262, 20]]);
export const productionSet = real('prod', 27, [[-172, -14, 45]]);
export const baySet = real('bay', 46, [[-252, -470, 143], [-617, -238, 152], [777, 947, 830]]);
