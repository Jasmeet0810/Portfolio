/** The maps. Countries come from Natural Earth (public domain, India's own view of its borders), Dubai from OpenStreetMap (ODbL). */
import { ORIGIN, loadPlaces, places, unpack, type PlaceName } from './city/places';

type Rings = number[][];
type Shapes = { land: Path2D; india: Path2D; uae: Path2D };
let shapes: Shapes | null = null;
/** True while the map hides the city completely, so the city can stop drawing. */
export const cover = { on: false };
const R = 180 / Math.PI;
const north = (lat: number) => Math.log(Math.tan(Math.PI / 4 + lat / 2 / R)) * R;

/** Dubai in detail: coast with its islands, lakes, main roads by class, the metro, and two drives along real roads. */
let dubai: { sea: Path2D; isles: Path2D; lakes: Path2D; roads: Path2D[]; metro: Path2D; arrive: Place[]; bay: Place[] } | null = null;
export async function loadMap() {
  if (shapes && dubai) return;
  loadPlaces().catch(() => {});
  const [res, city] = await Promise.all([fetch('/map.json'), fetch('/dubai.json')]);
  if (!res.ok || !city.ok) throw new Error('map');
  const d = (await city.json()) as Record<'sea' | 'isles' | 'lakes' | 'roads', number[][]> & Record<'arrive' | 'move', number[]>;
  const trace = (lines: Place[][], close: boolean) => {
    const p = new Path2D();
    for (const l of lines) { l.forEach(([x, y], i) => (i ? p.lineTo(x, -north(y)) : p.moveTo(x, -north(y)))); if (close) p.closePath(); }
    return p;
  };
  const rings = (v: number[][]) => trace(v.map((r) => unpack(r, 1e5)), true), kind = (k: number) => trace(d.roads.filter((r) => r[0] === k).map((r) => unpack(r.slice(1), 1e5)), false);
  dubai = { sea: rings(d.sea), isles: rings(d.isles), lakes: rings(d.lakes), roads: [kind(2), kind(1), kind(0)], metro: kind(9), arrive: unpack(d.arrive, 1e5), bay: unpack(d.move, 1e5) };
  const raw = (await res.json()) as Record<keyof Shapes, Rings>;
  const path = (rings: Rings) => {
    const p = new Path2D();
    for (const r of rings) {
      let x = r[0], y = r[1];
      p.moveTo(x / 1000, -north(y / 1000));
      for (let i = 2; i < r.length; i += 2) { x += r[i]; y += r[i + 1]; p.lineTo(x / 1000, -north(y / 1000)); }
      p.closePath();
    }
    return p;
  };
  shapes = { land: path(raw.land), india: path(raw.india), uae: path(raw.uae) };
}

type Place = [lon: number, lat: number];
const PLACES = { Banbasa: [80.08, 28.99], Noida: [77.333, 28.544], Delhi: [77.22, 28.632], Dubai: [55.27, 25.2], Airport: [55.3645, 25.2528], Lazulite: [55.18278, 25.03624], 'Unique Asset': [55.26422, 25.18408], 'Burj Khalifa': [55.27421, 25.19703] } satisfies Record<string, Place>;
type Name = keyof typeof PLACES;
/** Building outlines and streets of a real place, drawn when the map is close. */
const plans: Partial<Record<PlaceName, { walls: Path2D; roads: Path2D; water: Path2D }>> = {};
function planOf(name: PlaceName) {
  const p = places[name], [lon, lat] = ORIGIN[name], k = Math.cos(lat / R) * 111320, y0 = -north(lat);
  if (!p) return null;
  // Metres to map degrees. Mercator stretches north and east alike, so one scale fits both.
  const draw = (lines: Place[][], close: boolean) => { const q = new Path2D(); for (const l of lines) { l.forEach(([x, y], i) => (i ? q.lineTo(lon + x / k, y0 - y / k) : q.moveTo(lon + x / k, y0 - y / k))); if (close) q.closePath(); } return q; };
  return (plans[name] ??= { walls: draw(p.buildings.map((b) => b.ring), true), roads: draw(p.roads.map((r) => r.line), false), water: draw(p.water, true) });
}

