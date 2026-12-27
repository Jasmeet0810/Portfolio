import { useMemo, useRef, useState } from 'react';
import { MACHINES, mixed, recordings, score, test, TROUBLES, type Trouble } from './machines';
import type { Race as View } from './stage3d';
import { useStage } from './useStage';

type Car = { name: string; how: string };
type Heat = { name: string; about: string; cars: Car[]; runs: number[][]; ends: number[]; before?: number[]; after?: number[] };
const PAPER: Heat = {
  name: 'The real test', about: 'The three designs from my paper, on people they have never met. Who copes best?',
  cars: [{ name: 'LSTM', how: 'Reads step by step and remembers' }, { name: 'Transformer', how: 'Looks at every moment at once' }, { name: 'CNN-LSTM', how: 'Finds small patterns first' }],
  runs: [[0, 43.4], [0, 45], [0, 55.4]], ends: [43.4, 45, 55.4],
};
const line = (v: number[], tall: number) => v.map((y, i) => `${i ? 'L' : 'M'}${((i / (v.length - 1)) * 600).toFixed(1)} ${(50 - (Math.max(-tall, Math.min(tall, y)) / tall) * 46).toFixed(1)}`).join('');
function heat(kind: Trouble): Heat {
  const { name, about, size } = TROUBLES[kind], set = recordings(kind), right = test(set, size), after = mixed(set[0], size);
  return { name, about, cars: MACHINES, ends: right.map(score), before: set[0].clean, after, runs: right.map((r) => { let far = 0; return [0, ...r.map((ok) => (far += ok ? 1 : 0))]; }) };
}
const card = () => { const all = Object.keys(TROUBLES) as Trouble[], out: Trouble[] = []; while (out.length < 4) out.push(...all.splice(Math.floor(Math.random() * all.length), 1)); return [...out.map(heat), PAPER]; };

export function Race() {
  const [heats, setHeats] = useState(card), [n, setN] = useState(0), [pick, setPick] = useState<number | null>(null), [phase, setPhase] = useState<'pick' | 'race' | 'done'>('pick'), [got, setGot] = useState<boolean[]>([]);
  const over = n === heats.length, now = heats[Math.min(n, heats.length - 1)], most = Math.max(...now.ends), done = phase === 'done';
  const view = useMemo<View>(() => ({ runs: now.runs, going: phase !== 'pick', back: pick, winners: phase === 'done' ? now.ends.map((x) => x === Math.max(...now.ends)) : null }), [now, phase, pick]);
  const finish = useRef(() => {}), load = useRef(() => import('./stage3d').then((m) => (el: HTMLElement) => m.createRace(el, () => finish.current())));
  const { host, flat } = useStage(load.current, view);
  const settle = () => { if (phase === 'done' || pick === null) return; setPhase('done'); setGot((g) => [...g, now.ends[pick] === most]); };
  finish.current = settle;
  const go = () => { if (pick === null || phase !== 'pick') return; if (flat) settle(); else setPhase('race'); };
  const next = () => { setN(n + 1); setPick(null); setPhase('pick'); };
  const replay = () => { setHeats(card()); setGot([]); setN(0); setPick(null); setPhase('pick'); host.current?.focus({ preventScroll: true }); };
  const hits = got.filter(Boolean).length, won = now.cars.filter((_, i) => now.ends[i] === most).map((c) => c.name).join(' and '), tall = 3;
  return (
    <section className="bluff game" aria-labelledby="race"><div className="wrap">
      <div className="bluff-head">
        <h2 id="race">Back a machine.</h2><p>Every race breaks the recordings in a new way. Read the problem, then bet on who copes best.</p>
        <ol className="score" aria-label="Races">{heats.map((h, i) => <li key={h.name} className={got[i] === undefined ? (i === n ? 'here' : '') : got[i] ? 'yes' : 'no'}><span className="sr">Race {i + 1}: {got[i] === undefined ? 'not run' : got[i] ? 'won' : 'lost'}</span></li>)}</ol>
      </div>
      <div className={`arena ${over ? 'ended' : ''} ${flat ? 'flat' : ''}`} ref={host} tabIndex={-1}>
        {!over && <p className="gauge"><b>Race {n + 1} of {heats.length}</b><span>{now === PAPER ? 'From my paper' : 'Running live'}</span></p>}
        {!over && <dl className="lanes">{now.cars.map((c, i) => <div key={c.name} data-spot={i} data-from="start" className={done ? (now.ends[i] === most ? 'real' : i === pick ? 'fake' : '') : ''}><dt>{c.name}</dt>{done && <dd>{now.ends[i]}%</dd>}</div>)}</dl>}
        {over && (
          <div className="ending" role="status">
            <p className="versus"><span><b>{hits}</b>of {heats.length} bets won</span></p>
            <p className="big-line">{hits === heats.length ? 'You read every one of them.' : hits > 2 ? 'You know your machines.' : 'Noise is hard to predict.'}</p>
            <p>No machine wins every race. That’s why I test a model on messy data before I trust it.</p>
            <button className="btn solid" ref={(b) => b?.focus({ preventScroll: true })} onClick={replay}>Race again</button>
          </div>
        )}
      </div>
      <div className="deck bets" hidden={over}>
        <div className="problem"><h3>{now.name}</h3><p>{now.about}</p>{now.before && now.after && <svg viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true"><path className="was" d={line(now.before, tall)} /><path d={line(now.after, tall)} /></svg>}</div>
        <div className="tools" role="group" aria-label="Pick a machine">{now.cars.map((c, i) => <button key={c.name} aria-pressed={pick === i} aria-disabled={phase !== 'pick'} onClick={() => { if (phase === 'pick') setPick(i); }}><b>{c.name}</b><span>{c.how}</span></button>)}</div>
        {done ? <button className="btn solid go" onClick={next}>{n === heats.length - 1 ? 'See my score' : 'Next race'}</button> : <button className="btn solid go" aria-disabled={pick === null || phase === 'race'} onClick={go}>{phase === 'race' ? 'Racing' : pick === null ? 'Pick a machine' : 'Start the race'}</button>}
        <p className="says" aria-live="polite">{done && !over ? <><b>{now.ends[pick!] === most ? 'Good bet.' : 'Not this time.'}</b> {won} came out on top with {most}%.</> : pick !== null && phase === 'pick' && !over ? <><b>{now.cars[pick].name}:</b> {now.cars[pick].how.toLowerCase()}.</> : ''}</p>
      </div>
      <p className="fine">The first four races use the same small programs as the towers. The last one is a later test of the models from my paper. There, guessing gets about 50%.</p>
    </div></section>
  );
}
