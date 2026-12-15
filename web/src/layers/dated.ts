import { DATE_TOKEN, HLS_MAX_ZOOM, type LayerDef, type LayerSource, YEAR_TOKEN } from './catalog';

// Dated imagery (design add-dated-imagery): the date in the address, the dates with imagery over a point from the HLS
// granule list of NASA CMR and the default date. The module has no React and no store: the network is the given
// fetch, "today" is the given date (tests).

// d=YYYY-MM-DD: neither the old client nor the upstream use the key d (enableHashState in src/ of the old client)
export const DATE_PARAM = 'd';

// Granule search of NASA CMR (https://cmr.earthdata.nasa.gov/search/site/docs/search/api.html): CORS *, no key. GIBS
// draws its HLS layers from the products HLSS30 and HLSL30, so a day is in the list only if GIBS has imagery for it.
// Before, the list came from the scenes of Earth Search, and GIBS had no imagery for 6 of the last 16 of those days over
// Kazbegi on 2026-12-15, the clearest day too: the map stayed gray (design satellite-imagery-gaps)
export const HLS_GRANULES_URL = 'https://cmr.earthdata.nasa.gov/search/granules.json';
const HLS_PRODUCTS = ['HLSS30', 'HLSL30'];
// In 90 days, Kazbegi has 53 granules of both products; near the pole the MGRS squares overlap and a day has many
// granules: one page up to 500 (CMR allows 2000); with more, only old dates are lost, because the sort is by date,
// descending
const SEARCH_LIMIT = 500;
export const DATES_DAYS = 90;
// HLS comes out 2–3 days after the capture (https://www.earthdata.nasa.gov/data/projects/hls), and GIBS draws a new
// granule some hours later: a date this young can still have transparent tiles
export const HLS_LATENCY_DAYS = 3;
// the granule cloud cover (cloud_cover, for a 110 km MGRS square) at which the date counts as clear
export const CLEAR_CLOUD_COVER = 20;
// the first L30 date in the GIBS WMTSCapabilities: there are no HLS images before it
export const FIRST_DATE = '2013-03-22';

export type Satellite = 'Sentinel-2' | 'Landsat';

export interface ImageryDate {
    date: string;
    // the smallest cloud cover of the scenes of the day, percent; null — the service did not give it
    cloudCover: number | null;
    satellites: Satellite[];
}

export interface Point {
    lat: number;
    lng: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function isoDay(date: Date): string {
    return date.toISOString().slice(0, 10);
}

// only a real date: Date.UTC would move 2026-02-30 to March
export function isDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/u.test(value)) {
        return false;
    }
    const time = Date.parse(`${value}T00:00:00Z`);
    return !Number.isNaN(time) && isoDay(new Date(time)) === value;
}

// before the first HLS images there is a gray map without explanation, so such a date is dropped
export function parseDateParam(values: readonly string[] | undefined): string | null {
    return values?.length === 1 && isDate(values[0]) && values[0] >= FIRST_DATE ? values[0] : null;
}

// how many full days passed from the image date to today (UTC)
export function ageDays(date: string, today: Date): number {
    return Math.round((Date.parse(`${isoDay(today)}T00:00:00Z`) - Date.parse(`${date}T00:00:00Z`)) / DAY_MS);
}

// A layer with dated for a date: DATE_TOKEN in the templates, YEAR_TOKEN in the attribution (the Copernicus year is the
// image year)
export function withDate(layer: LayerDef, date: string): LayerDef {
    const { source } = layer;
    return {
        ...layer,
        source: {
            ...source,
            tiles: source.tiles?.map((tile) => tile.replaceAll(DATE_TOKEN, date)),
            attribution: source.attribution?.replaceAll(YEAR_TOKEN, date.slice(0, 4)),
        } as LayerSource,
    };
}

// Scenes of both collections whose footprints contain the point, for DATES_DAYS days. A point, not the screen bbox: the
// cloud cover is a property of the granule, and the bbox of a small zoom touches about ten MGRS squares with different
// dates: the list is for the point of the map center
export function datesUrl(center: Point, today: Date): string {
    const from = isoDay(new Date(today.getTime() - DATES_DAYS * DAY_MS));
    const params = new URLSearchParams({
        point: `${center.lng},${center.lat}`,
        temporal: `${from}T00:00:00Z,`,
        page_size: String(SEARCH_LIMIT),
        sort_key: '-start_date',
    });
    for (const product of HLS_PRODUCTS) {
        params.append('short_name', product);
    }
    return `${HLS_GRANULES_URL}?${params}`;
}

interface Granule {
    title?: unknown;
    time_start?: unknown;
    cloud_cover?: unknown;
}

