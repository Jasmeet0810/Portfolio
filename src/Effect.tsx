import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { stageFx } from './effects';

/** Switches all the rendering effects off and on, to show what they add. */
export function Effects() {
  const [on, setOn] = useState(true);
  useEffect(() => { stageFx.on = on; return () => { stageFx.on = true; }; }, [on]);
  return (
    <div className="fx" onClick={(e) => e.stopPropagation()}>
      <button aria-pressed={on} onClick={() => setOn(!on)}>Effects<b aria-hidden="true">{on ? 'On' : 'Off'}</b></button>
      <Link to="/effects">What are they?</Link>
    </div>
  );
}
