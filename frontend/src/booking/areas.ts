/**
 * The service areas the booking form sends as `neighborhood`, with an approximate centre for each, so a
 * map pin or a search result can name its area without asking the customer. Pure, so it can be unit tested.
 *
 * The names must match ADDIS_NEIGHBORHOODS (shared/data/mockServices.ts); a test checks that.
 */

export type LatLng = [number, number];

export const AREA_CENTRES: Record<string, LatLng> = {
  'Bole Atlas': [8.999, 38.784],
  Kazanchis: [9.018, 38.764],
  'Old Airport': [8.987, 38.736],
  'Sarbet / Bisrate Gabriel': [8.995, 38.723],
  'CMC / Summit': [9.015, 38.838],
  'Gerji / Imperial': [9.001, 38.804],
  'Nifas Silk': [8.962, 38.745],
  'Mexico / Lideta': [9.011, 38.741],
};

/** Words in a search result that name one area. "Bole" alone is left out: the Bole sub-city covers several areas. */
const AREA_WORDS: Array<[RegExp, string]> = [
  [/\batlas\b/i, 'Bole Atlas'],
  [/\bkazanchis\b|ካዛንቺስ/i, 'Kazanchis'],
  [/\bold airport\b|አሮጌው ኤርፖርት/i, 'Old Airport'],
  [/\bsarbet\b|\bbisrate\b|ሳርቤት/i, 'Sarbet / Bisrate Gabriel'],
  [/\bcmc\b|\bsummit\b|ሰሚት/i, 'CMC / Summit'],
  [/\bgerji\b|\bimperial\b|ገርጂ/i, 'Gerji / Imperial'],
  [/\bnifas\s?silk\b|ንፋስ ስልክ/i, 'Nifas Silk'],
  [/\bmexico\b|\blideta\b|ሜክሲኮ|ልደታ/i, 'Mexico / Lideta'],
];

/** Beyond this distance from every centre the pin is outside the areas we serve by name, so the customer picks. */
export const MAX_AREA_DISTANCE_KM = 8;

export function distanceKm([lat1, lon1]: LatLng, [lat2, lon2]: LatLng): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

/** The closest known area to a point, or null when every area is farther than `maxKm`. */
export function nearestArea(point: LatLng, maxKm = MAX_AREA_DISTANCE_KM): string | null {
  let best: string | null = null;
  let bestKm = Infinity;
  for (const [area, centre] of Object.entries(AREA_CENTRES)) {
    const km = distanceKm(point, centre);
    if (km < bestKm) {
      best = area;
      bestKm = km;
    }
  }
  return bestKm <= maxKm ? best : null;
}

/** An area named in free text, such as a search result's label or neighbourhood. */
export function areaFromText(text: string): string | null {
  for (const [pattern, area] of AREA_WORDS) if (pattern.test(text)) return area;
  return null;
}

/** The area for a chosen place: named in its text first, otherwise the nearest centre to its coordinates. */
export function deriveArea(place: { text?: string; latitude?: number | null; longitude?: number | null }): string | null {
  const named = place.text ? areaFromText(place.text) : null;
  if (named) return named;
  if (typeof place.latitude === 'number' && typeof place.longitude === 'number')
    return nearestArea([place.latitude, place.longitude]);
  return null;
}

/** The area to show after the customer sets a pin: the nearest area, or what was there when the pin is far from all. */
export function areaAfterPin(current: string, point: LatLng): string {
  return nearestArea(point) ?? current;
}

/** Other names people type for an area, in English and Amharic, beyond its own name and translated label. */
const AREA_ALIASES: Record<string, string[]> = {
  'Bole Atlas': ['bole', 'ቦሌ'],
  Kazanchis: ['ካዛንቺስ'],
  'Old Airport': ['አሮጌው ኤርፖርት'],
  'Sarbet / Bisrate Gabriel': ['ሳርቤት', 'ብስራተ ገብርኤል'],
  'CMC / Summit': ['ሰሚት'],
  'Gerji / Imperial': ['ገርጂ'],
  'Nifas Silk': ['lafto', 'ላፍቶ'],
  'Mexico / Lideta': ['ሜክሲኮ', 'ልደታ'],
};

const normalise = (value: string) =>
  value
    .toLocaleLowerCase()
    .replace(/[/,.()\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

function namesFor(area: string, label: (area: string) => string): string[] {
  return [area, label(area), ...(AREA_ALIASES[area] ?? [])].map(normalise);
}

/**
 * The areas matching what the customer typed, by name, translated label or a known alias. An empty query
 * lists them all. Areas where a word starts with the text come before those that only contain it.
 */
export function filterAreas(query: string, areas: readonly string[], label: (area: string) => string = (a) => a): string[] {
  const q = normalise(query);
  if (!q) return [...areas];
  const starts: string[] = [];
  const contains: string[] = [];
  for (const area of areas) {
    const names = namesFor(area, label);
    if (names.some((name) => name.startsWith(q) || name.includes(` ${q}`))) starts.push(area);
    else if (names.some((name) => name.includes(q))) contains.push(area);
  }
  return [...starts, ...contains];
}

/** The one area the typed text settles on: an exact name or label, or the only match. Otherwise null. */
export function settleArea(query: string, areas: readonly string[], label: (area: string) => string = (a) => a): string | null {
  const q = normalise(query);
  if (!q) return null;
  const exact = areas.find((area) => namesFor(area, label).slice(0, 2).includes(q));
  if (exact) return exact;
  const matches = filterAreas(query, areas, label);
  return matches.length === 1 ? matches[0] : null;
}
