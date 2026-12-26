import { useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { EFFECTS } from '../effects';
import { usePage } from '../ui';

function Compare({ id, name }: { id: string; name: string }) {
  const [cut, setCut] = useState(50);
  return (
    <div className="compare" style={{ '--cut': `${cut}%` } as CSSProperties}>
      <img src={`/effects/${id}-off.webp`} alt="" loading="lazy" width={960} height={600} />
      <img className="with" src={`/effects/${id}-on.webp`} alt="" loading="lazy" width={960} height={600} />
      <i /><span>Without</span><span>With</span>
      <input type="range" min={0} max={100} value={cut} aria-label={`${name}: slide to compare without and with`} onChange={(e) => setCut(Number(e.target.value))} />
    </div>
  );
}
export default function Effects() {
  usePage('How this city is drawn, Jasmeet Kaur');
  return (
    <div className="sheet effects">
      <section className="wrap">
        <h1>How this city is drawn</h1>
        <p className="lead">No video, no stock renders. Your graphics card is drawing this city right now, with eleven effects working together on every page. Drag each slider to see what one effect does on its own.</p>
        <ol>{EFFECTS.map((x) => (
          <li key={x.id}><Compare id={x.id} name={x.name} /><h2>{x.name}</h2><p>{x.does}</p><Link to={x.to}>See it at {x.at}</Link></li>
        ))}</ol>
        <p className="fine">Film scenes use map data <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>.</p>
      </section>
    </div>
  );
}
