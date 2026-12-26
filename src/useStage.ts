import { useEffect, useRef, useState } from 'react';

type Shown<T> = { show: (next: T) => void; stop: () => void };
/** Loads a 3D scene when its box comes close to the screen, and keeps it up to date. `flat` means 3D is not available. */
export function useStage<T>(load: () => Promise<(host: HTMLElement) => Shown<T>>, view: T) {
  const host = useRef<HTMLDivElement>(null), stage = useRef<Shown<T> | null>(null), latest = useRef(view), first = useRef(load), [flat, setFlat] = useState(false);
  useEffect(() => { latest.current = view; stage.current?.show(view); }, [view]);
  useEffect(() => {
    const el = host.current!; let gone = false;
    const near = new IntersectionObserver((all) => {
      if (!all[all.length - 1].isIntersecting) return;
      near.disconnect();
      first.current().then((create) => { if (gone) return; stage.current = create(el); stage.current.show(latest.current); }).catch(() => setFlat(true));
    }, { rootMargin: '500px' });
    near.observe(el);
    return () => { gone = true; near.disconnect(); stage.current?.stop(); stage.current = null; };
  }, []);
  return { host, flat };
}
