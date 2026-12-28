// Photos near a route from Wikimedia Commons (choices — design add-route-photos, the two kinds of requests and the
// measurements — design photos-near-one-place). The author of a link
// sees them in «Share route»; the link keeps the ones the author left, so a reader never searches.
import { sampleSegments } from '@/elevation/profile';
import { distance } from '@/tracks/geometry';
import type { LatLng } from '@/tracks/model';
import { checkedPhoto, photoUrl, type RoutePhoto } from '@/tracks/photos';
import { isOffSubject, type PhotoSubject, photoSubject } from './photo-subject';

// Parts of the line, first one photo in each: the photos show the whole route, not one popular place
export const PHOTOS_SHOWN = 8;
// The search drops photos of other subjects, so one photo that is left is a good one. None: the block is not shown.
export const PHOTOS_MIN = 1;

const API = 'https://commons.wikimedia.org/w/api.php';
// A photo further from the line does not show what a hiker sees (measurements — design relevant-route-photos)
const NEAR_ROUTE = 200;
// A narrower original looks bad in the large view
const MIN_WIDTH = 1600;
// A longer panorama is a thin band in the strip and in the large view
const MAX_RATIO = 2.5;
// Two photos of one author from one spot are a series: they show the same view
const SERIES = 100;
// The same, when the names of the two files differ only in the number
const SAME_NAME_SERIES = 500;
// Views of the Earth from orbit have the coordinates of the ground below them: «ISS024-E-11001 - View of …»
const FROM_ORBIT = /\/(?:ISS|STS)\d+-/;
// A search gives only names and places, so one answer covers kilometres of the line. Both numbers are limits of the API.
const SEARCH_RADIUS = 10_000;
const SEARCH_FILES = 500;
const SEARCHES_MAX = 8;
// With more files in one request the answer has no data of the image for a part of them
const DETAILS_FILES = 50;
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

