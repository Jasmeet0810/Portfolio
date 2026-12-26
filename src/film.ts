import { amitySet, baySet, delhiSet, homeSet, productionSet, type Build, type Vec3 } from './city/formations';
import type { Trip } from './map';

/** The film: my story from 2020, told as one day. Words, places and camera are all here. */
type Scene = { at: number; year: string; title: string; text: string; node?: number; tag?: string; steps?: string[] };
export const LENGTH = 77;
/** `node` is the building the scene is about, counted within the place shown at that moment. */
export const SCENES: Scene[] = [
  { at: 0, year: '', title: 'It starts in Banbasa', text: 'Small town, big mountains. Uttarakhand, right on the border with Nepal.' },
  { at: 3, year: '2020', title: 'College, from home', text: 'BSc IT at Amity University. Covid turned my first semester into a laptop screen.', node: 0, tag: 'Home' },
  { at: 6.4, year: '2021', title: 'Then I moved to Noida', text: 'New campus, new pace. Home became a once or twice a year thing.' },
  { at: 9.4, year: '2023', title: 'BSc in IT, done', text: 'Plus a summer at Prodigy InfoTech, turning raw data into dashboards.', node: 0, tag: 'Amity University, Noida' },
  { at: 13.4, year: '2023', title: 'Then a master’s in AI', text: 'Same campus, harder questions. My research on noisy brain signals was accepted at IEEE ICCCNT 2025.', node: 0, tag: 'Amity University, Noida', steps: ['64-channel EEG', 'LSTM', 'CNN-LSTM', 'Transformer'] },
  { at: 17.4, year: '2024', title: 'First AI job', text: 'Globe Capital Market, Connaught Place. Engineer by day, master’s student after hours.', node: 0, tag: 'Globe Capital, Ansal Bhawan', steps: ['Financial reports', 'AI summaries'] },
  { at: 23.4, year: '2025', title: 'July 2025: Dubai', text: 'Master’s done. One flight, a whole new skyline.' },
  { at: 32, year: '2025', title: 'Lazulite, Production City', text: 'My first job in Dubai, and people were copying proposals into slides by hand.', node: 0, tag: 'Lazulite, Makateb 4' },
  { at: 36.6, year: '2025', title: 'So I built AI that drafts', text: 'A product page goes in, branded slides come out. A person approves every one.', node: 0, tag: 'Lazulite, Makateb 4', steps: ['Extract', 'Condense', 'Review', 'Approve', 'Slides'] },
  { at: 41, year: '2025', title: 'December: Business Bay', text: 'Across the city to Unique Asset Experts, and into real estate.' },
  { at: 44.4, year: '2026', title: 'Ask about any property', text: 'Plain English in, a straight answer out, straight from company records.', node: 0, tag: 'Unique Asset Experts, Bayswater', steps: ['Records', 'Embed', 'Search', 'Gemini', 'Answer'] },
  { at: 49, year: '2026', title: 'Who should we call first?', text: 'My scoring service ranks every new lead, so nobody has to guess.', node: 0, tag: 'Unique Asset Experts, Bayswater', steps: ['Lead', 'API', 'Score', 'CRM'] },
  { at: 53.2, year: '2026', title: 'And freelance work', text: 'My own clients: chatbots, document intelligence and automation.', steps: ['Chatbots', 'Documents', 'Automation'] },
  { at: 57, year: '2026', title: 'Future Legacy, Exchange Tower', text: 'July 2026. A short walk across Business Bay, and a much bigger job.', node: 1, tag: 'Future Legacy, The Exchange Tower' },
  { at: 61.4, year: '2026', title: 'Now, the whole system', text: 'Not one feature. The whole web app a brokerage will run its sales on.', node: 1, tag: 'Future Legacy, The Exchange Tower', steps: ['Leads', 'Pipelines', 'Nine roles', 'Tests'] },
  { at: 68, year: '', title: 'What should we build next?', text: 'This city still has empty plots.' },
];
export const sceneAt = (t: number) => SCENES.reduce((n, s, i) => (t >= s.at ? i : n), 0);
/** The visits home run through three years. */
export const yearAt = (t: number) => (t > 7.4 && t < 9.4 ? String(Math.min(2023, 2021 + Math.floor((t - 7.4) / 0.7))) : SCENES[sceneAt(t)].year);

/** Map scenes: film time in and out, and which trip in map.ts to draw over its own length. */
const MAPS: { from: number; to: number; trip: Trip; length: number }[] = [
  { from: 0, to: 3.2, trip: 'home', length: 3.2 },
  { from: 6.2, to: 9.8, trip: 'visits', length: 3.6 },
  { from: 17.2, to: 19.4, trip: 'work', length: 2.2 },
  { from: 23.2, to: 32.4, trip: 'flight', length: 9.2 },
  { from: 40.8, to: 44.8, trip: 'bay', length: 4 },
];
export function mapAt(t: number) {
  const m = MAPS.find((x) => t >= x.from && t < x.to);
  if (!m) return null;
  return { trip: m.trip, t: ((t - m.from) / (m.to - m.from)) * m.length, show: Math.min(1, m.from ? (t - m.from) / 0.35 : 1, (m.to - t) / 0.5) };
}

