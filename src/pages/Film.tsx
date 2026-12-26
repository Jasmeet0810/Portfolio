import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Stage } from '../city/City';
import { getMoved, moveClock } from '../city/sky';
import { Effects } from '../Effect';
import { LENGTH, SCENES, cityAt, hourAt, mapAt, sceneAt, shotAt, yearAt } from '../film';
import { cover, drawMap, loadMap } from '../map';
import { usePage } from '../ui';

const stamp = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
export default function Film() {
  usePage('The film, Jasmeet Kaur');
  const still = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  // A link can open the film at one moment, paused: /film?at=35.5
  const [query] = useSearchParams(), at = Math.max(0, Math.min(LENGTH, Number(query.get('at')) || 0));
  const [playing, setPlaying] = useState(!still && !at);
  const [n, setN] = useState(0);
  const [city, setCity] = useState(() => cityAt(at));
  const [year, setYear] = useState('');
  const [onMap, setOnMap] = useState(true);
  const map = useRef<HTMLCanvasElement>(null);
  const t = useRef(at), run = useRef(playing), bar = useRef<HTMLInputElement>(null), time = useRef<HTMLSpanElement>(null);
  useEffect(() => { run.current = playing; }, [playing]);

  const chart = useCallback(() => {
    const m = mapAt(t.current), c = map.current;
    if (!c) return;
    c.style.opacity = String(m?.show ?? 0);
    cover.on = m?.show === 1;
    if (m) drawMap(c, m.trip, m.t, true);
  }, []);
  useEffect(() => { loadMap().then(chart, () => {}); }, [chart]);

  const show = useCallback(() => {
    moveClock({ hour: hourAt(t.current), day: 80 });
    setN(sceneAt(t.current));
    setCity(cityAt(t.current));
    setYear(yearAt(t.current));
    setOnMap(!!mapAt(t.current));
    if (bar.current) { bar.current.value = String(t.current); bar.current.setAttribute('aria-valuetext', `${Math.round(t.current)} of ${LENGTH} seconds`); }
    if (time.current) time.current.textContent = stamp(t.current);
  }, []);
  const seek = useCallback((to: number) => { t.current = Math.max(0, Math.min(LENGTH, to)); show(); chart(); }, [show, chart]);
  const shot = useCallback((dt: number, tall: boolean) => {
    if (run.current) {
      t.current = Math.min(LENGTH, t.current + dt);
      show();
      if (t.current >= LENGTH) setPlaying(false);
    }
    chart();
    return shotAt(t.current, tall);
  }, [show, chart]);
  const toggle = useCallback(() => { if (t.current >= LENGTH) seek(0); setPlaying((p) => !p); }, [seek]);

  useEffect(() => { const was = getMoved(); show(); return () => { moveClock(was); cover.on = false; }; }, [show]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('a,button,input')) return;
      if (e.key === ' ') { e.preventDefault(); toggle(); }
      const i = sceneAt(t.current);
      if (e.key === 'ArrowRight' && i < SCENES.length - 1) seek(SCENES[i + 1].at);
      if (e.key === 'ArrowLeft') seek(SCENES[Math.max(0, i - 1)].at);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [seek, toggle]);

  const s = SCENES[n], end = n === SCENES.length - 1;
  return (
    <section className="film" aria-label="Film">
      <Stage id={city.id} build={city.build} shot={shot} className="film-stage">
        <canvas ref={map} className="film-map" aria-hidden="true" />
        {s.node !== undefined && !onMap && <span key={n} className="tag" data-node={s.node}>{s.tag}</span>}
      </Stage>
      {s.steps && !onMap && <ol className="film-steps" key={`s${n}`}>{s.steps.map((x, i) => <li key={x} style={{ animationDelay: `${0.5 + i * 0.35}s` }}>{x}</li>)}</ol>}
      {!onMap && <Effects />}
      <a className="film-credit" href="https://www.openstreetmap.org/copyright"><span>© OpenStreetMap</span></a>
      <div className={`film-title ${n === 0 ? 'on' : ''}`} aria-hidden={n !== 0}><h1>Jasmeet Kaur</h1></div>
      {year && <p className="film-year">{year}</p>}
      <div className="film-bar">
        <div className="film-text" key={n} aria-live="polite">
          <h2>{s.title}</h2><p>{s.text}</p>
          {end && <p className="film-links"><Link className="btn solid" to="/contact">Talk to me</Link><Link className="btn" to="/work">See the work</Link><a className="film-source" href="https://www.openstreetmap.org/copyright">Map data © OpenStreetMap</a></p>}
        </div>
        <div className="film-play">
          <button className="btn" onClick={toggle}>{playing ? 'Pause' : 'Play'}</button>
          <div className="film-track">
            <input ref={bar} type="range" min={0} max={LENGTH} step={0.1} defaultValue={0} aria-label="Film position" onChange={(e) => seek(Number(e.target.value))} />
            <div className="film-marks" aria-hidden="true">{SCENES.slice(1).map((x) => <i key={x.at} style={{ insetInlineStart: `${(x.at / LENGTH) * 100}%` }} />)}</div>
          </div>
          <span ref={time} className="film-time" />
        </div>
      </div>
    </section>
  );
}
