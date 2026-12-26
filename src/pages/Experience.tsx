import { useMemo, useState } from 'react';
import photo from '../assets/mypic.jpeg';
import { CERTS, JOBS, LINKS } from '../data';
import { avenue } from '../city/formations';
import { Stage } from '../city/City';
import { Effects } from '../Effect';
import { usePage } from '../ui';

const AVENUE = avenue(JOBS.length, 'side');
const node = (i: number) => JOBS.length - 1 - i;
export default function Experience() {
  usePage('Experience, Jasmeet Kaur');
  const [on, setOn] = useState<number | null>(null);
  const hot = useMemo(() => (on === null ? null : JOBS.map((_, k) => (k === node(on) ? 1 : 0))), [on]);
  return (
    <>
      <section className="wrap split index">
        <div>
          <h1>Experience</h1>
          <p className="lead">Analytics intern in Delhi to AI Engineer in Dubai. Each role stands taller than the last.</p>
          <ol className="jobs" onMouseLeave={() => setOn(null)}>
            {JOBS.map((j, i) => (
              <li key={j.org} className={on === i ? 'on' : ''} onMouseEnter={() => setOn(i)}>
                <p className="when">{j.when}, {j.place}</p><h2>{j.role}, {j.org}</h2><p>{j.did}</p>
              </li>
            ))}
          </ol>
        </div>
        <Stage id="avenue" build={AVENUE} hot={hot} className="sticky">
          {JOBS.map((j, i) => <button key={j.org} className="tag" data-node={node(i)} aria-pressed={on === i} onClick={() => setOn(on === i ? null : i)}>{j.short}</button>)}
          <Effects />
        </Stage>
      </section>
      <div className="sheet">
        <section className="wrap about">
          <img src={photo} width={460} height={460} alt="Jasmeet Kaur beside a flowering bougainvillea" />
          <div>
            <h2>About me</h2>
            <p className="bio">I’m a full-picture engineer. I care about the model, the service behind it and the screen someone actually taps. I test what I ship, and when a decision matters, a human makes it.</p>
            <h3>Education</h3><p>MSc Artificial Intelligence and Data Analytics, 2025. BSc Information Technology, 2023. Both from Amity University, Noida.</p>
            <a className="btn" href={LINKS.resume} download>Download resume (PDF)</a>
          </div>
        </section>
        <section className="wrap certs">
          <h2>Five Google AI badges</h2>
          <p className="sub">All earned in 2025, all on building with Gemini and Vertex AI.</p>
          <ul>{CERTS.map((c) => <li key={c.name}><b>{c.href ? <a href={c.href} target="_blank" rel="noreferrer">{c.name}</a> : c.name}</b><p>{c.learned}</p></li>)}</ul>
        </section>
      </div>
    </>
  );
}
