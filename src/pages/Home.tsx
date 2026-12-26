import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { Stage } from '../city/City';
import { skyline, type Vec3 } from '../city/formations';
import { CORPUS, TEXTS } from '../corpus';
import { cosine, embed, loadEmbedder, project3, search, tokenize, type Embedder, type Hit } from '../embed';
import { Journey } from '../Journey';
import { Bluff } from '../Bluff';
import { Commits } from '../Commits';
import { Debugger } from '../Debugger';
import { Verbs } from '../Verbs';
import { DubaiClock } from '../DubaiClock';
import { Effects } from '../Effect';
import { LINKS } from '../data';
import { usePage } from '../ui';

const LINE = 'I’m Jasmeet Kaur, an AI Engineer in Dubai. I build systems that turn messy company data into clear answers.';
const WORDS = LINE.split(' ');
const QUIET = new Set(['I’m', 'Jasmeet', 'Kaur,', 'an', 'in', 'I', 'that', 'turn', 'messy', 'into', 'clear']);
const SAMPLES = ['Have you built RAG systems?', 'How do you stop AI making mistakes?'];
const MATCH = 0.3;
/** How many facts a word connects to. */
const LINES = 7;
/** Facts that get a tall tower. The first four are labelled while nothing is selected. */
const TALL = [2, 1, 10, 5, 4, 7];
type Index = { e: Embedder; vecs: Float32Array[]; points: Vec3[]; words: Float32Array[] };
type Result = { q: string; tokens: number; hits: Hit[]; ms: number; found: boolean };

