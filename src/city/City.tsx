import { useEffect, useRef, type MouseEventHandler, type ReactNode } from 'react';
import type { Build } from './formations';
import type { StageState } from './scene';

/** A stage in front takes the city over until it goes away. */
let front: StageState | null = null;
let live: { set: (s: StageState) => void } | null = null;
let waiting: StageState | null = null;
let started = false;

/** One canvas behind every page, so the same city rebuilds itself from page to page. */
export function CityCanvas() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (started) return;
    started = true;
    import('./scene')
      .then((m) => { live = m.createScene(ref.current!); const s = front ?? waiting; if (s) live.set(s); })
      .catch(() => document.documentElement.classList.add('no-3d'));
  }, []);
  return <canvas ref={ref} className="city" aria-hidden="true" />;
}

type Props = { id: string; build: Build; hot?: ArrayLike<number> | null; onHover?: (n: number | null) => void; onClick?: MouseEventHandler; shot?: StageState['shot']; front?: boolean; className?: string; children?: ReactNode };
/** Marks where on the page the city should stand. Children with data-node follow a building. */
export function Stage({ id, build, hot = null, onHover, onClick, shot, front: ahead = false, className = '', children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const s: StageState = { el: ref.current!, key: id, build, hot, onHover, shot };
    if (!ahead) { waiting = s; if (!front) live?.set(s); return; }
    front = s;
    live?.set(s);
    return () => { front = null; if (waiting) live?.set(waiting); };
  }, [id, build, hot, onHover, shot, ahead]);
  return <div ref={ref} className={`stage ${className}`} onClick={onClick}>{children}</div>;
}