/** Land with shallow water around it, drawn once per colour theme. Stroking every coast on every frame is too slow. */
const BOX = { west: 12, east: 128, top: -north(74), bottom: -north(-38), scale: 18 };
let coast: { key: string; image: HTMLCanvasElement } | null = null;
function coastline(land: string, shelf: string) {
  const key = land + shelf;
  if (coast?.key === key) return coast.image;
  const image = document.createElement('canvas'), k = BOX.scale, g = image.getContext('2d')!;
  image.width = (BOX.east - BOX.west) * k; image.height = (BOX.bottom - BOX.top) * k;
  g.scale(k, k); g.translate(-BOX.west, -BOX.top); g.lineJoin = 'round';
  const all = [shapes!.land, shapes!.india, shapes!.uae];
  g.strokeStyle = shelf; g.globalAlpha = 0.3;
  for (const wide of [1, 0.6, 0.28]) { g.lineWidth = wide; all.forEach((p) => g.stroke(p)); }
  g.globalAlpha = 1; g.fillStyle = g.strokeStyle = land; g.lineWidth = 0.05;
  all.forEach((p) => { g.fill(p); g.stroke(p); });
  coast = { key, image };
  return image;
}

const GULF = { west: 54.955, east: 55.515, top: -north(25.365), bottom: -north(24.935) };
type Colors = Record<'land' | 'sea' | 'shelf' | 'road' | 'casing' | 'main' | 'metro', string>;
/** `px` is pixels per degree, so lines keep their width on screen. */
function paintDubai(g: CanvasRenderingContext2D, c: Colors, px: number, thick: number, shallow = false) {
  const d = dubai!;
  g.lineJoin = g.lineCap = 'round';
  g.fillStyle = c.land; g.fillRect(GULF.west, GULF.top, GULF.east - GULF.west, GULF.bottom - GULF.top);
  g.fillStyle = c.sea; g.fill(d.sea);
  if (shallow) {
    // A soft edge, kept inside the sea.
    g.save(); g.clip(d.sea); g.strokeStyle = c.shelf; g.globalAlpha = 0.35;
    for (const wide of [0.012, 0.007, 0.003]) { g.lineWidth = wide; g.stroke(d.sea); g.stroke(d.isles); }
    // The edge of the data is not a coast.
    g.globalAlpha = 1; g.fillStyle = c.sea; g.fillRect(GULF.west, GULF.top, 0.0065, 1); g.fillRect(GULF.west, GULF.top, 1, 0.0065);
    g.restore();
  }
  g.fillStyle = c.land; g.fill(d.isles); g.fillStyle = c.sea; g.fill(d.lakes);
  d.roads.forEach((p, i) => { g.strokeStyle = c.casing; g.lineWidth = ([2.6, 4.4, 6][i] * thick) / px; g.stroke(p); });
  d.roads.forEach((p, i) => { g.strokeStyle = i ? c.main : c.road; g.lineWidth = ([1.3, 2.6, 4][i] * thick) / px; g.stroke(p); });
  g.strokeStyle = c.metro; g.lineWidth = 1.6 / px; g.setLineDash([6 / px, 4 / px]); g.stroke(d.metro); g.setLineDash([]);
}
/** The whole city, drawn once per colour theme. */
let gulfImage: { key: string; image: HTMLCanvasElement } | null = null;
function dubaiImage(c: Colors) {
  const key = Object.values(c).join();
  if (gulfImage?.key === key) return gulfImage.image;
  const image = document.createElement('canvas'), k = (innerWidth < 760 ? 1800 : 3000) / (GULF.east - GULF.west), g = image.getContext('2d')!;
  image.width = (GULF.east - GULF.west) * k; image.height = (GULF.bottom - GULF.top) * k;
  g.scale(k, k); g.translate(-GULF.west, -GULF.top);
  paintDubai(g, c, 2600, 1, true);
  gulfImage = { key, image };
  return image;
}

