import { useCallback, useEffect, useRef, useState } from 'react';
import { Stage } from './city/City';
import { baySet } from './city/formations';
import { DIVE_LENGTH, diveAt } from './film';
import { LOGO_LENGTH, LOGO_SPAN, cover, drawMap, loadMap } from './map';

const SPEED = 1.25, FADE = 0.7;
/** Plays from the JK logo: India, the flight, Dubai on the map, then down to the Burj Khalifa in the same real streets. */
export function Journey() {
  const ref = useRef<HTMLCanvasElement>(null), veil = useRef<HTMLDivElement>(null), dive = useRef(0);
  const [on, setOn] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!on) return;
    const root = document.documentElement, flat = root.classList.contains('no-3d');
    let id = 0, t = 0, last = 0, live = true;
    root.classList.add('flying');
    const frame = (ms: number) => {
      const dt = last ? Math.min(0.05, (ms - last) / 1000) : 0, c = ref.current;
      last = ms;
      if (!c || !veil.current) { setOn(false); return; }
      if (t < LOGO_LENGTH) { t = Math.min(LOGO_LENGTH, t + dt * SPEED); drawMap(c, 'logo', t); cover.on = t < LOGO_LENGTH; if (t > 0.1) setNear(true); }
      else {
        // The label belongs to the 3D tower, so it waits for the map to lift.
        if (dive.current > FADE) c.parentElement!.classList.add('landing');
        dive.current += dt;
        const left = (flat ? FADE : DIVE_LENGTH) - dive.current;
        c.style.opacity = String(Math.max(0, 1 - dive.current / FADE));
        veil.current.style.opacity = String(Math.max(0, 1 - left / 0.45));
        if (left <= 0) { setOn(false); return; }
      }
      id = requestAnimationFrame(frame);
    };
    loadMap().then(() => { if (live) id = requestAnimationFrame(frame); }).catch(() => setOn(false));
    const stop = (e: KeyboardEvent) => e.key === 'Escape' && setOn(false);
    addEventListener('keydown', stop);
    return () => { live = false; cover.on = false; root.classList.remove('flying'); cancelAnimationFrame(id); removeEventListener('keydown', stop); };
  }, [on]);
  const shot = useCallback((_: number, tall: boolean) => {
    const w = innerWidth, h = innerHeight, span = LOGO_SPAN * (w < h ? 0.45 : 1);
    return diveAt(dive.current, tall, (h / Math.min(w, h * 1.25)) * span * 100740);
  }, []);
  if (!on) return null;
  return (
    <div className="journey">
      {near && <Stage id="dive" build={baySet} shot={shot} front className="journey-stage"><span className="tag" data-node={2}>Burj Khalifa</span></Stage>}
      <canvas ref={ref} role="img" aria-label="Map: a flight from Delhi, India to the Burj Khalifa in Dubai" />
      <div ref={veil} className="veil" />
      <a className="film-credit" href="https://www.openstreetmap.org/copyright"><span>© OpenStreetMap</span></a>
      <button className="btn solid" onClick={() => setOn(false)}>Skip</button>
    </div>
  );
}
