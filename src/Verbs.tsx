import { useState, type CSSProperties, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

const RECORDS = ['Marina flat 1204, owner Sara, rent AED 95,000', 'Bay office 310, tenant Orbit LLC, lease ends 30 June', 'Creek flat 807, owner Omar, vacant', 'Marina flat 2201, tenant Lina, lease ends 14 March'];
const QUESTIONS = [
  { q: 'Which flats are empty?', rows: [2], a: 'One: Creek flat 807, owned by Omar.' },
  { q: 'Whose lease ends first?', rows: [1, 3], a: 'Lina’s, on 14 March. Orbit LLC follows on 30 June.' },
  { q: 'What does Sara own?', rows: [0], a: 'Marina flat 1204, rented at AED 95,000.' },
];
function Answers() {
  const [on, setOn] = useState(0), it = QUESTIONS[on];
  return <>
    <div className="chips">{QUESTIONS.map((x, i) => <button key={x.q} aria-pressed={i === on} onClick={() => setOn(i)}>{x.q}</button>)}</div>
    <ul className="records">{RECORDS.map((r, i) => <li key={r} className={it.rows.includes(i) ? 'hit' : ''}>{r}</li>)}</ul>
    <p className="result" aria-live="polite">{it.a}</p>
  </>;
}

const money = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });
/** First number is the quantity, last is the price. What is left is the item. */
function readLine(line: string) {
  const nums = [...line.matchAll(/\d[\d,]*(?:\.\d+)?/g)];
  if (nums.length < 2) return null;
  const a = nums[0], b = nums[nums.length - 1], n = (m: RegExpMatchArray) => Number(m[0].replace(/,/g, ''));
  const rest = line.slice(0, a.index) + ' ' + line.slice(a.index! + a[0].length, b.index) + ' ' + line.slice(b.index! + b[0].length);
  const item = rest.replace(/@|\b(x|aed|each|ea|per|sqm|pcs|nos)\b/gi, ' ').replace(/[^\w.' ]+/g, ' ').replace(/\s+/g, ' ').trim();
  return { item: item || 'Item', qty: n(a), price: n(b) };
}
function Reads() {
  const [note, setNote] = useState('2x split AC 1.5T @ 1,850 each\n340 sqm wall paint, 12 per sqm\n6 pcs LED panel - AED 95');
  const rows = note.split('\n').map(readLine).filter((r) => r !== null);
  return <>
    <label htmlFor="note">A messy quote. Change anything.</label>
    <textarea id="note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} spellCheck={false} maxLength={300} />
    <table><thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}><td>{r.item}</td><td>{money(r.qty)}</td><td>{money(r.price)}</td><td>{money(r.qty * r.price)}</td></tr>)}</tbody></table>
    <p className="result" aria-live="polite">{rows.length ? `AED ${money(rows.reduce((s, r) => s + r.qty * r.price, 0))} in total` : 'Each line needs a quantity and a price.'}</p>
  </>;
}

function Writes() {
  const [title, setTitle] = useState('Smart glass for meeting rooms'), [ok, setOk] = useState(false);
  return <>
    <label htmlFor="slide">The AI drafted this title. You’re the editor.</label>
    <input id="slide" value={title} maxLength={48} onChange={(e) => { setTitle(e.target.value); setOk(false); }} autoComplete="off" />
    <div className={`slide ${ok ? 'final' : ''}`}><b>{title || 'Untitled'}</b><ul><li>Turns private at the press of a switch</li><li>Works with the lights you already have</li></ul></div>
    <div className="act"><button className="btn solid" onClick={() => setOk(!ok)}>{ok ? 'Back to draft' : 'Approve slide'}</button><p role="status">{ok ? 'Approved. Now it can become a file.' : 'Nothing is made until you say yes.'}</p></div>
  </>;
}

const LEADS = [{ n: 'Aisha', budget: 0.9, fresh: 0.25 }, { n: 'Ravi', budget: 0.45, fresh: 0.95 }, { n: 'Elena', budget: 0.7, fresh: 0.65 }, { n: 'Tom', budget: 0.2, fresh: 0.5 }];
function Ranks() {
  const [w, setW] = useState(50);
  const score = LEADS.map((l) => Math.round(l.budget * (100 - w) + l.fresh * w));
  const place = score.map((s, i) => score.filter((o, k) => o > s || (o === s && k < i)).length);
  return <>
    <label htmlFor="weigh">What matters more?</label>
    <input id="weigh" type="range" min={0} max={100} value={w} onChange={(e) => setW(Number(e.target.value))} />
    <p className="ends"><span>Big budget</span><span>Quick to reply</span></p>
    <ol className="leads">{LEADS.map((l, i) => <li key={l.n} style={{ '--at': place[i], '--s': score[i] / 100 } as CSSProperties}><b>{l.n}</b><span>{score[i]}</span></li>)}</ol>
    <p className="result" aria-live="polite">Call {LEADS[place.indexOf(0)].n} first.</p>
  </>;
}