type Key = [time: number, camera: Vec3, looksAt: Vec3];
type City = { id: string; build: Build; keys: Key[] };
/** Metres east, north and up, turned into city units. */
const m = (time: number, [e, n, h]: Vec3, [e2, n2, h2]: Vec3): Key => [time, [e / 40, h / 40, -n / 40], [e2 / 40, h2 / 40, -n2 / 40]];
const HOME: City = { id: 'film-home', build: homeSet, keys: [
  [2.6, [-3.2, 2.7, 10.2], [0, 0.5, 0]], [6.6, [0.5, 1.15, 6.7], [0, 0.45, 0]]] };
const AMITY: City = { id: 'film-amity', build: amitySet, keys: [
  m(9.2, [-250, -330, 230], [50, 10, 0]), m(12, [-110, -170, 80], [80, 40, 8]), m(14.6, [-20, -70, 40], [110, 60, 12]), m(17.6, [70, -30, 52], [100, 110, 10])] };
const DELHI: City = { id: 'film-delhi', build: delhiSet, keys: [
  m(18.8, [470, -520, 240], [180, -160, 0]), m(21, [350, -385, 95], [250, -262, 34]), m(23.6, [205, -385, 58], [262, -272, 38])] };
const PROD: City = { id: 'film-prod', build: productionSet, keys: [
  m(31.8, [90, -330, 250], [-170, 10, 0]), m(34.4, [-70, -128, 58], [-176, 2, 14]), m(37.4, [-122, -112, 24], [-176, -4, 17]), m(41.2, [-222, -118, 40], [-186, 2, 16])] };
/** These paths keep to the open sides of each tower: water by Bayswater, a park by The Exchange. */
const BAY: City = { id: 'film-bay', build: baySet, keys: [
  m(44.2, [260, -760, 400], [-240, -470, 30]), m(47, [-45, -560, 112], [-240, -482, 74]), m(50, [-92, -566, 66], [-240, -482, 76]), m(52.8, [-50, -480, 120], [-250, -470, 78]),
  m(55.2, [-210, -350, 250], [-540, -240, 80]), m(57.6, [-455, -455, 290], [-600, -238, 70]), m(60.2, [-506, -406, 165], [-612, -238, 74]), m(63.6, [-527, -373, 62], [-612, -238, 80]), m(66.8, [-519, -386, 104], [-612, -238, 84]),
  m(69, [-460, -420, 265], [-280, 60, 120]), m(72.5, [-190, -100, 310], [500, 620, 250]), m(77, [170, 240, 300], [777, 947, 350])] };
/** Cities change while a map covers them. */
export const cityAt = (t: number) => (t < 7.5 ? HOME : t < 18.2 ? AMITY : t < 25 ? DELHI : t < 42.5 ? PROD : BAY);

/** Sunrise in Banbasa, night in Dubai. */
const HOURS: [number, number][] = [[0, 6.8], [9, 9], [23, 11.5], [32, 13], [44, 14.6], [57, 16.2], [62, 17.1], [66, 17.9], [69, 18.5], [72, 19.2], [77, 20.4]];
export function hourAt(t: number) {
  const i = Math.max(1, HOURS.findIndex(([x]) => x >= t)), [a, p] = HOURS[i - 1], [b, q] = HOURS[i];
  return p + ((q - p) * (t - a)) / (b - a);
}
export const shotAt = (t: number, tall: boolean) => ({ ...curve(cityAt(t).keys, t), fov: tall ? 68 : 54 });

/** The JK logo: from the last frame of the map down into the same place in 3D, around the real Burj Khalifa. */
export const DIVE_LENGTH = 4.6;
export function diveAt(t: number, tall: boolean, metresHigh: number) {
  const fov = tall ? 68 : 54, up = metresHigh / 2 / Math.tan((fov * Math.PI) / 360);
  return { ...curve([m(0, [777, 935, up], [777, 947, 0]), m(2.7, [560, 180, 760], [777, 947, 260]), m(DIVE_LENGTH, tall ? [330, 60, 250] : [270, 330, 210], [777, 947, 390])], t), fov };
}
/** Cubic curve through camera keys. */
function curve(keys: Key[], t: number) {
  const row = (k: number) => { const [at, a, b] = keys[Math.max(0, Math.min(keys.length - 1, k))]; return [at, ...a, ...b]; };
  let k = 0;
  while (k < keys.length - 2 && t > keys[k + 1][0]) k++;
  const p = row(k - 1), a = row(k), b = row(k + 1), n = row(k + 2), d = b[0] - a[0], u = Math.max(0, Math.min(1, (t - a[0]) / d));
  const [, x, y, z, lx, ly, lz] = a.map((v, i) => {
    const m0 = k === 0 ? 0 : ((b[i] - p[i]) / (b[0] - p[0])) * d, m1 = k === keys.length - 2 ? 0 : ((n[i] - v) / (n[0] - a[0])) * d;
    return (2 * u ** 3 - 3 * u ** 2 + 1) * v + (u ** 3 - 2 * u ** 2 + u) * m0 + (3 * u ** 2 - 2 * u ** 3) * b[i] + (u ** 3 - u ** 2) * m1;
  });
  return { from: [x, y, z] as Vec3, look: [lx, ly, lz] as Vec3 };
}
