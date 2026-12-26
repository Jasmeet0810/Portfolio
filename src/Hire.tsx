import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LINKS } from './data';

const JOBS = [
  { name: 'Ask our documents', does: 'Your team asks in plain English. The AI answers from your own files and says so when it can’t.', ask: 'an AI that answers questions from our own documents', to: '/work/property', link: 'I built this for property records' },
  { name: 'Read our paperwork', does: 'Quotes, contracts and scans go in. Clean, checked rows come out.', ask: 'an AI that reads our paperwork and pulls out the details', to: '/work/pricing', link: 'I built this for quotations' },
  { name: 'Rank our leads', does: 'A score that puts the best next call on top of the list.', ask: 'a way to see which leads to call first', to: '/work/scoring', link: 'I built this for a CRM' },
  { name: 'Draft our proposals', does: 'AI writes the first version. Your team approves it before anything goes out.', ask: 'an AI that drafts our proposals for us to approve', to: '/work/proposal', link: 'I built this for a sales team' },
  { name: 'Something else', does: 'Half an idea is fine. Tell me what eats up your week.', ask: 'help with something AI might be able to fix', to: '/work', link: 'See everything I’ve built' },
];
const HOW = [['Show me one real example', 'The file, the spreadsheet or the task everyone avoids.'], ['Try a small version', 'One working piece, tested on your own work.'], ['Build what earned it', 'We keep the parts that helped and grow from there.']];

/** The visitor picks a job and gets a message ready to send. */
export function Hire() {
  const [on, setOn] = useState(0), [who, setWho] = useState(''), [state, setState] = useState<'' | 'done' | 'failed'>('');
  const job = JOBS[on], company = who.trim();
  const text = `Hi Jasmeet,\n\n${company ? `I’m with ${company}. We’re` : 'We’re'} looking for ${job.ask}.\n\nHere’s one example of what we deal with today:\n`;
  const href = `mailto:${LINKS.email}?subject=${encodeURIComponent(`${job.name}${company ? `, ${company}` : ''}`)}&body=${encodeURIComponent(text)}`;
  const copy = async () => { try { await navigator.clipboard.writeText(text); setState('done'); } catch { setState('failed'); } };
  return (
    <section className="wrap hire">
      <h2>Work with me</h2>
      <p className="sub">Pick what you need. I’ll start the email for you.</p>
      <div className="hire-grid">
        <div>
          <div className="picks" role="group" aria-label="What do you need?">{JOBS.map((j, i) => <button key={j.name} aria-pressed={i === on} onClick={() => { setOn(i); setState(''); }}>{j.name}</button>)}</div>
        </div>
        <div className="letter">
          <p className="does" aria-live="polite">{job.does}</p>
          <Link to={job.to}>{job.link}</Link>
          <label htmlFor="who">Your company (optional)</label>
          <input id="who" value={who} maxLength={40} autoComplete="organization" onChange={(e) => { setWho(e.target.value); setState(''); }} />
          <p className="draft">{text.trim()}</p>
          <p className="act"><a className="btn solid" href={href}>Open in email</a><button className="btn" onClick={copy}>{state === 'done' ? 'Copied' : 'Copy message'}</button></p>
          <p className="fine" role="status">{state === 'failed' ? 'Couldn’t copy. Select the text above instead.' : 'Nothing is sent until you send it.'}</p>
        </div>
      </div>
      <h3>How it goes</h3>
      <ol className="how">{HOW.map(([a, b]) => <li key={a}><b>{a}</b><p>{b}</p></li>)}</ol>
    </section>
  );
}
