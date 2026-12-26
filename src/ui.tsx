import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LINKS } from './data';

// eslint-disable-next-line react-refresh/only-export-components
export function usePage(title: string) {
  useEffect(() => { document.title = title; }, [title]);
}
export const Go = ({ label, href }: { label: string; href: string }) =>
  href.startsWith('/') ? <Link to={href}>{label}</Link> : <a href={href} target="_blank" rel="noreferrer">{label}</a>;
/** For visitors whose device has no email app set up. */
export function CopyEmail() {
  const [state, setState] = useState<'' | 'done' | 'failed'>('');
  useEffect(() => {
    if (state !== 'done') return;
    const t = setTimeout(() => setState(''), 2500);
    return () => clearTimeout(t);
  }, [state]);
  const copy = async () => {
    try { await navigator.clipboard.writeText(LINKS.email); setState('done'); } catch { setState('failed'); }
  };
  return <>
    <button className="copy" onClick={copy}>{state === 'done' ? 'Copied' : 'Copy email'}</button>
    <span className={state === 'failed' ? 'copy-failed' : 'sr'} role="status">{state === 'done' ? 'Email address copied' : state === 'failed' ? `Couldn’t copy. It’s ${LINKS.email}` : ''}</span>
  </>;
}
