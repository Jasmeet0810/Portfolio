/** The city keeps Dubai time. A visitor, or the film, can move the clock. */
export type Phase = 'day' | 'gold' | 'dusk' | 'night';
type Moved = { hour: number; day?: number } | null;
let moved: Moved = null;
const heard = new Set<() => void>();
const RAD = Math.PI / 180, LAT = 25.2 * RAD, LON = 55.3;

const dubai = () => new Date(Date.now() + 4 * 36e5);
export function hourNow() {
  if (moved) return moved.hour;
  const d = dubai();
  return d.getUTCHours() + d.getUTCMinutes() / 60;
}
const dayNow = () => { const d = dubai(); return moved?.day ?? (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5; };

/** Height of the sun over Dubai in degrees. */
export function sunHeight(hour = hourNow(), day = dayNow()) {
  const tilt = -23.44 * RAD * Math.cos((2 * Math.PI * (day + 10)) / 365), turn = (hour - 12 - (60 - LON) / 15) * 15 * RAD;
  return Math.asin(Math.sin(LAT) * Math.sin(tilt) + Math.cos(LAT) * Math.cos(tilt) * Math.cos(turn)) / RAD;
}
export const phase = (h = sunHeight()): Phase => (h > 11 ? 'day' : h > 0 ? 'gold' : h > -9 ? 'dusk' : 'night');
export const clock = (hour: number) => {
  const m = Math.floor(hour * 60 + 0.01) % 1440, h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
};

export const isMoved = () => moved !== null;
export const getMoved = () => moved;
export function moveClock(to: Moved) { moved = to; paint(); heard.forEach((f) => f()); }
export function onClock(f: () => void) { heard.add(f); return () => { heard.delete(f); }; }

/** Switches the page colours to match the sky. */
function paint() {
  const p = phase(), root = document.documentElement;
  if (root.dataset.sky !== p) root.dataset.sky = p;
}
export function startClock() {
  paint();
  // Fades start a moment after load, once the first colours are on screen.
  setTimeout(() => { document.documentElement.dataset.awake = ''; }, 1500);
  setInterval(() => { if (!moved) { paint(); heard.forEach((f) => f()); } }, 20000);
}
