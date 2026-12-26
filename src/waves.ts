/** The waves behind the Research page game. Drawn by code: no recording and no person's data. */
export const POINTS = 64;
/** How strong the noise is in each round, next to a signal of strength 1. */
export const NOISE = [0.4, 0.7, 1, 1.4, 1.9, 2.6];
export type Trace = { wave: number[]; noise: number[] };
export type Round = { traces: Trace[]; answer: number };
type Rand = () => number;

const level = (v: number[]) => { const r = Math.hypot(...v) / Math.sqrt(v.length); return v.map((x) => x / r); };
function wave(beats: number, r: Rand) {
  const a = r() * Math.PI * 2, b = r() * Math.PI * 2, second = beats * 2 + 1;
  return level(Array.from({ length: POINTS }, (_, i) => { const t = (i / (POINTS - 1)) * Math.PI * 2; return Math.sin(beats * t + a) + 0.45 * Math.sin(second * t + b); }));
}
const gauss = (r: Rand) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const record = (n: number, r: Rand) => level(Array.from({ length: POINTS }, () => gauss(r))).map((x) => x * NOISE[n]);

/** Three signals with different rhythms and equally strong noise. One hides the wave to find. */
export function makeRound(n: number, r: Rand = Math.random): Round {
  const beats = [2, 3, 4, 5, 6];
  const traces = [0, 1, 2].map(() => {
    const [b] = beats.splice(Math.floor(r() * beats.length), 1);
    return { wave: wave(b, r), noise: record(n, r) };
  });
  return { traces, answer: Math.floor(r() * 3) };
}

export const heard = (t: Trace) => t.wave.map((x, i) => x + t.noise[i]);
/** Record the same signal once more and take the average. The wave stays, the noise shrinks. */
export const again = (v: number[], t: Trace, n: number, r: Rand = Math.random) => { const more = record(n, r); return v.map((x, i) => (x + t.wave[i] + more[i]) / 2); };
/** Replace each point with the average of itself and its neighbours. */
export const smooth = (v: number[]) => v.map((_, i) => { const near = v.slice(Math.max(0, i - 2), i + 3); return near.reduce((a, b) => a + b, 0) / near.length; });
/** The machine's method: how closely two signals move together, from 0 to 100. */
export function match(a: number[], b: number[]) {
  const ma = a.reduce((x, y) => x + y, 0) / a.length, mb = b.reduce((x, y) => x + y, 0) / b.length;
  let ab = 0, aa = 0, bb = 0;
  a.forEach((x, i) => { const p = x - ma, q = b[i] - mb; ab += p * q; aa += p * p; bb += q * q; });
  return Math.max(0, Math.round((ab / Math.sqrt(aa * bb)) * 100));
}
/** Scaled so the tallest point is 1 away from the middle. */
export const fit = (v: number[]) => { const top = Math.max(...v.map(Math.abs)); return v.map((x) => x / top); };
export const path = (v: number[]) => fit(v).map((y, i) => `${i ? 'L' : 'M'}${((i / (POINTS - 1)) * 600).toFixed(1)} ${(50 - y * 44).toFixed(1)}`).join('');
