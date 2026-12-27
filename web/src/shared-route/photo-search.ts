// Photos near a route from Wikimedia Commons (measurements and choices — design add-route-photos). The author of a link
// sees them in «Share route»; the link keeps the ones the author left, so a reader never searches.
import { sampleSegments } from '@/elevation/profile';
import { distance } from '@/tracks/geometry';
import type { LatLng } from '@/tracks/model';
import { checkedPhoto, photoUrl, type RoutePhoto } from '@/tracks/photos';

// Slots along the line, one photo in each: the photos show the whole route, not one popular place
export const PHOTOS_SHOWN = 8;
// Fewer photos do not make a strip: the block is not shown
export const PHOTOS_MIN = 3;

const API = 'https://commons.wikimedia.org/w/api.php';
// A photo further from the line does not show what a hiker sees
const NEAR_ROUTE = 300;
// A narrower original looks bad in the large view
const MIN_WIDTH = 1600;
// Views of the Earth from orbit have the coordinates of the ground below them: «ISS024-E-11001 - View of …»
const FROM_ORBIT = /\/(?:ISS|STS)\d+-/;
// One request: a circle, at most 50 files (with more the answer has no data of the image for a part of them)
const CIRCLE = 1500;
const CIRCLE_FILES = 50;
const CIRCLES_MIN = 3;
const CIRCLES_MAX = 8;
// Commons answers a fast series with «too busy» and then with 429 for half a minute
const PAUSE = 1500;
const BUSY_PAUSE = 3000;
const BUSY_RETRIES = 2;
const TOTAL_LIMIT = 30_000;

export interface PhotoSearch {
    fetch: typeof fetch;
    // the whole list at each change, in the order of the line; a photo that is in the list stays in it
    onFound: (photos: RoutePhoto[]) => void;
    signal: AbortSignal;
}

interface Page {
    coordinates?: { lat: number; lon: number }[];
    imageinfo?: {
        width: number;
        height: number;
        mime: string;
        url: string;
        thumburl?: string;
        extmetadata?: Record<string, { value: string } | undefined>;
    }[];
}

interface Candidate {
    photo: RoutePhoto;
    // metres along the line and from the line
    at: number;
    away: number;
    assessed: boolean;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

// The author comes as HTML of a wiki page. The result is only shown as text, so leftovers of tags are harmless.
export function plainText(html: string): string {
    return html
        .replace(/<[^>]*>/g, ' ')
        .replace(/&(?:#(\d{1,6})|([a-z]+));/gi, (whole, code?: string, name?: string) =>
            code ? String.fromCodePoint(Number(code)) : (ENTITIES[name?.toLowerCase() ?? ''] ?? whole),
        )
        .replace(/\s+/g, ' ')
        .replace(/ (?=[,.;)])/g, '')
        .trim();
}

function decodedPath(url: string): string | null {
    try {
        return decodeURIComponent(new URL(url).pathname);
    } catch {
        return null;
    }
}

function photoOf(page: Page): { photo: RoutePhoto; assessed: boolean } | null {
    const info = page.imageinfo?.[0];
    const place = page.coordinates?.[0];
    if (!info?.thumburl || !place) {
        return null;
    }
    if (info.mime !== 'image/jpeg' || info.width < MIN_WIDTH || info.width <= info.height) {
        return null;
    }
    const author = plainText(info.extmetadata?.Artist?.value ?? '');
    const licence = plainText(info.extmetadata?.LicenseShortName?.value ?? '');
    const file = decodedPath(info.url)?.split('/wikipedia/commons/')[1];
    if (!author || !licence || !file || FROM_ORBIT.test(file)) {
        return null;
    }
    const photo = checkedPhoto({ file, lat: place.lat, lng: place.lon, author, licence });
    // Commons shortens the address of a file with a long name: such a file cannot be shown by its name
    if (!photo || decodedPath(photoUrl(photo, 500)) !== decodedPath(info.thumburl)) {
        return null;
    }
    return { photo, assessed: Boolean(info.extmetadata?.Assessments?.value) };
}

function requestUrl({ lat, lng }: LatLng): string {
    const params = new URLSearchParams({
        action: 'query',
        format: 'json',
        formatversion: '2',
        origin: '*',
        generator: 'geosearch',
        ggscoord: `${lat.toFixed(5)}|${lng.toFixed(5)}`,
        ggsradius: String(CIRCLE),
        ggslimit: String(CIRCLE_FILES),
        ggsnamespace: '6',
        prop: 'imageinfo|coordinates',
        colimit: '500',
        iiprop: 'url|size|mime|extmetadata',
        iiurlwidth: '500',
        iiextmetadatafilter: 'Artist|LicenseShortName|Assessments',
        iiextmetadatalanguage: 'en',
    });
    return `${API}?${params}`;
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
        if (signal.aborted) {
            resolve();
            return;
        }
        const done = () => {
            clearTimeout(timer);
            signal.removeEventListener('abort', done);
            resolve();
        };
        const timer = setTimeout(done, ms);
        signal.addEventListener('abort', done);
    });
}

