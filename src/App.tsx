import { Logo } from './Logo';
import { useEffect, useRef, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { BrowserRouter, Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { CityCanvas } from './city/City';
import { LINKS } from './data';
import Contact from './pages/Contact';
import Match from './pages/Match';
import Effects from './pages/Effects';
import Experience from './pages/Experience';
import Film from './pages/Film';
import Home from './pages/Home';
import Lab from './pages/Lab';
import Project from './pages/Project';
import Research from './pages/Research';
import Work from './pages/Work';
import { CopyEmail, Go } from './ui';

const NAV = [['/film', 'Film'], ['/work', 'Work'], ['/lab', 'Lab'], ['/research', 'Research'], ['/experience', 'Experience', 'Career'], ['/contact', 'Contact']];

function Shell() {
  const { pathname, hash } = useLocation();
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);
  // Once the page moves, the logo gets a plain backing so it never sits on top of text or a photo.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const read = () => setScrolled(scrollY > 24);
    read();
    addEventListener('scroll', read, { passive: true });
    return () => removeEventListener('scroll', read);
  }, []);
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
    if (first.current) first.current = false;
    else main.current?.focus({ preventScroll: true });
  }, [pathname, hash]);
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <CityCanvas />
      <header className="top" data-scrolled={scrolled || undefined}>
        <Link className="brand" to="/" state="journey" onClick={() => window.scrollTo(0, 0)} aria-label="Jasmeet Kaur: home, with the flight from India to Dubai"><Logo /></Link>
        <nav aria-label="Main">{NAV.map(([to, label, short]) => <NavLink key={to} to={to}>{short ? <><span className="long">{label}</span><span className="short">{short}</span></> : label}</NavLink>)}</nav>
      </header>
      <main id="main" ref={main} tabIndex={-1} key={pathname}>
        <Routes>
          <Route path="/" element={<Home />} />
          {/* The same home page under a link made for one person or company, so its visits are counted on their own. */}
          <Route path="/hi/:who" element={<Home />} />
          <Route path="/film" element={<Film />} />
          <Route path="/work" element={<Work />} />
          <Route path="/work/:id" element={<Project />} />
          <Route path="/lab" element={<Lab />} />
          <Route path="/research" element={<Research />} />
          <Route path="/experience" element={<Experience />} />
          <Route path="/effects" element={<Effects />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/match" element={<Match />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {!['/contact', '/film'].includes(pathname) && (
        <footer><div className="wrap"><Link className="mail" to="/contact">Bring me the hard problem</Link><p className="links"><a href={`mailto:${LINKS.email}`}>Email</a><CopyEmail /><a href={LINKS.resume} download>Resume (PDF)</a><Go label="LinkedIn" href={LINKS.linkedin} /><Go label="GitHub" href={LINKS.github} /><Link to="/effects">11 effects</Link></p></div></footer>
      )}
    </>
  );
}
export default function App() {
  return <BrowserRouter><Shell />{import.meta.env.PROD && <Analytics />}</BrowserRouter>;
}