// Commons gives the files of a search from the nearest one to the farthest one
interface Found {
    pageid: number;
    title: string;
    lat: number;
    lon: number;
    dist: number;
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

interface Answer {
    error?: unknown;
    query?: { geosearch?: Found[]; pages?: Page[] };
}

// Metres along the line and from the line
interface Place {
    at: number;
    away: number;
}

interface Candidate extends Place {
    photo: RoutePhoto;
    assessed: boolean;
    subject: PhotoSubject;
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

// «a/ab/River_near_Omalo_02.jpg» and «File:River near Omalo 02.jpg» → «River near Omalo 02»
const nameOf = (file: string) =>
    file
        .replace(/^.*\/|^File:/, '')
        .replace(/\.\w+$/, '')
        .replaceAll('_', ' ');

function photoOf(page: Page): Omit<Candidate, keyof Place> | null {
    const info = page.imageinfo?.[0];
    const place = page.coordinates?.[0];
    if (!info?.thumburl || !place) {
        return null;
    }
    if (info.mime !== 'image/jpeg' || info.width < MIN_WIDTH || info.width <= info.height) {
        return null;
    }
    if (info.width > info.height * MAX_RATIO) {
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
    const subject = photoSubject(nameOf(file), info.extmetadata?.Categories?.value.split('|') ?? []);
    return subject && { photo, subject, assessed: Boolean(info.extmetadata?.Assessments?.value) };
}

function requestUrl(params: Record<string, string>): string {
    const common = { action: 'query', format: 'json', formatversion: '2', origin: '*' };
    return `${API}?${new URLSearchParams({ ...common, ...params })}`;
}

function searchUrl({ lat, lng }: LatLng): string {
    return requestUrl({
        list: 'geosearch',
        gscoord: `${lat.toFixed(5)}|${lng.toFixed(5)}`,
        gsradius: String(SEARCH_RADIUS),
        gslimit: String(SEARCH_FILES),
        gsnamespace: '6',
    });
}

function detailsUrl(files: Found[]): string {
    return requestUrl({
        pageids: files.map(({ pageid }) => pageid).join('|'),
        prop: 'imageinfo|coordinates',
        colimit: '500',
        iiprop: 'url|size|mime|extmetadata',
        iiurlwidth: '500',
        iiextmetadatafilter: 'Artist|LicenseShortName|Assessments|Categories',
        iiextmetadatalanguage: 'en',
    });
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
async function ask(url: string, fetch: PhotoSearch['fetch'], signal: AbortSignal): Promise<Answer | null> {
    for (let attempt = 0; attempt <= BUSY_RETRIES; attempt += 1) {
        if (attempt > 0) {
            await wait(BUSY_PAUSE, signal);
        }
        if (signal.aborted) {
            return null;
        }
        const response = await fetch(url, { signal });
        if (!response.ok) {
            return null;
        }
        // an error of the API comes with the status 200
        const answer = (await response.json()) as Answer;
        if (!answer.error) {
            return answer;
        }
    }
    return {};
}

// The middle of the longest part of the line without a search: the middle of the line first, then its quarters
function nextCentre(covered: boolean[]): number | null {
    let best = { start: 0, count: 0 };
    let start = 0;
    for (let index = 0; index <= covered.length; index += 1) {
        if (index < covered.length && !covered[index]) {
            continue;
        }
        if (index - start > best.count) {
            best = { start, count: index - start };
        }
        start = index + 1;
    }
    return best.count ? best.start + Math.floor(best.count / 2) : null;
}

// «Alp Wärgistal 2022-10-02 01» and «Alp Wärgistal 2022-10-02 03» → one name
const wordsOnly = ({ file }: RoutePhoto) => nameOf(file).replace(/[^\p{L}]+/gu, ' ');
const isSeries = (a: RoutePhoto, b: RoutePhoto) =>
    a.author === b.author && distance(a, b) < (wordsOnly(a) === wordsOnly(b) ? SAME_NAME_SERIES : SERIES);
const isWide = ({ subject }: Candidate) => Number(subject === 'scenery');
const better = (a: Candidate, b: Candidate) =>
    Number(b.assessed) - Number(a.assessed) || isWide(b) - isWide(a) || a.away - b.away;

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

    const partOf = ({ at }: Place) => Math.min(PHOTOS_SHOWN - 1, Math.floor((at / length) * PHOTOS_SHOWN));
    const placeOf = (point: LatLng): Place | null => {
        let place: Place | null = null;
        let away = NEAR_ROUTE;
        for (let index = 0; index < points.length; index += 1) {
            // hundreds of files, thousands of samples: the latitude alone excludes most of the pairs
            if (Math.abs(points[index].lat - point.lat) * 111_000 > NEAR_ROUTE) {
                continue;
            }
            const metres = distance(points[index], point);
            if (metres <= away) {
                away = metres;
                place = { at: distances[index], away };
            }
        }
        return place;
    };

    const chosen: Candidate[] = [];
    const spare: Candidate[] = [];
    const show = () => onFound(chosen.toSorted((a, b) => a.at - b.at).map(({ photo }) => photo));
    // A photo in the list stays there: the author already looks at it and maybe removes others
    const choose = (pages: Page[]) => {
        const candidates = pages
            .map((page) => {
                const good = photoOf(page);
                const place = good && placeOf(good.photo);
                return place && { ...good, ...place };
            })
            .filter((candidate) => candidate !== null)
            .sort(better);
        const before = chosen.length;
        for (const candidate of candidates) {
            const taken = chosen.some(
                (other) => partOf(other) === partOf(candidate) || isSeries(other.photo, candidate.photo),
            );
            (taken ? spare : chosen).push(candidate);
        }
        if (chosen.length > before) {
            show();
        }
    };
    // Photos often stand close together on the line. Its empty parts give their places to the photos that are left, each
    // time to the one farthest from the photos in the list.
    const fillUp = () => {
        const before = chosen.length;
        while (chosen.length < PHOTOS_SHOWN) {
            const left = spare.filter(({ photo }) => !chosen.some((other) => isSeries(photo, other.photo)));
            if (!left.length) {
                break;
            }
            const apart = (candidate: Candidate) =>
                Math.min(...chosen.map(({ photo }) => distance(photo, candidate.photo)));
            chosen.push(left.sort((a, b) => apart(b) - apart(a) || better(a, b))[0]);
        }
        if (chosen.length > before) {
            show();
        }
    };

    const seen = new Set<number>();
    let queue: { file: Found; place: Place }[] = [];
    // The parts of the line without a photo first, in each part the nearest files first
    const nextFiles = (): Found[] => {
        const ranks = new Array<number>(PHOTOS_SHOWN).fill(0);
        for (const candidate of chosen) {
            ranks[partOf(candidate)] = DETAILS_FILES;
        }
        const ordered = queue
            .toSorted((a, b) => a.place.away - b.place.away)
            .map((item) => {
                const part = partOf(item.place);
                ranks[part] += 1;
                return { item, rank: ranks[part] };
            })
            .sort((a, b) => a.rank - b.rank)
            .map(({ item }) => item);
        queue = ordered.slice(DETAILS_FILES);
        return ordered.slice(0, DETAILS_FILES).map(({ file }) => file);
    };

    const covered = points.map(() => false);
    const cover = (centre: number, files: Found[]) => {
        // a full answer ends at its last file, not at the radius
        const reach = files.length < SEARCH_FILES ? SEARCH_RADIUS : (files.at(-1)?.dist ?? 0);
        for (let index = 0; index < points.length; index += 1) {
            covered[index] ||= index === centre || distance(points[index], points[centre]) <= reach - NEAR_ROUTE;
        }
    };

    try {
        for (let turn = 0; chosen.length < PHOTOS_SHOWN; turn += 1) {
            const centre = turn < SEARCHES_MAX ? nextCentre(covered) : null;
            if (centre === null && !queue.length) {
                break;
            }
            if (turn > 0) {
                await wait(PAUSE, limit.signal);
            }
            if (centre !== null) {
                const answer = await ask(searchUrl(points[centre]), fetch, limit.signal);
                if (!answer) {
                    break;
                }
                const files = answer.query?.geosearch ?? [];
                cover(centre, files);
                for (const file of files) {
                    const place = seen.has(file.pageid) ? null : placeOf({ lat: file.lat, lng: file.lon });
                    seen.add(file.pageid);
                    if (place && /\.jpe?g$/i.test(file.title) && !isOffSubject(nameOf(file.title))) {
                        queue.push({ file, place });
                    }
                }
            }
            const wanted = nextFiles();
            if (!wanted.length) {
                continue;
            }
            const answer = await ask(detailsUrl(wanted), fetch, limit.signal);
            if (!answer || limit.signal.aborted) {
                break;
            }
            choose(answer.query?.pages ?? []);
        }
    } catch {
        // no network, a refusal without CORS or a wrong answer: the photos are an addition, the link works without them
    } finally {
        clearTimeout(timer);
        signal.removeEventListener('abort', stop);
    }
    if (!signal.aborted) {
        fillUp();
    }
}