type Plan = NonNullable<ReturnType<typeof planOf>>;
function paintPlan(g: CanvasRenderingContext2D, p: Plan, c: Colors, wall: string, px: number) {
  g.fillStyle = c.sea; g.fill(p.water);
  g.strokeStyle = c.casing; g.lineWidth = 0.00012; g.stroke(p.roads); g.strokeStyle = c.road; g.lineWidth = 0.00008; g.stroke(p.roads);
  g.fillStyle = wall; g.fill(p.walls); g.strokeStyle = c.casing; g.lineWidth = 0.8 / px; g.stroke(p.walls);
}
/** Streets around the Burj Khalifa for the end of the logo trip, drawn once. Drawing them on every frame is too slow. */
const CLOSE = { x: PLACES['Burj Khalifa'][0], y: -north(PLACES['Burj Khalifa'][1]), w: innerWidth < 760 ? 0.044 : 0.07, h: innerWidth < 760 ? 0.029 : 0.046, span: 0.04 };
let closeImage: { key: string; image: HTMLCanvasElement } | null = null;
function streetsImage(c: Colors, wall: string) {
  const key = Object.values(c).join() + wall, p = planOf('bay');
  if (closeImage?.key === key) return closeImage.image;
  if (!p) return null;
  const px = 62500, k = innerWidth < 760 ? px : px * 0.85 * Math.min(devicePixelRatio, 1.25), image = document.createElement('canvas'), g = image.getContext('2d')!;
  image.width = CLOSE.w * k; image.height = CLOSE.h * k;
  g.scale(k, k); g.translate(CLOSE.w / 2 - CLOSE.x, CLOSE.h / 2 - CLOSE.y);
  paintDubai(g, c, px, (3 * CLOSE.span) / LOGO_SPAN); paintPlan(g, p, c, wall, px);
  closeImage = { key, image };
  return image;
}

/** The Yamuna past Delhi and Noida, approximate. */
const YAMUNA = (() => { const p = new Path2D(); ([[77.12, 28.98], [77.2, 28.85], [77.225, 28.75], [77.232, 28.7], [77.25, 28.66], [77.268, 28.61], [77.3, 28.57], [77.312, 28.54], [77.345, 28.5], [77.41, 28.42], [77.5, 28.3]] as Place[]).forEach(([x, y], i) => (i ? p.lineTo(x, -north(y)) : p.moveTo(x, -north(y)))); return p; })();

