import { useState } from 'react';
import { models } from '../city/formations';
import { Stage } from '../city/City';
import { Effects } from '../Effect';
import { Race } from '../Race';
import { Signal } from '../Signal';
import { Topple } from '../Topple';
import { Go, usePage } from '../ui';

const MODELS = [{ name: 'LSTM', clean: 98.6, noisy: 98.6 }, { name: 'Transformer', clean: 98.6, noisy: 96.2 }, { name: 'CNN-LSTM', clean: 89.7, noisy: 85.3 }];
const NOW = { clean: models(MODELS.map((m) => m.clean), [0, 0, 0]), noisy: models(MODELS.map((m) => m.noisy), MODELS.map((m) => m.clean - m.noisy)) };
export default function Research() {
  usePage('Research, Jasmeet Kaur');
  const [noisy, setNoisy] = useState(false);
  return (
    <>
      <section className="wrap split research">
        <div>
          <h1>Research</h1>
          <p className="lead">Real brain recordings are messy. I put three models under pressure to see which one still spots depression when the signal falls apart.</p>
          <div className="switch" role="group" aria-label="Signal quality">
            <button aria-pressed={!noisy} onClick={() => setNoisy(false)}>Clean signal</button>
            <button aria-pressed={noisy} onClick={() => setNoisy(true)}>Add noise</button>
          </div>
          <dl className="bars" aria-live="polite">{MODELS.map((m) => { const v = noisy ? m.noisy : m.clean; return <div key={m.name}><dt>{m.name}</dt><dd>{v}%</dd><dd className="bar" aria-hidden="true"><em style={{ transform: `scaleX(${v / 100})` }} /></dd></div>; })}</dl>
          <p className="fine">Taller tower, better accuracy. {noisy ? 'The further the floors slide, the more accuracy was lost. The LSTM didn’t flinch.' : 'On clean data, two of the three tie. Now add noise.'}</p>
        </div>
        <Stage id={noisy ? 'noisy' : 'clean'} build={noisy ? NOW.noisy : NOW.clean}>
          {MODELS.map((m, i) => <span key={m.name} className="tag" data-node={i}>{m.name}</span>)}
          <Effects />
        </Stage>
      </section>
      <div className="sheet">
        <Signal />
        <Topple />
        <Race />
        <section className="wrap brief">
          <div><h2>The paper</h2><p>“Impact of Feature Variability and Perturbation on Time Series Models for EEG-based Depression Classification”. Accepted at IEEE ICCCNT 2025.</p><p className="links"><Go label="Code on GitHub" href="https://github.com/Jasmeet0810/Depression-Detection-Using-Time-Series-Model" /><Go label="How the study works" href="/work/eeg" /></p></div>
          <div><h2>Why it matters</h2><p>Anyone can score well on clean data. Noise shows you which model is ready to leave the lab.</p></div>
          <div><h2>Speaking</h2><p>I took the mic at Amity University for IEEE ICRITO 2024, with a workshop on where AI is heading next.</p></div>
        </section>
      </div>
    </>
  );
}
