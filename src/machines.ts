/** Three small programs that name the rhythm in a recording. They run live in the browser. They are not the models from the paper. */
export const MACHINES = [
  { name: 'Shape matcher', how: 'Compares it with a saved shape' },
  { name: 'Rhythm finder', how: 'Measures how often it repeats' },
  { name: 'Swing counter', how: 'Counts the ups and downs' },
];
/** Ways a recording goes wrong. `size` is how badly in the race. */
export const TROUBLES = {
  static: { name: 'Static', about: 'Random crackle covers the whole recording.', size: 2.8 },
  late: { name: 'Late start', about: 'The recording begins at the wrong moment, with some crackle.', size: 1 },
  spikes: { name: 'Spikes', about: 'A loose wire adds a few huge jumps.', size: 40 },
  drift: { name: 'Drift', about: 'The whole signal slowly wanders up and down.', size: 4 },
  flipped: { name: 'Upside down', about: 'The wires were swapped, so up is down. Some crackle too.', size: 1 },
} as const;
export type Trouble = keyof typeof TROUBLES;
export const TESTS = 100;
const POINTS = 64, BEATS = [3, 4, 5], AT = Array.from({ length: POINTS }, (_, i) => (i / POINTS) * Math.PI * 2);
type Rand = () => number;
type Recording = { beat: number; clean: number[]; trouble: number[] };

const shape = (beat: number, shift = 0) => AT.map((t) => 1.3 * Math.sin(beat * t + shift) + 0.4 * Math.sin(2 * beat * t + 2 * shift));
const SAVED = BEATS.map((b) => shape(b));
const gauss = (r: Rand) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

function record(kind: Trouble, r: Rand): Recording {
  const beat = Math.floor(r() * BEATS.length), clean = SAVED[beat];
  if (kind === 'static') return { beat, clean, trouble: clean.map(() => gauss(r)) };
  if (kind === 'late') { const moved = shape(BEATS[beat], r() * Math.PI * 2); return { beat, clean, trouble: clean.map((x, i) => moved[i] - x + gauss(r) * 1.4) }; }
  if (kind === 'flipped') return { beat, clean, trouble: clean.map((x) => -2 * x + gauss(r) * 1.4) };
  if (kind === 'spikes') { const hit = clean.map(() => 0); for (let k = 0; k < 5; k++) hit[Math.floor(r() * POINTS)] = r() < 0.5 ? -1 : 1; return { beat, clean, trouble: hit }; }
  const a = r() * Math.PI * 2, up = r() < 0.5 ? -1 : 1;
  return { beat, clean, trouble: AT.map((t) => up * (t / Math.PI - 1) + 0.5 * Math.sin(t + a)) };
}
export const recordings = (kind: Trouble, r: Rand = Math.random) => Array.from({ length: TESTS }, () => record(kind, r));
export const mixed = (x: Recording, size: number) => x.clean.map((c, i) => c + x.trouble[i] * size);

const top = (v: number[]) => v.indexOf(Math.max(...v));
const middle = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1];
const matcher = (v: number[]) => top(SAVED.map((s) => s.reduce((sum, x, i) => sum + x * v[i], 0)));
const rhythm = (v: number[]) => top(BEATS.map((b) => { let c = 0, s = 0; v.forEach((x, i) => { c += x * Math.cos(b * AT[i]); s += x * Math.sin(b * AT[i]); }); return c * c + s * s; }));
function counter(v: number[]) {
  const calm = v.map((_, i) => middle(v.slice(Math.max(0, i - 2), i + 3))), mid = middle(calm);
  let turns = 0;
  calm.forEach((x, i) => { if (x > mid !== calm.at(i - 1)! > mid) turns++; });
  return top(BEATS.map((b) => -Math.abs(turns / 2 - b)));
}
/** For each machine: which recordings it named correctly. */
const ASK = [matcher, rhythm, counter];
export const testOne = (m: number, set: Recording[], size: number) => set.map((x) => ASK[m](mixed(x, size)) === x.beat);
export const test = (set: Recording[], size: number) => ASK.map((_, m) => testOne(m, set, size));
export const score = (right: boolean[]) => right.filter(Boolean).length;