// the product in the granule name: HLS.S30.T38TMN.2026345T075321.v2.0 (Sentinel-2), HLS.L30.… (Landsat 8 and 9)
function satelliteOf(title: unknown): Satellite | null {
    const product = typeof title === 'string' ? /^HLS\.([SL])30\./u.exec(title)?.[1] : undefined;
    if (!product) {
        return null;
    }
    return product === 'S' ? 'Sentinel-2' : 'Landsat';
}

// CMR gives the cloud cover as a string of a whole percent
function cloudCoverOf(value: unknown): number | null {
    const cloud = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
    return typeof cloud === 'number' && Number.isFinite(cloud) ? cloud : null;
}

// The granule list → dates from the newest to the oldest: the granules of one UTC day (two Sentinel-2 passes, Sentinel-2
// and Landsat) give one date with the smallest cloud cover
export function parseDates(body: unknown): ImageryDate[] {
    const granules = (body as { feed?: { entry?: Granule[] } } | null)?.feed?.entry;
    if (!Array.isArray(granules)) {
        throw new Error('HLS granules: no entries');
    }
    const byDate = new Map<string, ImageryDate>();
    for (const granule of granules) {
        const satellite = satelliteOf(granule.title);
        const date = typeof granule.time_start === 'string' ? granule.time_start.slice(0, 10) : '';
        if (!satellite || !isDate(date)) {
            continue;
        }
        const cloudCover = cloudCoverOf(granule.cloud_cover);
        const day = byDate.get(date) ?? { date, cloudCover: null, satellites: [] };
        if (cloudCover !== null && (day.cloudCover === null || cloudCover < day.cloudCover)) {
            day.cloudCover = cloudCover;
        }
        if (!day.satellites.includes(satellite)) {
            day.satellites.push(satellite);
            day.satellites.sort();
        }
        byDate.set(date, day);
    }
    return [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
}

// The newest clear date that is at least HLS_LATENCY_DAYS old, otherwise the least cloudy of these dates, otherwise
// the newest date (all dates are younger). dates go from the newest to the oldest
export function defaultDate(dates: readonly ImageryDate[], today: Date): string | null {
    const ready = dates.filter((item) => ageDays(item.date, today) >= HLS_LATENCY_DAYS);
    const clear = ready.find((item) => item.cloudCover !== null && item.cloudCover <= CLEAR_CLOUD_COVER);
    if (clear) {
        return clear.date;
    }
    const cloudiness = (item: ImageryDate) => item.cloudCover ?? Number.POSITIVE_INFINITY;
    const leastCloudy = ready.reduce<ImageryDate | null>(
        (best, item) => (best && cloudiness(best) <= cloudiness(item) ? best : item),
        null,
    );
    return leastCloudy?.date ?? dates[0]?.date ?? null;
}

export async function fetchDates(
    fetchImpl: typeof fetch,
    center: Point,
    today: Date,
    signal?: AbortSignal,
): Promise<ImageryDate[]> {
    const response = await fetchImpl(datesUrl(center, today), { signal });
    if (!response.ok) {
        throw new Error(`HLS granules: HTTP ${response.status}`);
    }
    return parseDates(await response.json());
}

// the addresses of the tiles that the map shows at its center: one tile for each GIBS template. MapLibre takes 256 px
// tiles of the zoom round(zoom + 1), and above HLS_MAX_ZOOM it stretches the tiles of that zoom
export function centerTiles(templates: readonly string[], view: Point & { zoom: number }): string[] {
    const z = Math.min(HLS_MAX_ZOOM, Math.max(0, Math.round(view.zoom + 1)));
    const n = 2 ** z;
    const rad = (view.lat * Math.PI) / 180;
    const x = Math.floor(((view.lng + 180) / 360) * n);
    const y = Math.floor(((1 - Math.asinh(Math.tan(rad)) / Math.PI) / 2) * n);
    return templates.map((template) =>
        template.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y)),
    );
}

async function isTransparent(tile: Blob): Promise<boolean> {
    const bitmap = await createImageBitmap(tile);
    const context = new OffscreenCanvas(16, 16).getContext('2d');
    if (!context) {
        return false;
    }
    context.drawImage(bitmap, 0, 0, 16, 16);
    return context.getImageData(0, 0, 16, 16).data.every((value, index) => index % 4 !== 3 || value === 0);
}

// Whether the map has imagery at its center for the chosen date. GIBS answers with a transparent PNG (200), 404 or 500
// where the satellites did not pass on that day. The check reads the tiles, not the granule list: the list misses some
// granules that GIBS draws (Landsat of 2026-11-25 over Tbilisi). A network failure throws: the answer is not known
export async function hasImagery(fetchImpl: typeof fetch, urls: readonly string[], signal?: AbortSignal) {
    const found = await Promise.all(
        urls.map(async (url) => {
            const response = await fetchImpl(url, { signal });
            return response.ok && !(await isTransparent(await response.blob()));
        }),
    );
    return found.includes(true);
}
