import { useEffect, useMemo, useRef, useState } from 'react';
import { again as recordAgain, heard, makeRound, match, NOISE, path, smooth } from './waves';
import type { createSignal } from './signal3d';

const NAMES = ['A', 'B', 'C'], ROUNDS = NOISE.length, KEY = 'signal-best';
const best = () => { try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; } };
const Line = ({ d }: { d: string }) => <svg viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true"><path d={d} /></svg>;
type Result = { you: boolean; machine: boolean };
const deal = (n: number) => { const round = makeRound(n), raw = round.traces.map(heard); return { ...round, raw, now: raw }; };

export function Signal() {
  const [n, setN] = useState(0), [deck, setDeck] = useState(() => deal(0)), [aim, setAim] = useState<number | null>(null), [pick, setPick] = useState<number | null>(null);
  const [got, setGot] = useState<Result[]>([]), [tools, setTools] = useState({ again: 2, smooth: 2 }), [used, setUsed] = useState(false), [record, setRecord] = useState(best), [flat, setFlat] = useState(false);
  const host = useRef<HTMLDivElement>(null), stage = useRef<ReturnType<typeof createSignal> | null>(null), choose = useRef<(i: number) => void>(() => {});
  const { traces, answer, raw, now } = deck, done = pick !== null, over = n === ROUNDS, target = traces[answer].wave;
  const scores = useMemo(() => raw.map((v) => match(v, target)), [raw, target]), machine = scores.indexOf(Math.max(...scores));
  const shown = useMemo(() => (done ? traces.map((t) => t.wave) : now), [done, traces, now]);
  const view = useMemo(() => ({ streets: shown, target, aim, answer: done ? answer : null, wrong: done && pick !== answer ? pick : null, noise: NOISE[Math.min(n, ROUNDS - 1)] }), [shown, target, aim, done, answer, pick, n]);
  const latest = useRef(view);
  useEffect(() => { latest.current = view; stage.current?.show(view); choose.current = (i) => { if (!done && !over) setAim(i); }; }, [view, done, over]);

  // The 3D part loads when the game is close to the screen.
  useEffect(() => {
    const el = host.current!; let gone = false;
    const near = new IntersectionObserver((all) => {
      if (!all[all.length - 1].isIntersecting) return;
      near.disconnect();
      import('./signal3d').then((m) => { if (gone) return; stage.current = m.createSignal(el, (i) => choose.current(i)); stage.current.show(latest.current); }).catch(() => setFlat(true));
    }, { rootMargin: '500px' });
    near.observe(el);
    return () => { gone = true; near.disconnect(); stage.current?.stop(); stage.current = null; };
  }, []);

  const lock = () => {
    if (aim === null || done) return;
    const next = [...got, { you: aim === answer, machine: machine === answer }], hits = next.filter((x) => x.you).length;
    setPick(aim); setGot(next);
    if (hits > record) { setRecord(hits); try { localStorage.setItem(KEY, String(hits)); } catch { /* private mode */ } }
  };
  const start = (k: number) => { setN(k); setPick(null); setAim(null); setUsed(false); if (k < ROUNDS) setDeck(deal(k)); };
  const replay = () => { setGot([]); setTools({ again: 2, smooth: 2 }); start(0); host.current?.focus({ preventScroll: true }); };
  const use = (tool: 'again' | 'smooth') => {
    if (done || used || !tools[tool]) return;
    setTools({ ...tools, [tool]: tools[tool] - 1 }); setUsed(true);
    setDeck({ ...deck, now: now.map((v, i) => (tool === 'smooth' ? smooth(v) : recordAgain(v, traces[i], n))) });
  };
  const you = got.filter((x) => x.you).length, rival = got.filter((x) => x.machine).length;

  return (
    <section className="bluff signal"><div className="wrap">
      <div className="bluff-head">
        <h2>Find the signal.</h2>
        <p>One street hides the wave of light. Hold the light over each street, then lock in your answer. Drag to turn the city.</p>
        <ol className="score" aria-label="Rounds">{NOISE.map((x, i) => <li key={x} className={got[i] === undefined ? (i === n ? 'here' : '') : got[i].you ? 'yes' : 'no'}><span className="sr">Round {i + 1}: {got[i] === undefined ? 'not played' : got[i].you ? 'found' : 'missed'}</span></li>)}</ol>
      </div>
      <div className={`arena ${over ? 'ended' : ''} ${flat ? 'flat' : ''}`} ref={host} tabIndex={-1}>
        {flat && <div className="flat-lines"><p>Find this<Line d={path(target)} /></p>{shown.map((v, i) => <p key={i}>{NAMES[i]}{done && ` ${scores[i]}% match`}<Line d={path(v)} /></p>)}</div>}
        {!over && <p className="gauge"><b>Round {n + 1} of {ROUNDS}</b><span>Noise {NOISE[n]}× the signal</span></p>}
        {!over && !flat && NAMES.map((x, i) => <span key={x} data-row={i} className={`street ${done && i === answer ? 'real' : done && i === pick ? 'fake' : ''}`} aria-hidden="true">{x}{done && <em>{scores[i]}% match</em>}</span>)}
        {over && (
          <div className="ending" role="status">
            <p className="versus"><span><b>{you}</b>You</span><span><b>{rival}</b>The machine</span></p>
            <p className="big-line">{you > rival ? 'You beat the machine. Take a bow.' : you === rival ? 'A draw. Your eyes are that good.' : 'The machine wins this one.'}</p>
            <p>It has no eyes. It compares all 64 towers with the light at once, so noise fools it less. The LSTM in my paper held on too: 98.6% with noise added, while the CNN-LSTM dropped to 85.3%.</p>
            <button className="btn solid" ref={(b) => b?.focus({ preventScroll: true })} onClick={replay}>Play again</button>
          </div>
        )}
      </div>
      <div className="deck" hidden={over}>
        {!over && (<>
          <div className="pads" role="group" aria-label="Hold the light over a street">{NAMES.map((x, i) => <button key={x} aria-pressed={(done ? pick : aim) === i} aria-disabled={done} onClick={() => choose.current(i)}>Street {x}</button>)}</div>
          <div className="tools" role="group" aria-label="Tools, one per round">
            <button aria-disabled={done || used || !tools.again} onClick={() => use('again')}><b>Record again</b><span>Averages two recordings. {tools.again} left</span></button>
            <button aria-disabled={done || used || !tools.smooth} onClick={() => use('smooth')}><b>Smooth it</b><span>Blends each tower with its neighbours. {tools.smooth} left</span></button>
          </div>
          {done ? <button className="btn solid go" onClick={() => start(n + 1)}>{n === ROUNDS - 1 ? 'See who won' : 'Turn up the noise'}</button> : <button className="btn solid go" aria-disabled={aim === null} onClick={lock}>{aim === null ? 'Pick a street' : `Lock in ${NAMES[aim]}`}</button>}
        </>)}
        <p className="says" aria-live="polite">{over ? '' : done ? <><b>{pick === answer ? 'Found it.' : `It was ${NAMES[answer]}.`}</b> The machine {machine === answer ? 'got it right' : `picked ${NAMES[machine]} and missed`}.</> : used ? 'One tool per round. Look again.' : ''}</p>
      </div>
      <p className="fine">{record > 0 && <b>Your best: {record} of {ROUNDS}. </b>}These waves are drawn by code. It’s a game, not a health test.</p>
    </div></section>
  );
}
