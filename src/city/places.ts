/** Real places, cut from OpenStreetMap (© OpenStreetMap contributors, ODbL). Metres east and north of each origin. */
export type PlaceName = 'amity' | 'cp' | 'prod' | 'bay';
export type Point = [east: number, north: number];
export type Place = {
  buildings: { height: number; from: number; campus: boolean; ring: Point[] }[];
  roads: { kind: number; link: boolean; lanes: number; line: Point[] }[];
  water: Point[][]; green: Point[][];
};
/** Origin of each place, as longitude and latitude. */
export const ORIGIN: Record<PlaceName, Point> = { amity: [77.3331, 28.5437], cp: [77.2205, 28.6305], prod: [55.1845, 25.0362], bay: [55.2665, 25.1885] };
const NAMES = Object.keys(ORIGIN) as PlaceName[];

/** Numbers are stored as steps from the point before. */
export function unpack(v: number[], scale: number): Point[] {
  const out: Point[] = [];
  let x = 0, y = 0;
  for (let i = 0; i < v.length; i += 2) { x += v[i]; y += v[i + 1]; out.push([x / scale, y / scale]); }
  return out;
}
export const places: Partial<Record<PlaceName, Place>> = {};
let loading: Promise<void> | null = null;
export function loadPlaces() {
  return (loading ??= Promise.all(NAMES.map(async (name) => {
    const res = await fetch(`/place-${name}.json`);
    if (!res.ok) throw new Error(name);
    const raw = (await res.json()) as Record<'b' | 'r' | 'w' | 'i' | 'g', number[][]>;
    places[name] = {
      buildings: raw.b.map(([height, from, campus, ...v]) => ({ height, from, campus: !!campus, ring: unpack(v, 2) })),
      roads: raw.r.map(([kind, lanes, ...v]) => ({ kind: kind % 10, link: kind > 9, lanes, line: unpack(v, 2) })),
      water: raw.w.map((v) => unpack(v, 2)), green: raw.g.map((v) => unpack(v, 2)),
    };
  })).then(() => undefined).catch((e: unknown) => { loading = null; throw e; }));
}
