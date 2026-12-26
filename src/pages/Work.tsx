import { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { WORK } from '../data';
import { landmarks } from '../city/formations';
import { Stage } from '../city/City';
import { Effects } from '../Effect';
import { usePage } from '../ui';

const CITY = landmarks(WORK.length);
export default function Work() {
  usePage('Work, Jasmeet Kaur');
  const go = useNavigate();
  const [on, setOn] = useState<number | null>(null);
  const hot = useMemo(() => (on === null ? null : WORK.map((_, i) => (i === on ? 1 : 0))), [on]);
  const hover = useCallback((n: number | null) => setOn(n), []);
  return (
    <section className="split wrap index">
      <div>
        <h1>Work</h1>
        <p className="lead">Eight builds, eight towers. Pick one, walk in and see what’s under the hood.</p>
        <ul className="list" onMouseLeave={() => setOn(null)}>
          {WORK.map((x, i) => (
            <li key={x.id} className={on === i ? 'on' : ''}>
              <Link to={`/work/${x.id}`} onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)}><b>{x.name}</b><span>{x.where}</span></Link>
            </li>
          ))}
        </ul>
      </div>
      <Stage id="landmarks" build={CITY} hot={hot} onHover={hover} className={`sticky ${on !== null ? 'point' : ''}`} onClick={() => on !== null && go(`/work/${WORK[on].id}`)}>
        {WORK.map((x, i) => (on === null || on === i) && <Link key={x.id} className="tag" data-node={i} to={`/work/${x.id}`} tabIndex={-1}>{x.name}</Link>)}
        <Effects />
      </Stage>
    </section>
  );
}