type View = [time: number, lon: number, lat: number, span: number];
type Pin = [name: Name, from: number, to: number];
/** `span` is degrees across the picture. `go` moves a marker between two places, `rounds` there and back. `drive` follows real roads. */
type Script = { views: View[]; pins: Pin[]; go?: { from: Name; to: Name; start: number; end: number; by: 'air' | 'road'; rounds?: number }; drive?: { road: 'arrive' | 'bay'; start: number; end: number }; india: [number, number]; region?: boolean; gulf?: boolean; title?: [number, number] };
export type Trip = 'home' | 'visits' | 'work' | 'flight' | 'bay' | 'logo';
const ALWAYS: [number, number] = [90, 91];
const SCRIPTS: Record<Trip, Script> = {
  home: { views: [[0, 80, 23.2, 52], [0.9, 79.8, 24.4, 46], [2.9, 80.08, 28.98, 1.4], [3.2, 80.08, 28.99, 1]], pins: [['Banbasa', 0.2, 99]], india: ALWAYS, title: [0, 1.3] },
  visits: { views: [[0, 80.08, 28.98, 1], [0.6, 78.75, 28.85, 4.5], [2.9, 78.7, 28.85, 4.4], [3.6, 77.333, 28.544, 0.3]], pins: [['Banbasa', -1, 99], ['Noida', 0, 99]], go: { from: 'Banbasa', to: 'Noida', start: 0.5, end: 3, by: 'road', rounds: 1.5 }, india: ALWAYS, region: true },
  work: { views: [[0, 77.333, 28.55, 0.2], [0.5, 77.28, 28.59, 0.36], [1.5, 77.28, 28.59, 0.34], [2.2, 77.2225, 28.628, 0.03]], pins: [['Noida', -1, 99], ['Delhi', 0, 99]], go: { from: 'Noida', to: 'Delhi', start: 0.4, end: 1.6, by: 'road' }, india: ALWAYS },
  flight: {
    views: [[0, 77.22, 28.62, 0.8], [0.9, 72, 27.3, 30], [2.9, 58, 26, 15], [4.4, 55.22, 25.13, 0.36], [6.2, 55.22, 25.13, 0.34], [8.2, 55.2, 25.05, 0.1], [9.2, 55.183, 25.036, 0.018]],
    pins: [['Delhi', 0, 2.6], ['Dubai', 1.2, 3.6], ['Airport', 4.2, 7], ['Lazulite', 4.8, 99]], go: { from: 'Delhi', to: 'Airport', start: 0.7, end: 3.7, by: 'air' }, drive: { road: 'arrive', start: 4.4, end: 7.6 }, india: [1.2, 2.4], gulf: true,
  },
  bay: {
    views: [[0, 55.183, 25.036, 0.03], [1, 55.23, 25.115, 0.24], [2.6, 55.24, 25.13, 0.22], [4, 55.264, 25.184, 0.02]],
    pins: [['Lazulite', -1, 99], ['Unique Asset', 0.6, 99]], drive: { road: 'bay', start: 0.7, end: 3 }, india: ALWAYS, gulf: true,
  },
  logo: {
    views: [[0, 80, 23.2, 52], [0.5, 80, 23.2, 52], [2.4, 68.5, 27.2, 31], [4, 57.5, 25.9, 14], [5.2, 55.22, 25.15, 0.36], [6.1, 55.235, 25.16, 0.31], [7.8, 55.27421, 25.19703, 0.018]],
    pins: [['Delhi', 0.6, 3.6], ['Dubai', 1.8, 4.6]], go: { from: 'Delhi', to: 'Airport', start: 1.2, end: 4.8, by: 'air' }, india: [2, 3.4], gulf: true, title: [0, 2],
  },
};
export const LOGO_LENGTH = 7.8;
/** Degrees across the last frame of the logo trip. The flight into the 3D city starts from the same height. */
export const LOGO_SPAN = 0.018;
const smooth = (u: number) => { const c = Math.max(0, Math.min(1, u)); return c * c * (3 - 2 * c); };
function viewAt(t: number, VIEWS: View[]) {
  let i = 0;
  while (i < VIEWS.length - 2 && t > VIEWS[i + 1][0]) i++;
  const a = VIEWS[i], b = VIEWS[i + 1], u = smooth((t - a[0]) / (b[0] - a[0])), span = a[3] * (b[3] / a[3]) ** u;
  // Close in on the centre at the same rate as the zoom, so the target stays in the picture.
  const w = Math.abs(a[3] - b[3]) > a[3] * 0.3 ? (a[3] - span) / (a[3] - b[3]) : u;
  return { lon: a[1] + (b[1] - a[1]) * w, lat: a[2] + (b[2] - a[2]) * w, span };
}