export default function Home() {
  usePage('Jasmeet Kaur, AI Engineer in Dubai');
  const go = useNavigate();
  const place = useLocation(), how = useNavigationType();
  const [index, setIndex] = useState<Index | null>(null);
  const [failed, setFailed] = useState(false);
  const [q, setQ] = useState('');
  const [pending, setPending] = useState('');
  const [res, setRes] = useState<Result | null>(null);
  const [word, setWord] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const touched = useRef(false);

  useEffect(() => {
    let on = true;
    loadEmbedder().then((e) => {
      const vecs = TEXTS.map((t) => embed(e, t));
      if (on) setIndex({ e, vecs, points: vecs.map(project3(vecs)), words: WORDS.map((w) => embed(e, w.replace(/’s|[.,]/g, ''))) });
    }).catch(() => on && setFailed(true));
    return () => { on = false; };
  }, []);

  // Show the idea once, quietly, until the visitor does something.
  useEffect(() => {
    if (!index || touched.current) return;
    const show = ['data', 'AI', 'answers.'].map((w) => WORDS.indexOf(w));
    let k = 0;
    const timer = setInterval(() => {
      if (touched.current || k >= show.length) { clearInterval(timer); if (!touched.current) setWord(null); return; }
      setWord(show[k++]);
    }, 2600);
    return () => clearInterval(timer);
  }, [index]);

  useEffect(() => {
    if (!index || !pending) return;
    const t = performance.now();
    const hits = search(index.e, pending, TEXTS, index.vecs).slice(0, 6);
    setRes({ q: pending, tokens: tokenize(index.e, pending).length, hits, ms: performance.now() - t, found: hits[0].score >= MATCH });
    setPending('');
    setWord(null);
  }, [index, pending]);

  const build = useMemo(() => (index ? skyline(index.points, TALL) : null), [index]);
  const near = useMemo(() => (index && word !== null ? search(index.e, WORDS[word].replace(/’s/, ''), TEXTS, index.vecs).slice(0, LINES) : null), [index, word]);
  const kin = useMemo(() => (index && word !== null ? index.words.map((w, i) => (i === word || QUIET.has(WORDS[i]) ? 0 : Math.max(0, cosine(w, index.words[word])))) : null), [index, word]);
  const links = near ?? (res?.found ? res.hits : null);
  const hot = useMemo(() => {
    if (!links) return null;
    const h = new Float32Array(CORPUS.length);
    links.forEach((x, k) => (h[x.i] = 1 - k * 0.1));
    return h;
  }, [links]);
  const labels = [...new Set([...(over !== null ? [over] : []), ...(links ? links.map((l) => l.i) : over === null ? TALL.slice(0, 4) : [])])];
  const pick = (i: number | null) => { touched.current = true; setWord(i); };
  const ask = (s: string) => { touched.current = true; setPending(s); };
  const submit = (e: FormEvent) => { e.preventDefault(); if (q.trim()) { ask(q.trim()); setQ(''); } };

  return (
    <>
      {place.state === 'journey' && how !== 'POP' && <Journey key={place.key} />}
      <section className="home">
        <h1 className={`line ${word !== null ? 'reading' : ''}`}>
          <span className="sr">{LINE}</span>
          <span aria-hidden="true" onPointerLeave={() => pick(null)}>
            {WORDS.map((w, i) => {
              const quiet = QUIET.has(w), k = kin?.[i] ?? 0;
              return <span key={i}><span id={word === i ? 'thread-from' : undefined} className={`${quiet ? '' : 'live'} ${word === i ? 'now' : ''}`} style={k > 0.12 ? { backgroundColor: `rgb(var(--mark) / ${Math.min(0.55, k * 0.8)})`, color: 'var(--ink)' } : undefined}
                onPointerEnter={() => !quiet && pick(i)} onClick={() => !quiet && pick(i)}>{w}</span> </span>;
            })}
          </span>
        </h1>
        <p className="start">
          <Link className="btn solid" to="/work">See my work</Link>
          <a className="btn" href={LINKS.resume} download>Resume (PDF)</a>
          <Link className="story" to="/film">Watch my story</Link>
        </p>
        {build ? (
          <Stage id="skyline" build={build} hot={hot} onHover={setOver} className={`home-stage ${over !== null ? 'point' : ''}`} onClick={() => over !== null && go(CORPUS[over].to)}>
            {labels.map((i) => <Link key={i} className="tag" data-node={i} to={CORPUS[i].to}>{CORPUS[i].title}</Link>)}
            <Effects />
          </Stage>
        ) : <div className="home-stage" />}
        <svg className="threads" aria-hidden="true">{links?.map((l, k) => <path key={`${word}-${l.i}`} data-thread={l.i} strokeWidth={2.6 - k * 0.24} pathLength={1} />)}</svg>
        <div className="talk">
          {res && (
            <div className="answer" key={res.q} aria-live="polite">
              <p className="asked">{res.q}</p>
              {res.found ? (
                <>
                  <p className="said"><span id={word === null ? 'thread-from' : undefined}>{CORPUS[res.hits[0].i].text}</span></p>
                  <details><summary>How it found this</summary>
                    <ol className="hits">{res.hits.map((h) => <li key={h.i}><Link to={CORPUS[h.i].to}>{CORPUS[h.i].title}</Link><span>{h.score.toFixed(2)}</span></li>)}</ol>
                    <p>Your question became {res.tokens} tokens, then a 64-number vector. I compared it with {TEXTS.length} facts about my work and kept the closest six, in {res.ms < 1 ? 'under 1' : Math.round(res.ms)} ms. The answer is my own words, retrieved and not generated.</p>
                  </details>
                </>
              ) : <p className="said">I don’t have a solid answer to that, and I won’t bluff. <Link to="/contact">Ask me directly</Link>.</p>}
            </div>
          )}
          <form onSubmit={submit}>
            <label htmlFor="q">Ask about my work</label>
            <div className="field"><input id="q" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" maxLength={160} placeholder="Can you build a chatbot?" /><button className="btn" disabled={failed}>Ask</button></div>
          </form>
          {failed ? <p className="fine">Search didn’t load. Refresh the page to try again.</p> : pending ? <p className="fine" role="status">Loading the search model…</p> : !res && (
            <div className="samples">{SAMPLES.map((s) => <button key={s} onClick={() => ask(s)}>{s}</button>)}</div>
          )}
        </div>
        <DubaiClock />
      </section>

      <div className="sheet">
        <Verbs />
        <Bluff />
        <Commits />
        {index && <Debugger e={index.e} vecs={index.vecs} />}
      </div>
    </>
  );
}
