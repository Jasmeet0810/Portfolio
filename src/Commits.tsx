import { useState } from 'react';
import { Link } from 'react-router-dom';

type Commit = { lane: 0 | 1 | 2; name: string; when: string; where: string; del: string[]; add: string[]; to: string; link: string };
/** Newest first. Lane 0 is work, 1 is study, 2 is freelance. The lines below are drawn for this order. */
const LOG: Commit[] = [
  { lane: 0, name: 'Start the brokerage CRM', when: 'Jul 2026', where: 'Future Legacy Real Estate, Dubai', del: ['a third-party CRM'], add: ['our own web app: three pipelines, nine roles', 'deals that can’t skip their paperwork'], to: '/work/crm', link: 'Open the Brokerage CRM' },
  { lane: 2, name: 'Open a freelance branch', when: 'Dec 2025', where: 'Self-employed, Dubai', del: [], add: ['chatbots that remember the conversation', 'document AI and automation for clients'], to: '/experience', link: 'See all my experience' },
  { lane: 0, name: 'Teach records to answer', when: 'Dec 2025', where: 'Unique Asset Experts, Dubai', del: ['searching property records by hand'], add: ['ask in plain English, get the answer', 'a score that says who to call first'], to: '/work/property', link: 'Open Property intelligence' },
  { lane: 0, name: 'Let AI draft the proposals', when: 'Jul 2025', where: 'Lazulite, Dubai', del: ['copying product details into slides'], add: ['AI drafts, a person approves, slides come out'], to: '/work/proposal', link: 'Open the Proposal generator' },
  { lane: 0, name: 'Merge master’s, move to Dubai', when: 'Jul 2025', where: 'Amity University to Dubai', del: ['student life in Noida'], add: ['MSc in AI and Data Analytics', 'one flight, a whole new skyline'], to: '/film', link: 'Watch the film' },
  { lane: 1, name: 'Get the EEG paper accepted', when: '2025', where: 'IEEE ICCCNT 2025', del: ['trusting scores from clean signals'], add: ['three models, tested under noise', 'an LSTM that holds 98.6% accuracy'], to: '/research', link: 'Add the noise yourself' },
  { lane: 0, name: 'Automate the finance reports', when: 'Mar 2024', where: 'Globe Capital Market, Delhi', del: [], add: ['automated reporting with Python and SQL', 'AI-assisted financial summaries'], to: '/experience', link: 'See all my experience' },
  { lane: 1, name: 'Branch off into AI', when: 'Sep 2023', where: 'Amity University, Noida', del: [], add: ['a master’s in AI and Data Analytics'], to: '/research', link: 'See where it led' },
  { lane: 0, name: 'First dashboards', when: 'May 2023', where: 'Prodigy InfoTech', del: [], add: ['customer analytics in Python and SQL', 'dashboards in Power BI and Tableau'], to: '/experience', link: 'See all my experience' },
  { lane: 0, name: 'Initial commit', when: 'Sep 2020', where: 'Amity University, online from Banbasa', del: [], add: ['BSc in Information Technology', 'curiosity'], to: '/film', link: 'Watch the film' },
];
const ROW = 58, x = (lane: number) => 18 + lane * 25, y = (i: number) => i * ROW + ROW / 2;
/** A line that leaves one lane and joins the next, one row up. */
const bend = (from: number, i: number, to: number) => `C${x(from)} ${y(i) - 34} ${x(to)} ${y(i) - 24} ${x(to)} ${y(i - 1)}`;

export function Commits() {
  const [on, setOn] = useState(0), c = LOG[on];
  return (
    <section className="wrap commits">
      <h2>My career, in commits.</h2>
      <div className="git">
        <div className="log">
          <svg aria-hidden="true" width="90" height={ROW * LOG.length}>
            <path className="lane-0" d={`M${x(0)} ${y(9)}V${y(0)}`} />
            <path className="lane-1" d={`M${x(0)} ${y(8)}${bend(0, 8, 1)}V${y(5)}${bend(1, 5, 0)}`} />
            <path className="lane-2" d={`M${x(0)} ${y(2)}${bend(0, 2, 2)}V4`} />
            {LOG.map((r, i) => <circle key={r.name} className={`lane-${r.lane} ${i === on ? 'on' : ''}`} cx={x(r.lane)} cy={y(i)} r={i === on ? 11 : 8} />)}
          </svg>
          <ol>{LOG.map((r, i) => <li key={r.name}><button aria-pressed={i === on} onClick={() => setOn(i)}><b>{r.name}</b><span>{r.when}</span></button></li>)}</ol>
        </div>
        <div className="diff" aria-live="polite">
          <h3>{c.name}</h3>
          <p>{c.where}</p>
          <ul className="code" key={on}>
            {c.del.map((t) => <li key={t} className="del"><span className="sr">Removed: </span><i aria-hidden="true">-</i>{t}</li>)}
            {c.add.map((t) => <li key={t} className="add"><span className="sr">Added: </span><i aria-hidden="true">+</i>{t}</li>)}
          </ul>
          <Link to={c.to}>{c.link}</Link>
        </div>
      </div>
    </section>
  );
}
