import { useEffect, useState } from 'react';
import { clock, hourNow, isMoved, moveClock, onClock } from './city/sky';

/** Shows Dubai time and lets the visitor drag the city through a day. */
export function DubaiClock() {
  const [, tick] = useState(0);
  useEffect(() => onClock(() => tick((n) => n + 1)), []);
  const hour = hourNow(), moved = isMoved();
  return (
    <div className="clock">
      <div className="clock-row">
        <label htmlFor="hour">{moved ? 'Dubai at' : 'Dubai now'} <b>{clock(hour)}</b></label>
        {moved && <button onClick={() => moveClock(null)}>Back to now</button>}
      </div>
      <input id="hour" type="range" min={0} max={23.99} step={0.05} value={hour} aria-valuetext={clock(hour)} onChange={(e) => moveClock({ hour: Number(e.target.value) })} />
    </div>
  );
}