/** `beside` moves India to the right on wide screens, clear of a title. */
export function drawMap(canvas: HTMLCanvasElement, trip: Trip, t: number, beside = false) {
  const w = canvas.clientWidth, h = canvas.clientHeight, dpr = Math.min(devicePixelRatio, 2), g = canvas.getContext('2d');
  if (!g || !shapes || !w) return;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
  const css = getComputedStyle(canvas), color = (n: string) => css.getPropertyValue(n).trim();
  const sea = color('--map-sea'), land = color('--map-land'), focus = color('--map-focus'), shelf = color('--map-shelf'), ink = color('--map-ink'), sheet = color('--sheet'), hot = color('--glow'), pink = color('--map-pin');
  const plan = SCRIPTS[trip], v = viewAt(t, plan.views), gulf = !!plan.gulf;
  // A phone sees a taller strip of land, so it ends closer in.
  if (trip === 'logo' && w < h) v.span *= 1 - 0.55 * smooth((t - 5.4) / 2.4);
  if (beside && trip === 'home' && w > h) v.lon -= 8 * smooth((2.2 - t) / 1.2);
  const s = Math.min(w, h * 1.25) / v.span, cx = w / 2, cy = h * 0.53, y0 = -north(v.lat);
  const put = ([lon, lat]: Place): Place => [cx + (lon - v.lon) * s, cy + (-north(lat) - y0) * s];
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = sea; g.fillRect(0, 0, w, h);
  g.save();
  g.translate(cx, cy); g.scale(s, s); g.translate(-v.lon, -y0);
  g.lineJoin = g.lineCap = 'round';
  const wide = 1 - smooth((s - 90) / 80);
  if (wide) { g.globalAlpha = wide; g.drawImage(coastline(land, shelf), BOX.west, BOX.top, BOX.east - BOX.west, BOX.bottom - BOX.top); }
  if (wide < 1 && v.lon < 60) {
    g.strokeStyle = shelf; g.globalAlpha = 0.3 * (1 - wide);
    for (const px of [22, 13, 6]) { g.lineWidth = px / s; g.stroke(shapes.uae); }
  }
  g.globalAlpha = 1;
  // Neighbouring outlines were simplified apart, so close the slivers between them.
  if (!gulf && wide < 1) { g.strokeStyle = land; g.lineWidth = 0.09; g.stroke(shapes.india); }
  g.fillStyle = land;
  for (const p of [shapes.land, shapes.india, shapes.uae]) g.fill(p);
  const indiaOn = (1 - smooth((t - plan.india[0]) / (plan.india[1] - plan.india[0]))) * (0.25 + 0.75 * smooth((v.span - 3) / 5)), uaeOn = gulf ? smooth((20 - v.span) / 6) * smooth((v.span - 1) / 3) : 0;
  for (const [p, on] of [[shapes.india, indiaOn], [shapes.uae, uaeOn]] as const) {
    if (!on) continue;
    g.globalAlpha = on; g.fillStyle = focus; g.fill(p);
    g.strokeStyle = pink; g.lineWidth = 1.5 / s; g.stroke(p);
  }
  const near = smooth((3 - v.span) / 2);
  if (near && !gulf) { g.globalAlpha = near; g.strokeStyle = sea; g.lineWidth = Math.max(3 / s, 0.004); g.stroke(YAMUNA); }
  const road = color('--map-road'), casing = color('--map-casing'), main = color('--map-main'), colors = { land, sea, shelf, road, casing, main, metro: color('--map-metro') };
  // Painted ahead, while the wide map is still, so the zoom doesn't stop for it.
  if (gulf && dubai) dubaiImage(colors);
  const close = trip === 'logo' && t > 0.25 && dubai ? streetsImage(colors, color('--map-wall')) : null;
  const inside = !!close && w / 2 / s < CLOSE.w / 2 && Math.max(cy, h - cy) / s < CLOSE.h / 2 && Math.abs(v.lon - CLOSE.x) + w / 2 / s < CLOSE.w / 2 && Math.abs(y0 - CLOSE.y) + Math.max(cy, h - cy) / s < CLOSE.h / 2;
  if (inside) g.drawImage(close!, CLOSE.x - CLOSE.w / 2, CLOSE.y - CLOSE.h / 2, CLOSE.w, CLOSE.h);
  else if (near && gulf && dubai) {
    const sharp = smooth((0.15 - v.span) / 0.05);
    if (sharp < 1) { g.globalAlpha = near; g.drawImage(dubaiImage(colors), GULF.west, GULF.top, GULF.east - GULF.west, GULF.bottom - GULF.top); }
    if (sharp) { g.globalAlpha = sharp; paintDubai(g, colors, s, Math.min(3, 0.34 / v.span)); }
  }
  const street = smooth((0.1 - v.span) / 0.05);
  if (street && !inside) for (const name of (gulf ? ['prod', 'bay'] : ['amity', 'cp']) as PlaceName[]) {
    const p = Math.abs(ORIGIN[name][0] - v.lon) < 0.08 ? planOf(name) : null;
    if (!p) continue;
    g.globalAlpha = street; paintPlan(g, p, colors, color('--map-wall'), s);
  }
  g.restore();

  const pulse = (t * 0.7) % 1, big = w < 700 ? 20 : 28, small = w < 700 ? 15 : 18;
  const go = plan.go;
  if (go) {
    const u = Math.max(0, Math.min(1, (t - go.start) / (go.end - go.start))), leg = u * (go.rounds ?? 0) * 2, way = Math.min(Math.floor(leg), Math.max(0, (go.rounds ?? 1) * 2 - 1));
    // One eased trip, or several there and back.
    const f = go.rounds ? (way % 2 ? 1 - smooth(leg - way) : smooth(leg - way)) : smooth(u), back = !!go.rounds && way % 2 === 1;
    const a = put(PLACES[go.from]), b = put(PLACES[go.to]), mid: Place = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - Math.abs(a[0] - b[0]) * (go.by === 'air' ? 0.28 : 0.12)];
    const along = (k: number): Place => [(1 - k) ** 2 * a[0] + 2 * k * (1 - k) * mid[0] + k * k * b[0], (1 - k) ** 2 * a[1] + 2 * k * (1 - k) * mid[1] + k * k * b[1]];
    const line = (to: number) => { g.beginPath(); g.moveTo(...a); for (let i = 1; i <= 48; i++) g.lineTo(...along((to * i) / 48)); g.stroke(); };
    const on = go.by === 'air' ? 1 - smooth((t - go.end) / 0.5) : smooth((t - go.start + 0.4) / 0.4);
    if (on > 0 && (u > 0 || go.by === 'road')) {
      g.lineCap = 'round'; g.globalAlpha = on;
      if (go.by === 'road') { g.strokeStyle = ink; g.globalAlpha = on * 0.45; g.lineWidth = 2; g.setLineDash([2, 8]); line(1); g.setLineDash([]); g.globalAlpha = on; }
      g.strokeStyle = hot; g.lineWidth = 3; line(f);
      const p = along(f), q = along(f > 0.5 ? f - 0.02 : f + 0.02), dir = (f > 0.5 ? 1 : -1) * (back ? -1 : 1);
      g.save(); g.translate(...p); g.rotate(Math.atan2((p[1] - q[1]) * dir, (p[0] - q[0]) * dir)); g.fillStyle = ink; g.strokeStyle = sheet; g.lineWidth = 1.5;
      g.beginPath();
      // A small airliner, or a bus, seen from above.
      if (go.by === 'air') ([[15, 0], [10, -2.4], [3, -2.6], [-4, -13], [-7.5, -13], [-3.5, -2.4], [-10, -2], [-13, -6], [-15, -6], [-13.5, 0]] as Place[]).forEach(([x, y], i, all) => { if (!i) g.moveTo(x, y); else g.lineTo(x, y); if (i === all.length - 1) for (let k = all.length - 2; k > 0; k--) g.lineTo(all[k][0], -all[k][1]); });
      else g.roundRect(-13, -5.5, 26, 11, 3.5);
      g.closePath(); g.stroke(); g.fill();
      if (go.by === 'road') { g.fillStyle = sheet; g.fillRect(6.5, -3.5, 3, 7); }
      g.restore();
    }
  }
  if (plan.drive && dubai) {
    const line = dubai[plan.drive.road], f = smooth((t - plan.drive.start) / (plan.drive.end - plan.drive.start)), on = smooth((t - plan.drive.start + 0.5) / 0.4);
    const at = [0];
    for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], north(line[i][1]) - north(line[i - 1][1])));
    const gone = f * at[at.length - 1], k = Math.max(1, at.findIndex((d) => d >= gone)), q = (gone - at[k - 1]) / (at[k] - at[k - 1] || 1), pts = line.map(put);
    const here: Place = [pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * q, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * q];
    g.lineCap = g.lineJoin = 'round'; g.globalAlpha = on;
    for (const [style, width] of [[sheet, 9], [hot, 5]] as const) { g.strokeStyle = style; g.lineWidth = width; g.beginPath(); pts.slice(0, k).forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.lineTo(...here); g.stroke(); }
    g.fillStyle = ink; g.strokeStyle = sheet; g.lineWidth = 3; g.beginPath(); g.arc(...here, 9, 0, 7); g.fill(); g.stroke();
  }
  const label = (at: Place, text: string, on: number, size: number, dot = true, left = false, above = false) => {
    if (on <= 0.01) return;
    const [x, y] = put(at);
    g.globalAlpha = on;
    if (dot) {
      g.strokeStyle = pink; g.lineWidth = 2; g.globalAlpha = on * (1 - pulse); g.beginPath(); g.arc(x, y, 6 + pulse * 20, 0, 7); g.stroke(); g.globalAlpha = on;
      g.fillStyle = pink; g.strokeStyle = sheet; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.stroke();
    }
    g.font = `700 ${size}px ${css.getPropertyValue('--display')}`; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = sheet; g.fillStyle = ink; g.textBaseline = 'middle'; g.textAlign = !dot || above ? 'center' : left ? 'right' : 'left';
    const tx = x + (dot && !above ? (left ? -15 : 15) : 0), ty = above ? y - 26 : y; g.strokeText(text, tx, ty); g.fillText(text, tx, ty);
  };
  /** A small dot on the exact place, with its name beside it. */
  const spot = (at: Place, text: string, on: number, left: boolean) => {
    const [x, y] = put(at);
    g.globalAlpha = on; g.fillStyle = ink; g.strokeStyle = sheet; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 4, 0, 7); g.stroke(); g.fill();
    g.font = `700 ${small}px ${css.getPropertyValue('--display')}`; g.lineWidth = 5; g.lineJoin = 'round'; g.textBaseline = 'middle'; g.textAlign = left ? 'right' : 'left';
    g.strokeText(text, x + (left ? -10 : 10), y); g.fillText(text, x + (left ? -10 : 10), y);
  };
  if (plan.title) label([79, 21.5], 'India', 1 - smooth((t - plan.title[1]) / 0.8), big * 1.5, false);
  if (plan.region) {
    const on = smooth((7 - v.span) / 2) * smooth((v.span - 2) / 1.5);
    label([79.25, 29.75], 'Uttarakhand', on, small, false); label([81.05, 29.35], 'Nepal', on * 0.8, small, false);
  }
  const says: Partial<Record<Name, string>> = trip === 'work' ? { Delhi: 'Connaught Place' } : { Airport: w < 700 ? 'Airport' : 'Dubai Airport' };
  const wideGulf = gulf ? smooth((0.6 - v.span) / 0.15) * smooth((v.span - 0.16) / 0.08) : 0, tight = w < 700;
  if (wideGulf) {
    label([55.137, 25.137], 'Palm Jumeirah', wideGulf, small, false); label([55.168, 25.222], 'The World', wideGulf * 0.8, small, false);
    if (!tight) { spot([55.1403, 25.0805], 'Dubai Marina', wideGulf, true); spot([55.3004, 25.2355], 'Dubai Frame', wideGulf, true); spot([55.1853, 25.1412], 'Burj Al Arab', wideGulf, true); }
  }
  // The tower stands on its real spot, drawn as a small landmark.
  const tower = gulf ? smooth((0.6 - v.span) / 0.15) * (trip === 'logo' ? 1 : smooth((v.span - 0.16) / 0.08)) : 0;
  if (tower > 0.01) {
    const [x, y] = put(PLACES['Burj Khalifa']), tall = trip === 'logo' ? 46 : 34;
    g.globalAlpha = tower;
    g.fillStyle = pink; g.strokeStyle = sheet; g.lineWidth = 2.5; g.beginPath(); g.ellipse(x, y, 7, 4, 0, 0, 7); g.stroke(); g.fill();
    g.fillStyle = ink; g.lineJoin = 'round'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(x - 6, y);
    for (const [half, up] of [[6, 0.22], [4.6, 0.22], [4.6, 0.42], [3.2, 0.42], [3.2, 0.62], [1.7, 0.62], [1.7, 0.78], [0.5, 0.78], [0.5, 1]]) g.lineTo(x - half, y - tall * up);
    for (const [half, up] of [[0.5, 1], [0.5, 0.78], [1.7, 0.78], [1.7, 0.62], [3.2, 0.62], [3.2, 0.42], [4.6, 0.42], [4.6, 0.22], [6, 0.22], [6, 0]]) g.lineTo(x + half, y - tall * up);
    g.closePath(); g.stroke(); g.fill();
    g.font = `700 ${trip === 'logo' ? big * 0.85 : small}px ${css.getPropertyValue('--display')}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.lineWidth = 5; g.strokeStyle = sheet;
    g.strokeText('Burj Khalifa', x + 13, y - tall * 0.4); g.fillText('Burj Khalifa', x + 13, y - tall * 0.4);
  }
  for (const [name, from, to] of plan.pins) {
    const on = smooth((t - from) / 0.5) * (1 - smooth((t - to) / 0.4));
    label(PLACES[name], says[name] ?? name, on, big, true, (!!plan.region && name === 'Noida' && !tight) || (tight && name === 'Airport'), !!plan.region && tight);
  }
  g.globalAlpha = 1;
}
