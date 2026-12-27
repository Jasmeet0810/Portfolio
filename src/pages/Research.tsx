import { useState } from 'react';
import { models } from '../city/formations';
import { Stage } from '../city/City';
import { BrainMap } from '../BrainMap';
import { Effects } from '../Effect';
import { Race } from '../Race';
import { Signal } from '../Signal';
import { Topple } from '../Topple';
import { Go, usePage } from '../ui';

/** The three designs from the paper, run again by evaluate.py: rows split at random, then split so nobody in the test was in training. */
const MODELS = [{ name: 'LSTM', met: 97.6, fresh: 43.4 }, { name: 'Transformer', met: 98, fresh: 45 }, { name: 'CNN-LSTM', met: 87.4, fresh: 55.4 }];
const NOW = { met: models(MODELS.map((m) => m.met), [0, 0, 0]), fresh: models(MODELS.map((m) => m.fresh), [4, 4, 4]) };
export default function Research() {
  usePage('Research, Jasmeet Kaur');
  const [fresh, setFresh] = useState(false);
  return (
    <>
      <section className="wrap split research">
        <div>
          <h1>Research</h1>
          <p className="lead">My models scored 98% at spotting depression in brain recordings. Then I tested them on people they had never met.</p>
          <div className="switch" role="group" aria-label="Who is in the test">
            <button aria-pressed={!fresh} onClick={() => setFresh(false)}>Same people</button>
            <button aria-pressed={fresh} onClick={() => setFresh(true)}>New people</button>
          </div>
          <dl className="bars" aria-live="polite">{MODELS.map((m) => { const v = fresh ? m.fresh : m.met; return <div key={m.name}><dt>{m.name}</dt><dd>{v}%</dd><dd className="bar" aria-hidden="true"><em style={{ transform: `scaleX(${v / 100})` }} /></dd></div>; })}</dl>
          <p className="fine">Taller tower, better accuracy. {fresh ? 'Guessing gets about 50%. The models had learned to recognise the person, not the illness.' : 'Each person was in both training and testing. Now try new people.'}</p>
        </div>
        <Stage id={fresh ? 'fresh' : 'met'} build={fresh ? NOW.fresh : NOW.met}>
          {MODELS.map((m, i) => <span key={m.name} className="tag" data-node={i}>{m.name}</span>)}
          <Effects />
        </Stage>
      </section>
      <div className="sheet">
        <BrainMap />
        <Signal />
        <Topple />
        <Race />
        <section className="wrap brief">
          <div><h2>The paper</h2><p>“Impact of Feature Variability and Perturbation on Time Series Models for EEG-based Depression Classification”. Accepted at IEEE ICCCNT 2025.</p><p className="links"><Go label="Code on GitHub" href="https://github.com/Jasmeet0810/Depression-Detection-Using-Time-Series-Model" /><Go label="How the study works" href="/work/eeg" /></p></div>
          <div><h2>Why it matters</h2><p>A high score can hide a bad test. One number from the centre of the head got 66.5% on new people and beat my deep model. That is a clue, not a diagnosis.</p></div>
          <div><h2>Speaking</h2><p>I took the mic at Amity University for IEEE ICRITO 2024, with a workshop on where AI is heading next.</p></div>
        </section>
      </div>
    </>
  );
}
