import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CORPUS } from './corpus';
import { cosine, embed, tokenize, type Embedder } from './embed';

const MATCH = 0.5, BLUFF = '"I won’t bluff."';
const K = ({ children }: { children: string }) => <b className="k">{children}</b>;
const CODE = [
  <><K>function</K> answer(question) {'{'}</>,
  <>{'  '}<K>const</K> tokens = tokenize(question)</>,
  <>{'  '}<K>const</K> vector = embed(tokens)</>,
  <>{'  '}<K>const</K> ranked = search(vector, facts)</>,
  <>{'  '}<K>const</K> best = ranked[0]</>,
  <>{'  '}<K>if</K> (best.score &lt; <b className="n">{MATCH}</b>) {'{'}</>,
  <>{'    '}<K>return</K> <b className="s">{BLUFF}</b></>,
  <>{'  }'}</>,
  <>{'  '}<K>return</K> best.text</>,
  <>{'}'}</>,
];
const TRIES = ['can you search long contracts', 'a chatbot that remembers me', 'chicken biryani recipe'];

/** The search behind this site, one line at a time. Every value shown is computed here, not written in. */
export function Debugger({ e, vecs }: { e: Embedder; vecs: Float32Array[] }) {
  const [q, setQ] = useState(TRIES[0]), [at, setAt] = useState(0), [running, setRunning] = useState(false);
  const run = useMemo(() => {
    const tokens = tokenize(e, q), v = embed(e, q);
    const ranked = vecs.map((x, i) => ({ i, score: cosine(v, x) })).sort((a, b) => b.score - a.score);
    return { tokens, v, ranked, low: ranked[0].score < MATCH };
  }, [e, vecs, q]);
  /** The lines this question visits, in order. */
  const path = [0, 1, 2, 3, 4, 5, run.low ? 6 : 8, 9], end = path.length - 1, done = at === end;
  useEffect(() => {
    if (!running) return;
    if (at >= end) { setRunning(false); return; }
    const t = setTimeout(() => setAt(at + 1), 480);
    return () => clearTimeout(t);
  }, [running, at, end]);
  const ask = (s: string) => { setQ(s); setAt(0); setRunning(false); };
  const vars = [
    ['question', `"${q}"`],
    ['tokens', `[${run.tokens.map((t) => `"${t}"`).join(', ')}]`],
    ['vector', `[${[...run.v.slice(0, 5)].map((n) => n.toFixed(2)).join(', ')}, … 59 more]`],
    ['ranked', run.ranked.slice(0, 3).map((h) => `${h.score.toFixed(2)}  ${CORPUS[h.i].title}`).join('\n')],
    ['best.score', run.ranked[0].score.toFixed(2)],
  ].slice(0, Math.max(1, at));
  return (
    <section className="debugger"><div className="wrap">
      <h2>Step through my search code, live.</h2>
      <p className="sub">Ask anything, then run it one line at a time. This is the retrieval behind a RAG system, trimmed to ten lines. The values are real, worked out in your browser as you go.</p>
      <label className="sr" htmlFor="dbg">Your question</label>
      <input id="dbg" value={q} maxLength={70} autoComplete="off" onChange={(x) => ask(x.target.value)} />
      <p className="tries">{TRIES.map((t) => <button key={t} aria-pressed={t === q} onClick={() => ask(t)}>{t}</button>)}</p>
      <div className="controls">
        <button className="btn solid" onClick={() => { setRunning(false); setAt(done ? 0 : at + 1); }}>{done ? 'Start over' : 'Step'}</button>
        <button className="btn" onClick={() => { if (running) setRunning(false); else { if (done) setAt(0); setRunning(true); } }}>{running ? 'Pause' : 'Run to the end'}</button>
      </div>
      <div className="dbg">
        <ol className="src code" tabIndex={0} aria-label="Code">{CODE.map((l, i) => <li key={i} className={path[at] === i ? 'now' : ''} aria-current={path[at] === i ? 'step' : undefined}><i aria-hidden="true">{i + 1}</i><span>{l}</span></li>)}</ol>
        <dl className="vars" aria-live="polite">
          {vars.map(([k, v]) => <div key={k}><dt>{k}</dt><dd className="code">{v}</dd></div>)}
          {done && <div className="out"><dt>returns</dt><dd>{run.low ? 'I won’t bluff. ' : CORPUS[run.ranked[0].i].text}{run.low && <Link to="/contact">Ask Jasmeet</Link>}</dd></div>}
        </dl>
      </div>
      <p className="links"><Link to="/lab#bench">Try it on your own document</Link><Link to="/lab">Draw a digit for my neural network</Link></p>
    </div></section>
  );
}