// null — Commons refuses or there is no network: more requests make no sense
async function pagesAround(place: LatLng, fetch: PhotoSearch['fetch'], signal: AbortSignal): Promise<Page[] | null> {
    for (let attempt = 0; attempt <= BUSY_RETRIES; attempt += 1) {
        if (attempt > 0) {
            await wait(BUSY_PAUSE, signal);
        }
        if (signal.aborted) {
            return null;
        }
        const response = await fetch(requestUrl(place), { signal });
        if (!response.ok) {
            return null;
        }
        // an error of the API comes with the status 200
        const answer = (await response.json()) as { error?: unknown; query?: { pages?: Page[] } };
        if (!answer.error) {
            return answer.query?.pages ?? [];
        }
    }
    return [];
}

// The middle first, then the quarters: with a slow network the first photos already show the whole route
function spreadOrder(count: number): number[] {
    const order: number[] = [];
    for (let step = count; step >= 1; step = Math.floor(step / 2)) {
        for (let index = Math.floor(step / 2); index < count; index += step) {
            if (!order.includes(index)) {
                order.push(index);
            }
        }
    }
    return order;
}

// Ends when the search is over; a failure gives the photos that are already found
export async function findPhotos(
    segments: readonly (readonly LatLng[])[],
    { fetch, onFound, signal }: PhotoSearch,
): Promise<void> {
    const rough = sampleSegments(segments, 50);
    const { length } = rough;
    if (!length || signal.aborted) {
        return;
    }
    // a line of hundreds of kilometres gets rarer samples: each file is compared with each sample
    const { points, distances } = length > 200_000 ? sampleSegments(segments, length / 4000) : rough;
    const limit = new AbortController();
    const stop = () => limit.abort();
    const timer = setTimeout(stop, TOTAL_LIMIT);
    signal.addEventListener('abort', stop);

    const slots = new Array<Candidate | undefined>(PHOTOS_SHOWN).fill(undefined);
    const placed = (page: Page): Candidate | null => {
        const found = photoOf(page);
        if (!found) {
            return null;
        }
        let nearest = -1;
        let away = NEAR_ROUTE;
        for (let index = 0; index < points.length; index += 1) {
            const metres = distance(points[index], found.photo);
            if (metres <= away) {
                away = metres;
                nearest = index;
            }
        }
        return nearest < 0 ? null : { ...found, at: distances[nearest], away };
    };
    const slotOf = ({ at }: Candidate) => Math.min(PHOTOS_SHOWN - 1, Math.floor((at / length) * PHOTOS_SHOWN));
    // A slot that has a photo keeps it: the author already looks at it and maybe removes others
    const fill = (pages: Page[]): boolean => {
        const candidates = pages
            .map(placed)
            .filter((candidate) => candidate !== null)
            .sort((a, b) => Number(b.assessed) - Number(a.assessed) || a.away - b.away);
        let changed = false;
        for (const candidate of candidates) {
            const slot = slotOf(candidate);
            if (!slots[slot]) {
                slots[slot] = candidate;
                changed = true;
            }
        }
        return changed;
    };

    const count = Math.min(CIRCLES_MAX, Math.max(CIRCLES_MIN, Math.ceil(length / 2000)));
    try {
        for (const [turn, index] of spreadOrder(count).entries()) {
            if (turn > 0) {
                await wait(PAUSE, limit.signal);
            }
            const target = ((index + 0.5) / count) * length;
            const sample = distances.findIndex((metres) => metres >= target);
            const pages = await pagesAround(points[sample < 0 ? points.length - 1 : sample], fetch, limit.signal);
            if (!pages || limit.signal.aborted) {
                return;
            }
            if (fill(pages)) {
                onFound(
                    slots
                        .filter((candidate) => candidate !== undefined)
                        .sort((a, b) => a.at - b.at)
                        .map(({ photo }) => photo),
                );
            }
        }
    } catch {
        // no network, a refusal without CORS or a wrong answer: the photos are an addition, the link works without them
    } finally {
        clearTimeout(timer);
        signal.removeEventListener('abort', stop);
    }
}
