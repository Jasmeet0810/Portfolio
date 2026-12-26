import { Link } from 'react-router-dom';
import { Stage } from '../city/City';
import { avenue } from '../city/formations';
import { JOBS, LINKS } from '../data';
import { Effects } from '../Effect';
import { Hire } from '../Hire';
import { CopyEmail, Go, usePage } from '../ui';

const CITY = avenue(JOBS.length, 'back');
const LIT = JOBS.map((_, i) => (i === JOBS.length - 1 ? 1 : 0));
export default function Contact() {
  usePage('Contact, Jasmeet Kaur');
  return (
    <>
    <section className="wrap split research">
      <div>
        <h1>Bring me the hard problem.</h1>
        <p className="lead">Messy data, slow manual work, an AI idea nobody has pinned down yet. That’s my kind of brief.</p>
        <a className="mail" href={`mailto:${LINKS.email}`}>{LINKS.email}</a>
        <p className="links"><CopyEmail /><Go label="LinkedIn" href={LINKS.linkedin} /><Go label="GitHub" href={LINKS.github} /><a href={LINKS.resume} download>Download resume (PDF)</a></p>
        <p className="act"><Link className="btn solid" to="/match">Check my work against your job</Link></p>
      </div>
      <Stage id="contact" build={CITY} hot={LIT}><Effects /></Stage>
    </section>
    <div className="sheet"><Hire /></div>
    </>
  );
}
