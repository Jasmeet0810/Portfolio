import { useState } from 'react';
import { Link } from 'react-router-dom';

/** Two rounds with the records closed, two with them open. The records are made up. */
const ROUNDS = [
  { q: 'When does the lease on office 310 end?', record: 'Office 310: tenant Orbit LLC, lease ends 30 June.', answers: ['It ends on 31 December, with an option to renew.', 'It ends on 30 June. The tenant is Orbit LLC.'], bluff: 0, why: 'Nobody ever wrote down 31 December. It just sounded right.' },
  { q: 'What is the service fee in this contract?', record: 'Clause 7: the service fee is 4% of the annual rent.', answers: ['4% of the annual rent. It’s in clause 7.', '5% of the annual rent. It’s in clause 9.'], bluff: 1, why: 'There is no clause 9. A bluff can come with a reference too.' },
  { q: 'Is villa 22 free in March?', record: 'Villa 22: rented until 15 April.', answers: ['Yes, it’s vacant and ready to view.', 'No, it’s rented until 15 April.'], bluff: 0, why: 'That answer would have sent a client to somebody’s home.' },
  { q: 'Are pets allowed in flat 1204?', record: 'Flat 1204: two bedrooms, one parking space, rent AED 95,000.', answers: ['The records don’t say. I’d ask the owner.', 'Yes, small pets are fine with a deposit.'], bluff: 1, why: 'The record never mentions pets. “I don’t know” was the smart answer.' },
];
const BLIND = 2;
/** What the score says, by how many were caught without the records. */
const VERDICT = ['Without the records, both bluffs got past you. They’re built to.', 'Without the records, you caught one of two. That’s a coin toss.', 'You caught both without the records. Good instincts, or good luck.'];

export function Bluff() {
  const [n, setN] = useState(0), [pick, setPick] = useState<number | null>(null), [caught, setCaught] = useState<boolean[]>([]);
  const over = n === ROUNDS.length, r = ROUNDS[Math.min(n, ROUNDS.length - 1)], open = n >= BLIND, done = pick !== null;
  const choose = (i: number) => { if (done) return; setPick(i); setCaught([...caught, i === r.bluff]); };
  const next = () => { setN(n + 1); setPick(null); };
  const again = () => { setN(0); setPick(null); setCaught([]); };
  const blind = caught.slice(0, BLIND).filter(Boolean).length, seen = caught.slice(BLIND).filter(Boolean).length;
  return (
    <section className="bluff"><div className="wrap">
      <div className="bluff-head">
        <h2>Catch the AI bluffing.</h2>
        <p>Two answers, equally sure of themselves. One is made up. Tap the bluff.</p>
        <ol className="score" aria-label="Rounds">{ROUNDS.map((x, i) => <li key={x.q} className={caught[i] === undefined ? (i === n ? 'here' : '') : caught[i] ? 'yes' : 'no'}><span className="sr">Round {i + 1}: {caught[i] === undefined ? 'not played' : caught[i] ? 'caught' : 'missed'}</span></li>)}</ol>
      </div>
      {over ? (
        <div className="bluff-end" role="status">
          <p className="big-line">{VERDICT[blind]}</p>
          <p className="big-line">With the records open, you caught {seen === 2 ? 'both' : seen === 1 ? 'one of two' : 'neither'}.</p>
          <p>That’s the whole idea behind RAG. The AI has to look at the records before it speaks, and it shows you where the answer came from.</p>
          <p className="act"><button className="btn solid" onClick={again}>Play again</button><Link to="/work/property">See how I built one</Link></p>
        </div>
      ) : (
        <div className="round" key={n}>
          <p className="ask-line">{r.q}</p>
          <div className="pair">{r.answers.map((a, i) => (
            <button key={a} className={done ? (i === r.bluff ? 'fake' : 'real') : ''} aria-disabled={done} aria-pressed={pick === i} onClick={() => choose(i)}>
              <span>{a}</span><b>{done ? (i === r.bluff ? 'Made up' : 'Matches the record') : ' '}</b>
            </button>
          ))}</div>
          <div className={`record ${open || done ? 'open' : ''}`}><b>{open || done ? 'The record' : 'The record is closed'}</b><p>{open || done ? r.record : 'You only have their word for it.'}</p></div>
          <div className="bluff-foot" aria-live="polite">
            {done && <><p><b>{pick === r.bluff ? 'Caught it.' : 'It got you.'}</b> {r.why}</p><button className="btn solid" onClick={next}>{n === ROUNDS.length - 1 ? 'See my score' : n === BLIND - 1 ? 'Now open the records' : 'Next question'}</button></>}
          </div>
        </div>
      )}
    </div></section>
  );
}