const STAGES = ['New lead', 'Viewing', 'Offer', 'Booked'];
function Runs() {
  const [at, setAt] = useState(1), [form, setForm] = useState(false), stuck = at === 2 && !form;
  return <>
    <ol className="stages">{STAGES.map((s, i) => <li key={s} className={i < at ? 'past' : i === at ? 'here' : ''} aria-current={i === at ? 'step' : undefined}>{s}</li>)}</ol>
    <p className="result" role="status">{at === 3 ? 'Booked, with the paperwork to prove it.' : stuck ? 'Hold on. No booking form, no booking.' : form ? 'Form attached. Good to go.' : 'Aisha has a viewing on Thursday.'}</p>
    <div className="act">
      {at === 3 ? <button className="btn" onClick={() => { setAt(1); setForm(false); }}>Start over</button> : stuck ? <button className="btn solid" onClick={() => setForm(true)}>Attach booking form</button> : <button className="btn solid" onClick={() => setAt(at + 1)}>Move to {STAGES[at + 1]}</button>}
    </div>
  </>;
}

const ADS = [{ n: 'Instagram', v: [2.4, 1.1, 3.2] }, { n: 'Facebook', v: [1.3, 0.8, 2.1] }, { n: 'YouTube', v: [0.9, 0.4, 1.2] }, { n: 'Google', v: [3.6, 1.9, 5.4] }];
const METRICS = [{ n: 'Click rate', f: (v: number) => `${v}%`, say: 'Google gets the most clicks per view.' }, { n: 'Cost per click', f: (v: number) => `AED ${v.toFixed(2)}`, say: 'YouTube clicks are the cheapest.' }, { n: 'Conversions', f: (v: number) => `${v}%`, say: 'Google clicks turn into customers most often.' }];
function Shows() {
  const [m, setM] = useState(0), top = Math.max(...ADS.map((a) => a.v[m]));
  return <>
    <div className="chips">{METRICS.map((x, i) => <button key={x.n} aria-pressed={i === m} onClick={() => setM(i)}>{x.n}</button>)}</div>
    <ul className="ads">{ADS.map((a) => <li key={a.n}><span>{a.n}</span><i><em style={{ transform: `scaleX(${a.v[m] / top})` }} /></i><b>{METRICS[m].f(a.v[m])}</b></li>)}</ul>
    <p className="result" aria-live="polite">{METRICS[m].say}</p>
  </>;
}

const VERBS: { verb: string; text: string; to: string; link: string; demo: () => ReactNode }[] = [
  { verb: 'answers', text: 'Ask a pile of records a question in plain English and get a straight reply. I built this with RAG for property, owner and tenant data.', to: '/work/property', link: 'Inside Property intelligence', demo: Answers },
  { verb: 'reads', text: 'PDFs, spreadsheets, scans, phone photos. My pricing service pulls the line items out of all of them.', to: '/work/pricing', link: 'Inside the Pricing estimator', demo: Reads },
  { verb: 'writes', text: 'AI drafts the proposal, a human signs it off, and branded slides come out the other end.', to: '/work/proposal', link: 'Inside the Proposal generator', demo: Writes },
  { verb: 'ranks', text: 'A full CRM is noise until something tells you where to start. My scoring services put the next best call on top.', to: '/work/scoring', link: 'Inside Lead scoring', demo: Ranks },
  { verb: 'runs', text: 'The web app for a brokerage’s own CRM: three pipelines, nine roles, and deals that can’t skip their paperwork.', to: '/work/crm', link: 'Inside the Brokerage CRM', demo: Runs },
  { verb: 'shows', text: 'Four ad platforms, one honest view. Dashboards that make the point before the meeting starts.', to: '/work/campaign', link: 'Inside the Campaign dashboard', demo: Shows },
];
/** One sentence with six endings. Each ending opens something to play with. */
export function Verbs() {
  const [on, setOn] = useState(0);
  return (
    <section className="wrap verbs">
      <h2>I build software that</h2>
      <ul>{VERBS.map(({ verb, text, to, link, demo: Demo }, i) => (
        <li key={verb} className={i === on ? 'on' : ''}>
          <h3><button aria-expanded={i === on} aria-controls={`verb-${verb}`} onClick={() => setOn(i)}>{verb}</button></h3>
          {i === on && <div className="verb" id={`verb-${verb}`}><p className="about-verb">{text}</p><div className="demo"><Demo /><p className="fine">A small demo with made-up data.</p></div><Link to={to}>{link}</Link></div>}
        </li>
      ))}</ul>
    </section>
  );
}
