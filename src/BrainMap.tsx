import { useState } from 'react';

/** Where each sensor sits, seen from above with the nose up, and what people call that part of the head. */
const SPOTS: [string, number, number, string][] = [
  ['FP1', -0.28, 0.85, 'Forehead, left'], ['F3', -0.38, 0.45, 'Front, left'], ['C3', -0.45, 0, 'Centre, left'], ['P3', -0.38, -0.45, 'Upper back, left'], ['O1', -0.28, -0.85, 'Back, left'],
  ['F7', -0.73, 0.52, 'Temple, left'], ['T7', -0.9, 0, 'Side, left'], ['P7', -0.73, -0.52, 'Behind the ear, left'], ['FZ', 0, 0.42, 'Front, middle'], ['FP2', 0.28, 0.85, 'Forehead, right'],
  ['F4', 0.38, 0.45, 'Front, right'], ['C4', 0.45, 0, 'Centre, right'], ['P4', 0.38, -0.45, 'Upper back, right'], ['O2', 0.28, -0.85, 'Back, right'], ['F8', 0.73, 0.52, 'Temple, right'],
  ['T8', 0.9, 0, 'Side, right'], ['P8', 0.73, -0.52, 'Behind the ear, right'], ['CZ', 0, 0, 'Centre, middle'], ['PZ', 0, -0.42, 'Upper back, middle'],
];
/** Gap between the groups in standard deviations, eyes closed. Printed by brain_map.py in the study's repository. */
const HEADS = [
  { name: 'One lab', who: '29 people with depression, 27 without', gap: [1.37, 1.85, 2.25, 1.76, 1.52, 2.07, 1.8, 1.45, 1.79, 1.84, 1.98, 1.91, 2, 1.54, 1.8, 1.63, 1.88, 1.86, 1.91], says: 'The gap is large everywhere. But the two groups were recorded with different settings, so this lab alone proves little.' },
  { name: 'Another lab', who: '45 people with a high depression score, 74 with a low one', gap: [0.26, 0.51, 0.68, 0.66, 0.46, 0.37, 0.53, 0.51, 0.64, 0.31, 0.51, 0.57, 0.62, 0.35, 0.29, 0.22, 0.51, 0.72, 0.62], says: 'New people, same machine for everyone. The gap is smaller, and strongest around the centre.' },
  { name: 'An hour later', who: 'The same people as the second lab, one fewer', gap: [0.31, 0.48, 0.62, 0.56, 0.42, 0.4, 0.48, 0.44, 0.63, 0.28, 0.43, 0.43, 0.59, 0.24, 0.36, 0.27, 0.52, 0.6, 0.46], says: 'It is still there. Each person’s own value barely moved.' },
];

export function BrainMap() {
  const [n, setN] = useState(1), [spot, setSpot] = useState(17), head = HEADS[n], most = Math.max(...head.gap), least = Math.min(...head.gap);
  const heat = (v: number) => 0.12 + 0.88 * ((v - least) / (most - least)) ** 1.3;
  return (
    <section className="wrap brain" aria-labelledby="brain">
      <div>
        <h2 id="brain">Where does it show?</h2>
        <p className="lead">People with depression had more beta waves, the fast ones, around the centre of the head. I checked three times.</p>
        <div className="switch three" role="group" aria-label="Which recordings">{HEADS.map((h, i) => <button key={h.name} aria-pressed={n === i} onClick={() => setN(i)}>{h.name}</button>)}</div>
        <div className="reading" aria-live="polite"><p><b>{SPOTS[spot][3]}</b><span>{head.gap[spot].toFixed(2)}</span></p><p>{head.says}</p><p className="fine">{head.who}. The number is the gap between the groups, in standard deviations.</p></div>
      </div>
      <figure>
        <svg viewBox="-125 -132 250 262" role="group" aria-label="Head seen from above. Pick a spot to read its number.">
          <defs><filter id="melt" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="13" /></filter><clipPath id="skull"><circle r="108" /></clipPath></defs>
          <path className="skull" d="M-13 -106 L0 -124 L13 -106" /><circle className="skin" r="108" />
          <g clipPath="url(#skull)"><g filter="url(#melt)">{SPOTS.map(([id, x, y], i) => <circle key={id} className="heat" cx={x * 100} cy={-y * 100} r="27" style={{ opacity: heat(head.gap[i]) }} />)}</g></g>
          <circle className="skull" r="108" />
          {SPOTS.map(([id, x, y, where], i) => (
            <g key={id} className="spot" role="button" tabIndex={0} aria-pressed={spot === i} aria-label={`${where}: ${head.gap[i].toFixed(2)}`} onClick={() => setSpot(i)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setSpot(i); }} onFocus={() => setSpot(i)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSpot(i); } }}>
              <circle cx={x * 100} cy={-y * 100} r="17" fill="transparent" /><circle className="pin" cx={x * 100} cy={-y * 100} r={spot === i ? 7 : 4} />
            </g>
          ))}
        </svg>
        <figcaption className="fine">Nose at the top. The stronger the colour, the bigger the gap. Each head has a scale of its own. EEG reads the scalp, so this shows areas of the head, not parts deep in the brain.</figcaption>
      </figure>
    </section>
  );
}
