/**
 * Semantic search that runs in the visitor's browser.
 * Word vectors: minishlab/potion-base-2M (MIT), 64 dimensions, stored as int8.
 */
const DIM = 64;
export type Embedder = { vocab: Map<string, number>; m: Int8Array };

export const makeEmbedder = (vocab: string, weights: ArrayBuffer): Embedder => ({
  vocab: new Map(vocab.split(/\r?\n/).map((t, i) => [t, i])),
  m: new Int8Array(weights),
});

let loading: Promise<Embedder> | undefined;
export function loadEmbedder() {
  loading ??= Promise.all([get('/vocab.txt').then((r) => r.text()), get('/embed.bin').then((r) => r.arrayBuffer())])
    .then(([v, b]) => makeEmbedder(v, b))
    .catch((e) => { loading = undefined; throw e; });
  return loading;
}
const get = async (url: string) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r;
};

/** BERT-style WordPiece: split on spaces and punctuation, then longest match first. */
export function tokenize(e: Embedder, text: string): string[] {
  const words = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’‘]/g, "'").match(/[a-z0-9]+|[^\sa-z0-9]/g) ?? [];
  return words.flatMap((w) => {
    const out: string[] = [];
    for (let at = 0; at < w.length;) {
      let end = w.length;
      while (end > at && !e.vocab.has((at ? '##' : '') + w.slice(at, end))) end--;
      if (end === at) return [];
      out.push((at ? '##' : '') + w.slice(at, end));
      at = end;
    }
    return out;
  });
}

export function embed(e: Embedder, text: string): Float32Array {
  const v = new Float32Array(DIM);
  for (const t of tokenize(e, text)) {
    const row = e.vocab.get(t)! * DIM;
    for (let i = 0; i < DIM; i++) v[i] += e.m[row + i];
  }
  const n = Math.hypot(...v) || 1;
  return v.map((x) => x / n);
}
export const cosine = (a: Float32Array, b: Float32Array) => a.reduce((s, x, i) => s + x * b[i], 0);

const STOP = new Set('a an and are as at be been can did do does for from had has have her hers his how i in is it its jasmeet jasmeets kaur me my of on or s she so that the their them they this to was were what when where which who why will with you your yours worked used use know tell about any give show'.split(' '));
const words = (t: string) => (t.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => !STOP.has(w)).map((w) => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '') : w));

export type Hit = { i: number; score: number };
/** Hybrid search: vector similarity, plus a lift when rare words match exactly. */
export function search(e: Embedder, query: string, texts: string[], vecs: Float32Array[]): Hit[] {
  const q = embed(e, words(query).length ? query : 'about me: Jasmeet, AI engineer');
  const bags = texts.map((t) => new Set(words(t)));
  const terms = [...new Set(words(query))];
  const idf = terms.map((t) => Math.log(1 + texts.length / (1 + bags.filter((b) => b.has(t)).length)));
  const total = idf.reduce((a, b) => a + b, 0) || 1;
  return vecs
    .map((v, i) => ({ i, score: 0.65 * Math.max(0, cosine(q, v)) + 0.35 * (terms.reduce((s, t, k) => s + (bags[i].has(t) ? idf[k] : 0), 0) / total) }))
    .sort((a, b) => b.score - a.score);
}

/** First three principal components, spread evenly per axis so points don't pile up. */
export function project3(vecs: Float32Array[]) {
  const n = vecs.length;
  const mean = new Float32Array(DIM).map((_, d) => vecs.reduce((s, v) => s + v[d], 0) / n);
  const X = vecs.map((v) => v.map((x, d) => x - mean[d]));
  const axes: Float32Array[] = [];
  for (let a = 0; a < 3; a++) {
    let w = new Float32Array(DIM).map((_, d) => Math.sin(d * 12.9 + a * 7.3));
    for (let it = 0; it < 80; it++) {
      const next = new Float32Array(DIM);
      for (const x of X) { const c = cosine(x, w); for (let d = 0; d < DIM; d++) next[d] += c * x[d]; }
      for (const p of axes) { const c = cosine(next, p); for (let d = 0; d < DIM; d++) next[d] -= c * p[d]; }
      const len = Math.hypot(...next) || 1;
      w = next.map((x) => x / len);
    }
    axes.push(w);
  }
  const sorted = axes.map((w) => X.map((x) => cosine(x, w)).sort((p, q) => p - q));
  return (v: Float32Array): [number, number, number] => {
    const x = v.map((y, d) => y - mean[d]);
    return axes.map((w, a) => {
      const c = cosine(x, w), s = sorted[a];
      let k = s.findIndex((y) => y >= c);
      if (k < 0) k = n - 1;
      const f = k > 0 ? k - 1 + Math.min(1, (c - s[k - 1]) / (s[k] - s[k - 1] || 1)) : 0;
      return (f / (n - 1)) * 2 - 1;
    }) as [number, number, number];
  };
}
