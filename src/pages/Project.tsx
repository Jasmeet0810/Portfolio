import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { WORK, type Work } from '../data';
import { storeys } from '../city/formations';
import { Stage } from '../city/City';
import { Effects } from '../Effect';
import { Go, usePage } from '../ui';

export default function Project() {
  const { id } = useParams();
  const i = WORK.findIndex((w) => w.id === id);
  if (i < 0) return <Navigate to="/work" replace />;
  return <Case key={id} w={WORK[i]} next={WORK[(i + 1) % WORK.length]} />;
}

function Case({ w, next }: { w: Work; next: Work }) {
  usePage(`${w.name}, Jasmeet Kaur`);
  const n = w.steps.length;
  const [step, setStep] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const build = useMemo(() => storeys(n), [n]);
  const hot = useMemo(() => (step === null ? null : w.steps.map((_, k) => (k === step ? 1 : 0))), [step, w]);
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => { if (step === n - 1) setPlaying(false); else setStep((step ?? -1) + 1); }, step === null ? 0 : 3400);
    return () => clearTimeout(t);
  }, [playing, step, n]);

  return (
    <>
      <section className="case wrap">
        <div className="case-head">
          <Link className="back" to="/work">All work</Link>
          <h1>{w.name}</h1>
          <p className="lead">{w.line}</p>
        </div>
        <Stage id={`storeys-${n}`} build={build} hot={hot} className="case-stage">
          {w.steps.map((s, k) => <button key={s.name} className="tag" data-node={k} data-side="end" aria-pressed={step === k} onClick={() => { setPlaying(false); setStep(k); }}>{s.name}</button>)}
          <Effects />
        </Stage>
        <div className="runner">
          <button className="btn solid" onClick={() => { if (playing) setPlaying(false); else { setStep(null); setPlaying(true); } }}>{playing ? 'Pause' : 'Run it step by step'}</button>
          <p aria-live="polite">{step === null ? 'Every floor is one step. Ride a request from the ground up, or jump to any floor.' : <><b>{w.steps[step].name}.</b> {w.steps[step].does}</>}</p>
        </div>
      </section>
      <div className="sheet">
        <section className="wrap brief">
          <div><h2>The mess</h2><p>{w.problem}</p></div>
          <div><h2>The smart part</h2>{w.decisions.map((d) => <p key={d}>{d}</p>)}</div>
          <div><h2>Built with</h2><p>{w.tools.join(', ')}</p>{w.links && <p className="links">{w.links.map((l) => <Go key={l.href} {...l} />)}</p>}</div>
        </section>
        <section className="wrap steps">
          <h2>How it works</h2>
          <ol>{w.steps.map((s) => <li key={s.name}><h3>{s.name}</h3><p>{s.does}</p></li>)}</ol>
        </section>
        <Link className="next" to={`/work/${next.id}`}><span className="wrap"><span>Next project</span><b>{next.name}</b></span></Link>
      </div>
    </>
  );
}
