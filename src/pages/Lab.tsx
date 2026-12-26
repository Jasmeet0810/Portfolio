import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { embed, loadEmbedder, search, tokenize, type Embedder } from '../embed';
import { network } from '../city/formations';
import { Stage } from '../city/City';
import { parseNet, run, toMnist, type Layer } from '../net';
import { Effects } from '../Effect';
import { usePage } from '../ui';

function Pad({ onRead }: { onRead: (o: Float32Array[] | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const net = useRef<Layer[]>();
  const pen = useRef<[number, number] | null>(null);
  const [empty, setEmpty] = useState(true);
  const [failed, setFailed] = useState(false);
  const read = useCallback(() => {
    const x = ref.current && toMnist(ref.current);
    onRead(x && net.current ? run(net.current, x) : null);
  }, [onRead]);
  useEffect(() => {
    fetch('/digits.bin').then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.arrayBuffer(); })
      .then((b) => { net.current = parseNet(b); read(); }).catch(() => setFailed(true));
  }, [read]);
  const line = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!pen.current) return;
    const r = e.currentTarget.getBoundingClientRect(), g = ref.current!.getContext('2d', { willReadFrequently: true })!;
    const p: [number, number] = [((e.clientX - r.left) / r.width) * 280, ((e.clientY - r.top) / r.height) * 280];
    if (isNaN(pen.current[0])) pen.current = p;
    g.lineWidth = 22; g.lineCap = 'round'; g.strokeStyle = '#14181d';
    g.beginPath(); g.moveTo(...pen.current); g.lineTo(p[0] + 0.01, p[1]); g.stroke();
    pen.current = p;
    read();
  };
  return (
    <div className="pad">
      <canvas ref={ref} width={280} height={280} role="img" aria-label="Drawing area. Draw a digit from 0 to 9 with a mouse or finger."
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pen.current = [NaN, NaN]; setEmpty(false); line(e); }}
        onPointerMove={line} onPointerUp={() => (pen.current = null)} onPointerCancel={() => (pen.current = null)} />
      {(empty || failed) && <span className="hint">{failed ? 'The model didn’t load. Refresh to try again.' : 'Draw a number, 0 to 9'}</span>}
      <button className="btn" onClick={() => { ref.current!.getContext('2d')!.clearRect(0, 0, 280, 280); setEmpty(true); onRead(null); }}>Clear</button>
    </div>
  );
}

const SAMPLE = `The tenant pays the security deposit before the keys are handed over. The deposit is five percent of the yearly rent. It is returned within thirty days of the tenant moving out, less the cost of any damage.
Rent is paid in four cheques, one every quarter. A cheque that bounces adds a fee of 500 dirhams.
The landlord fixes the air conditioning, plumbing and any fault in the building. The tenant looks after small repairs that cost less than 300 dirhams.
Pets are allowed if the landlord agrees in writing. To leave early, the tenant gives two months of notice and pays one month of rent.`;

function Bench() {
  const [e, setE] = useState<Embedder | null>(null);
  const [failed, setFailed] = useState(false);
  const [doc, setDoc] = useState(SAMPLE);
  const [q, setQ] = useState('Is my dog allowed?');
  const [size, setSize] = useState(2);
  useEffect(() => { loadEmbedder().then(setE).catch(() => setFailed(true)); }, []);
  const chunks = useMemo(() => {
    const s = doc.match(/[^.!?\n]+[.!?]*/g)?.map((x) => x.trim()).filter(Boolean) ?? [];
    const out: string[] = [];
    for (let i = 0; i < s.length; i += size) out.push(s.slice(i, i + size).join(' '));
    return out;
  }, [doc, size]);
  const vecs = useMemo(() => (e ? chunks.map((c) => embed(e, c)) : []), [e, chunks]);
  const hits = useMemo(() => (e && q.trim() && chunks.length ? search(e, q, chunks, vecs) : []), [e, q, chunks, vecs]);
  const tokens = useMemo(() => (e ? tokenize(e, doc).length : 0), [e, doc]);
  const score = (i: number) => hits.find((h) => h.i === i)?.score ?? 0;
  return (
    <div className="bench">
      <div>
        <label htmlFor="doc">Your document</label>
        <textarea id="doc" value={doc} maxLength={12000} onChange={(x) => setDoc(x.target.value)} spellCheck={false} />
        <p className="fine">The sample is made up. Paste your own if you like. It never leaves your device.</p>
      </div>
      <div>
        <label htmlFor="ask">Your question</label>
        <input id="ask" value={q} maxLength={200} onChange={(x) => setQ(x.target.value)} autoComplete="off" />
        <label htmlFor="size">Sentences per chunk: {size}</label>
        <input id="size" type="range" min={1} max={5} value={size} onChange={(x) => setSize(+x.target.value)} />
        <p className="fine" role="status">{failed ? 'The search model didn’t load. Refresh to try again.' : e ? `${tokens} tokens, ${chunks.length} ${chunks.length === 1 ? 'chunk' : 'chunks'}. Darker means a closer match.` : 'Loading the search model…'}</p>
        <ol className="chunks">{chunks.map((c, i) => (
          <li key={i} className={hits[0]?.i === i && hits[0].score > 0.12 ? 'top' : ''} style={{ '--s': Math.min(1, score(i) * 1.3) } as React.CSSProperties}><p>{c}</p><span>{score(i).toFixed(2)}</span></li>
        ))}</ol>
      </div>
    </div>
  );
}

export default function Lab() {
  usePage('Lab, Jasmeet Kaur');
  const { hash } = useLocation();
  const [out, setOut] = useState<Float32Array[] | null>(null);
  useEffect(() => { if (hash) document.querySelector(hash)?.scrollIntoView(); }, [hash]);
  const probs = out?.[2];
  const best = probs ? probs.indexOf(Math.max(...probs)) : -1;
  const hot = useMemo(() => {
    if (!out) return null;
    const h = new Float32Array(202);
    out.forEach((l, n) => { const max = Math.max(...l, 1e-6); l.forEach((v, i) => (h[(n > 1 ? 192 : n * 128) + i] = Math.pow(v / max, 0.8))); });
    return h;
  }, [out]);
  return (
    <>
      <section className="wrap lab">
        <div>
          <h1>Lab</h1>
          <p className="lead">Draw a number and watch a neural network light up. I trained it myself. Every building is a neuron, and it rises when it fires.</p>
          <Pad onRead={setOut} />
          <p className="verdict" aria-live="polite">{best < 0 ? 'Waiting for your drawing' : <>I read <b>{best}</b> with {probs![best] > 0.99 ? 'over 99' : Math.round(probs![best] * 100)}% confidence</>}</p>
        </div>
        <Stage id="network" build={network} hot={hot}>
          {Array.from({ length: 10 }, (_, i) => <span key={i} className={`tag num ${i === best ? 'you' : ''}`} data-node={192 + i} data-side="end">{i}</span>)}
          <Effects />
        </Stage>
      </section>
      <div className="sheet">
        <section className="wrap facts">
          <p>784 pixels go in, 10 scores come out, with 128 and then 64 neurons doing the thinking in between. It gets 98.9% of the standard MNIST test digits right and weighs just 110 KB.</p>
        </section>
        <section id="bench" className="wrap">
          <h2>Search by meaning, not by keyword</h2>
          <p className="sub">This is the engine room of a RAG system. The sample never says “dog”, yet the search goes straight to the clause about pets. Drag the chunk size and watch the ranking shift.</p>
          <Bench />
        </section>
      </div>
    </>
  );
}
