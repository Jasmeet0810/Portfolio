import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Stage } from '../city/City';
import { landmarks } from '../city/formations';
import { LINKS, WORK } from '../data';
import { Effects } from '../Effect';
import { loadEmbedder, type Embedder } from '../embed';
import { embedFacts, matchJob, SAMPLE, type Row } from '../match';
import { Go, usePage } from '../ui';

const CITY = landmarks(WORK.length), MOST = 3;
const SAYS: Record<Row['state'], string> = { shown: 'Yes', related: 'Close to it', part: 'In part', used: 'Used it', open: 'Not shown', dates: 'Dates' };
type Result = ReturnType<typeof matchJob>;
/** Kept while the visitor looks at a project and comes back. It is never sent or stored. */
let kept: { text: string; result: Result | null } = { text: '', result: null };

export default function Match() {
  usePage('Match my work to your job, Jasmeet Kaur');
  const [text, setText] = useState(kept.text), [result, setResult] = useState(kept.result), [busy, setBusy] = useState(false), [on, setOn] = useState<number | null>(null), [over, setOver] = useState<number | null>(null);
  const fresh = useRef(false), heading = useRef<HTMLHeadingElement>(null), facts = useRef<{ e: Embedder; vecs: Float32Array[] } | null>(null);
  const run = async (job: string) => {
    if (!job.trim() || busy) return;
    setBusy(true); setOn(null);
    // Named skills still work if the search model doesn't load.
    if (!facts.current) try { const e = await loadEmbedder(); facts.current = { e, vecs: embedFacts(e) }; } catch { /* skills only */ }
    const next = matchJob(job, facts.current?.e ?? null, facts.current?.vecs ?? null);
    kept = { text: job, result: next };
    fresh.current = true; setResult(next); setBusy(false);
  };
  // Bring a new result into view, but not one that was already there when the page opened.
  useEffect(() => {
    if (!fresh.current) return;
    fresh.current = false;
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, [result]);
  const submit = (e: FormEvent) => { e.preventDefault(); void run(text); };
  const sample = () => { setText(SAMPLE); void run(SAMPLE); };

  const rows = result?.rows ?? null, asked = rows?.filter((r) => r.state !== 'dates') ?? [], backed = asked.filter((r) => r.state === 'shown' || r.state === 'related'), part = asked.filter((r) => r.state === 'part'), used = asked.filter((r) => r.state === 'used');
  const hot = useMemo(() => {
    const use = on !== null && rows ? [rows[on]] : rows;
    if (!use) return over === null ? null : WORK.map((_, i) => (i === over ? 1 : 0));
    const lit = new Set(use.flatMap((r) => r.found.flatMap((f) => f.work)));
    return WORK.map((w, i) => (lit.has(w.id) || i === over ? 1 : 0));
  }, [rows, on, over]);
  const hover = useCallback((n: number | null) => setOver(n), []);
  const skills = [...new Set(backed.flatMap((r) => (r.state === 'shown' ? r.found.map((f) => f.name).filter((x) => x !== 'Based in Dubai' && x !== 'Degree') : [])))];
  const mail = `mailto:${LINKS.email}?subject=${encodeURIComponent('A role that fits your work')}&body=${encodeURIComponent(`Hi Jasmeet,\n\nI checked our role on your site. Your work covers ${backed.length} of the ${asked.length} things we ask for${skills.length ? `, including ${skills.slice(0, 4).join(', ')}` : ''}.\n\nThe role:\n`)}`;

  return (
    <section className="split wrap index match">
      <div>
        <h1>Does my work fit your job?</h1>
        <p className="lead">Paste the job post. I’ll check it line by line against things I’ve built, and tell you what’s missing too.</p>
        <form onSubmit={submit}>
          <label htmlFor="job">Your job post</label>
          <textarea id="job" value={text} maxLength={12000} rows={7} spellCheck={false} onChange={(e) => { setText(e.target.value); kept.text = e.target.value; }} placeholder="Paste the requirements here" />
          <p className="act"><button className="btn solid" disabled={busy}>{busy ? 'Checking…' : 'Check the match'}</button><button type="button" className="btn" onClick={sample}>Try a sample job</button></p>
          <p className="fine">Your job post never leaves this browser.</p>
        </form>
        {rows && (
          <div className="fit">
            <h2 ref={heading} tabIndex={-1}>{!asked.length ? 'Nothing here I can check.' : !backed.length ? (part.length || used.length ? 'My work covers some of this.' : 'This one isn’t my kind of work.') : `My work covers ${backed.length} of ${asked.length}.`}</h2>
            <p>{!asked.length ? 'I look for skills, tools and tasks. Try pasting the requirements section.' : !backed.length && !part.length && !used.length ? 'I’d rather say so now than waste your time.' : !backed.length ? 'The details are below.' : `${used.length ? `I’ve used the tools for ${used.length} more. ` : ''}${part.length ? `${part.length} more in part. ` : ''}`}{backed.length > 0 && <span className="wide">Point at a line to see the projects behind it light up.</span>}</p>
            {asked.length > 0 && <ul className="needs" onMouseLeave={() => setOn(null)}>
              {rows.map((r, i) => (
                <li key={r.line} className={`${r.state} ${on === i ? 'on' : ''}`} onMouseEnter={() => setOn(i)} onFocus={() => setOn(i)} onBlur={() => setOn(null)}>
                  <p className="need"><b>{r.line}</b><span>{SAYS[r.state]}</span></p>
                  {r.found.slice(0, MOST).map((f) => <p key={f.name}><Go label={f.name} href={f.to} /> {f.proof}</p>)}
                  {r.used.length > 0 && <p>{r.used.join(', ')}: I’ve used {r.used.length > 1 ? 'these' : 'this'}, but there’s no public project to show yet.</p>}
                  {r.missing.length > 0 && <p>{r.missing.join(', ')}: not shown on this site{r.state === 'shown' ? '' : ', so ask me'}.</p>}
                </li>
              ))}
            </ul>}
            {result!.skipped > 0 && asked.length > 0 && <p className="fine">{result!.skipped === 1 ? 'One other line wasn’t' : `${result!.skipped} other lines weren’t`} about a skill I can prove here, so I left {result!.skipped === 1 ? 'it' : 'them'} out.</p>}
            {backed.length > 0 && <p className="act"><a className="btn solid" href={mail}>Email me about this job</a><a className="btn" href={LINKS.resume} download>Resume (PDF)</a></p>}
          </div>
        )}
      </div>
      <Stage id="landmarks" build={CITY} hot={hot} onHover={hover} className="sticky">
        {WORK.map((x, i) => (hot ? hot[i] === 1 : true) && <Link key={x.id} className="tag" data-node={i} to={`/work/${x.id}`} tabIndex={-1}>{x.name}</Link>)}
        <Effects />
      </Stage>
    </section>
  );
}
