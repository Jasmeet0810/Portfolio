import { useEffect, useMemo, useRef, useState } from 'react';
import { MACHINES, recordings, score, testOne, TESTS } from './machines';
import type { Towers } from './stage3d';
import { useStage } from './useStage';

const PASS = 70, STEP = 0.05, KEY = 'stop-best', FULL = MACHINES.length * 100, load = () => import('./stage3d').then((m) => m.createTowers);
/** Seconds until each tower would fall. Every round is quicker. */
const TIME = [7, 5, 3.6];
const best = () => { try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; } };
const NONE = Array<boolean>(TESTS).fill(false), ALL = Array<boolean>(TESTS).fill(true);
/** One round: fresh recordings, and the first noise level at which this machine drops below the line. */
function deal(m: number) {
  const set = recordings('static'), at = (step: number) => testOne(m, set, step * STEP);
  let limit = 1;
  while (score(at(limit)) >= PASS && limit < 400) limit++;
  return { at, limit, time: TIME[m] * (0.75 + Math.random() * 0.5) };
}
type Result = { points: number; right: boolean[]; stopped: number };

export function Topple() {
  const [n, setN] = useState(0), [round, setRound] = useState(() => deal(0)), [step, setStep] = useState(0), [phase, setPhase] = useState<'ready' | 'rising' | 'done'>('ready'), [got, setGot] = useState<Result[]>([]), [record, setRecord] = useState(best);
  const over = n === MACHINES.length, live = useRef(0), ended = useRef(0), now = useMemo(() => round.at(step), [round, step]);
  const view = useMemo<Towers>(() => ({
    right: MACHINES.map((_, m) => got[m]?.right ?? (m === n ? now : ALL)),
    state: MACHINES.map((_, m) => (got[m] ? (got[m].points ? 'safe' : 'fell') : m === n ? 'live' : 'idle')),
  }), [got, n, now]);
  const { host, flat } = useStage(load, view), total = got.reduce((a, b) => a + b.points, 0);

  const end = (at: number) => {
    const fell = at >= round.limit, next = [...got, { points: fell ? 0 : Math.round((at / round.limit) * 100), right: fell ? NONE : round.at(at), stopped: at }], sum = next.reduce((a, b) => a + b.points, 0);
    ended.current = performance.now(); setStep(at); setPhase('done'); setGot(next);
    if (next.length === MACHINES.length && sum > record) { setRecord(sum); try { localStorage.setItem(KEY, String(sum)); } catch { /* private mode */ } }
  };
  const finish = useRef(end);
  useEffect(() => { finish.current = end; });
  useEffect(() => {
    if (phase !== 'rising') return;
    const from = performance.now(); let id = 0;
    const tick = () => {
      const at = Math.min(round.limit, Math.floor(round.limit * ((performance.now() - from) / 1000 / round.time) ** 1.25));
      if (at !== live.current) { live.current = at; setStep(at); }
      if (at >= round.limit) finish.current(at); else id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [phase, round]);

  const deck = (m: number) => { live.current = 0; setN(m); setStep(0); setPhase('ready'); if (m < MACHINES.length) setRound(deal(m)); };
  const press = () => {
    if (phase === 'ready') setPhase('rising');
    else if (phase === 'rising') end(live.current);
    // A late tap on Stop must not skip the result.
    else if (performance.now() - ended.current > 600) deck(n + 1);
  };
  const replay = () => { setGot([]); deck(0); host.current?.focus({ preventScroll: true }); };
  const last = got[n], x = (s: number) => `${(s * STEP).toFixed(2)}×`;
  return (
    <section className="bluff game plain" aria-labelledby="topple"><div className="wrap">
      <div className="bluff-head">
        <h2 id="topple">Stop before it falls.</h2><p>The noise keeps rising and the tower keeps losing blocks. Press Stop as late as you dare, before it sinks below the orange line.</p>
        <ol className="score" aria-label="Towers">{MACHINES.map((m, i) => <li key={m.name} className={got[i] ? (got[i].points ? 'yes' : 'no') : i === n ? 'here' : ''}><span className="sr">{m.name}: {got[i] ? `${got[i].points} points` : 'not played'}</span></li>)}</ol>
      </div>
      <div className={`arena ${over ? 'ended' : ''} ${flat ? 'flat' : ''} ${phase === 'rising' ? 'rising' : ''}`} ref={host} tabIndex={-1} onPointerDown={() => { if (phase === 'rising') press(); }}>
        {!over && <p className="gauge"><b>Tower {n + 1} of {MACHINES.length}</b><span>Noise {x(step)}</span></p>}
        {!over && <dl className="plates">{MACHINES.map((m, i) => <div key={m.name} data-spot={i} className={got[i] ? (got[i].points ? 'real' : 'fake') : i === n ? '' : 'wait'}><dt>{m.name}</dt><dd>{got[i] ? `+${got[i].points}` : i === n ? `${score(now)}%` : 'Next'}</dd></div>)}</dl>}
        {over && (
          <div className="ending" role="status">
            <p className="versus"><span><b>{total}</b>of {FULL} points</span></p>
            <p className="big-line">{total >= 255 ? 'Nerves of steel.' : total >= 170 ? 'Good timing.' : 'The noise got you.'}</p>
            <p>The {MACHINES[0].name} took far more noise than the {MACHINES[2].name}. That gap is what my paper measures, with real models.</p>
            <button className="btn solid" ref={(b) => b?.focus({ preventScroll: true })} onClick={replay}>Play again</button>
          </div>
        )}
      </div>
      <div className="deck stopper" hidden={over}>
        <button className={`btn solid go ${phase === 'rising' ? 'stop' : ''}`} onClick={press}>{phase === 'ready' ? 'Start the noise' : phase === 'rising' ? 'Stop!' : n === MACHINES.length - 1 ? 'See my score' : 'Next tower'}</button>
        <p className="says" aria-live="polite">{phase === 'ready' ? <><b>{MACHINES[n]?.name}.</b> {n ? 'This one falls faster.' : 'Stay above 70%.'}</> : phase === 'rising' ? 'Wait for it…' : !last ? '' : last.points ? <><b>+{last.points} points.</b> You stopped at {x(last.stopped)}. It would have fallen at {x(round.limit)}.</> : <><b>Too late.</b> It fell at {x(round.limit)}. No points this time.</>}</p>
      </div>
      <p className="fine">{record > 0 && <b>Your best: {record} of {FULL}. </b>}These are three small programs, reading {TESTS} drawn recordings live in your browser. They aren’t the models from my paper.</p>
    </div></section>
  );
}
