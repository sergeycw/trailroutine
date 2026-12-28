import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { distance } from '@/tracks/geometry';
import { photoTitle, photoUrl, type RoutePhoto } from '@/tracks/photos';
import saved from './fixtures/commons-files.json';
import { findPhotos, PHOTOS_SHOWN, plainText } from './photo-search';

const START = { lat: 42, lng: 44 };
/** North from the start: one degree of latitude is about 111 km. */
const north = (km: number, east = 0) => ({ lat: START.lat + km / 111.2, lng: START.lng + east });
const line = (km: number) => [[START, north(km)]];

interface Options {
    width?: number;
    height?: number;
    mime?: string;
    author?: string;
    assessed?: boolean;
    file?: string;
    categories?: string;
}

function page(name: string, place: { lat: number; lng: number }, options: Options = {}) {
    const { width = 4000, height = 3000, mime = 'image/jpeg', author = 'Ann', assessed, file = name } = options;
    // most of the tests are not about the subject of a photo
    const { categories = 'Views of the valley' } = options;
    const path = `a/ab/${file}.jpg`;
    return {
        title: `File:${file}.${mime === 'image/jpeg' ? 'jpg' : 'svg'}`,
        coordinates: [{ lat: place.lat, lon: place.lng }],
        imageinfo: [
            {
                url: `https://upload.wikimedia.org/wikipedia/commons/${path}`,
                thumburl: photoUrl({ file: path, ...place, author, licence: '' }, 500),
                width,
                height,
                mime,
                extmetadata: {
                    Artist: { value: author },
                    LicenseShortName: { value: 'CC BY-SA 4.0' },
                    Categories: { value: categories },
                    ...(assessed ? { Assessments: { value: 'quality' } } : {}),
                },
            },
        ],
    };
}

const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
type Page = ReturnType<typeof page>;

/** A file of a real answer of Commons at a place of the test line. */
function savedPage({ title, categories, ...image }: (typeof saved.place)[number], at: { lat: number; lng: number }) {
    const extmetadata = {
        Artist: { value: 'Ann' },
        LicenseShortName: { value: 'CC BY-SA 4.0' },
        Categories: { value: categories },
    };
    return { title, coordinates: [{ lat: at.lat, lon: at.lng }], imageinfo: [{ ...image, extmetadata }] };
}
const titles = (files: typeof saved.place) => files.map(({ title }) => title.replace(/^File:|\.\w+$/g, ''));

/** Commons with these files: a search gives names and places from the nearest one, a request by `pageids` the rest. */
function commons(...pages: Page[]) {
    const requests: URL[] = [];
    const fetch = async (address: string) => {
        const url = new URL(address);
        requests.push(url);
        const ids = url.searchParams.get('pageids')?.split('|').map(Number);
        if (ids) {
            return answer({ query: { pages: ids.map((id) => ({ pageid: id, ...pages[id] })) } });
        }
        const [lat, lng] = (url.searchParams.get('gscoord') ?? '').split('|').map(Number);
        const geosearch = pages
            .map(({ title, coordinates: [at] }, pageid) => {
                const dist = distance({ lat, lng }, { lat: at.lat, lng: at.lon });
                return { pageid, title, ...at, dist };
            })
            .filter(({ dist }) => dist <= Number(url.searchParams.get('gsradius')))
            .sort((a, b) => a.dist - b.dist)
            .slice(0, Number(url.searchParams.get('gslimit')));
        return answer({ query: { geosearch } });
    };
    /** The centres of the searches, in km from the start. */
    const centres = () =>
        requests
            .filter((url) => url.searchParams.has('gscoord'))
            .map((url) => Number(url.searchParams.get('gscoord')?.split('|')[0]))
            .map((lat) => Math.round((lat - START.lat) * 111.2));
    const details = () => requests.flatMap((url) => url.searchParams.get('pageids')?.split('|').length ?? []);
    return { fetch, centres, details };
}

/** Runs the search to its end on fake time and returns each list that it gave. */
async function search(km: number, fetch: (url: string) => Promise<Response>, signal = new AbortController().signal) {
    const lists: RoutePhoto[][] = [];
    const done = findPhotos(line(km), {
        fetch: ((url: string) => fetch(url)) as typeof globalThis.fetch,
        onFound: (photos) => lists.push(photos),
        signal,
    });
    await vi.runAllTimersAsync();
    await done;
    return { lists, names: (lists.at(-1) ?? []).map(photoTitle) };
}

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    vi.useRealTimers();
});

describe('photos near a route', () => {
    test('the searches cover the line: one is enough for a short line', async () => {
        const centres = async (km: number) => {
            const server = commons();
            await search(km, server.fetch);
            return server.centres();
        };
        expect(await centres(12)).toEqual([6]);
        const long = await centres(60);
        expect(long[0]).toBe(30);
        for (let km = 0; km <= 60; km += 1) {
            expect(Math.min(...long.map((centre) => Math.abs(centre - km))), `${km} km`).toBeLessThanOrEqual(10);
        }
        expect(await centres(1000)).toHaveLength(8);
    });

    test('a full answer covers only the line up to its last file', async () => {
        // 600 files in the middle of the line, all of them too far from it to be shown
        const crowd = Array.from({ length: 600 }, (_, index) => page(`Town_${index}`, north(6, 0.03)));
        const server = commons(...crowd, page('Start', north(0)), page('End', north(12)));
        const { names } = await search(12, server.fetch);
        expect(server.centres().length).toBeGreaterThan(1);
        expect(names).toEqual(['Start', 'End']);
    });

    test('the list goes along the line and grows with each answer', async () => {
        const { lists, names } = await search(
            60,
            commons(page('Middle', north(30)), page('Start', north(1)), page('End', north(59))).fetch,
        );
        expect(lists.map((photos) => photos.length)).toEqual([1, 2, 3]);
        expect(names).toEqual(['Start', 'Middle', 'End']);
    });

    test('only wide photos that are large and near the line, no views from orbit', async () => {
        const { names } = await search(
            6,
            commons(
                page('Far', north(0.5, 0.005)),
                page('Portrait', north(1, 0), { width: 3000, height: 4000 }),
                page('Small', north(2), { width: 1000, height: 700 }),
                page('Drawing', north(3), { mime: 'image/svg+xml' }),
                page('Nobody', north(4), { author: '' }),
                page('ISS048-E-8017_-_View_of_Earth', north(4.5)),
                page('Good', north(5)),
            ).fetch,
        );
        expect(names).toEqual(['Good']);
    });

    test('a part of the line takes an assessed photo first, then the nearest one', async () => {
        const { lists } = await search(
            6,
            commons(
                page('Near', north(1)),
                page('Assessed', north(1, 0.001), { assessed: true }),
                page('Second', north(5, 0.002)),
                page('First', north(5)),
            ).fetch,
        );
        expect(lists[0].map(photoTitle)).toEqual(['Assessed', 'First']);
    });

    test('Photos near one place', async () => {
        const authors = ['Ann', 'Ben', 'Eve', 'Kim'];
        const { names } = await search(
            12,
            commons(...authors.map((author, index) => page(author, north(6 + index * 0.05), { author }))).fetch,
        );
        expect(names).toEqual(authors);
    });

    test('a series of one author from one spot gives one photo', async () => {
        const { names } = await search(
            12,
            commons(page('One', north(6)), page('Two', north(6.02)), page('Other', north(6.03), { author: 'Ben' }))
                .fetch,
        );
        expect(names).toEqual(['One', 'Other']);
    });

    test('many photos: the limit of the strip and of one request', async () => {
        const server = commons(
            ...Array.from({ length: 200 }, (_, index) =>
                page(`P${index}`, north(index * 0.05), { author: `Author ${index}` }),
            ),
        );
        const { names } = await search(10, server.fetch);
        expect(names).toHaveLength(PHOTOS_SHOWN);
        expect(server.details()).toEqual([50]);
    });

    test('a busy server gets the same request again, then the search goes on', async () => {
        const urls: string[] = [];
        const server = commons(page('Late', north(1)));
        const { names } = await search(6, async (url) => {
            urls.push(url);
            return urls.length <= 2 ? answer({ error: { code: 'busy' } }) : server.fetch(url);
        });
        expect(new Set(urls.slice(0, 3)).size).toBe(1);
        expect(new Set(urls).size).toBe(2);
        expect(names).toEqual(['Late']);
    });

    test('an error of the server or of the network ends the search', async () => {
        const refused = vi.fn(async () => answer('', 429));
        expect((await search(6, refused)).lists).toEqual([]);
        expect(refused).toHaveBeenCalledTimes(1);
        const offline = vi.fn(async () => Promise.reject(new TypeError('offline')));
        expect((await search(6, offline)).lists).toEqual([]);
        expect(offline).toHaveBeenCalledTimes(1);
    });

    test('a closed dialog stops the requests', async () => {
        const controller = new AbortController();
        const server = commons(page('Late', north(3)));
        const fetch = vi.fn(async (url: string) => {
            controller.abort();
            return server.fetch(url);
        });
        expect((await search(6, fetch, controller.signal)).lists).toEqual([]);
        expect(fetch).toHaveBeenCalledTimes(1);
    });
});

describe('relevance of route photos', () => {
    test('Photo of another subject', async () => {
        const server = commons(
            ...saved.other.map((file, index) => savedPage(file, north(index * 0.3))),
            savedPage(saved.place[0], north(5)),
        );
        expect((await search(6, server.fetch)).names).toEqual(titles(saved.place.slice(0, 1)));
        // the name alone excludes a part of the files: the search does not ask for their details
        expect(server.details()[0]).toBeLessThan(saved.other.length);
    });

    test('Photo of a place on the route', async () => {
        for (const [index, file] of saved.place.entries()) {
            const { names } = await search(6, commons(savedPage(file, north(3))).fetch);
            expect(names).toEqual(titles([saved.place[index]]));
        }
    });

    test('Photo with words that do not say its subject', async () => {
        const { names } = await search(6, commons(page('DSC_0042', north(3), { categories: '2018 in Tbilisi' })).fetch);
        expect(names).toEqual([]);
    });

    test('Photo far from the line', async () => {
        const { names } = await search(6, commons(page('Near', north(3, 0.002)), page('Far', north(5, 0.003))).fetch);
        expect(names).toEqual(['Near']);
    });

    test('Very narrow picture', async () => {
        const { names } = await search(
            6,
            commons(
                page('Band', north(1), { width: 9000, height: 3000 }),
                page('Wide', north(5), { width: 7000, height: 3000 }),
            ).fetch,
        );
        expect(names).toEqual(['Wide']);
    });

    test('Near duplicates', async () => {
        const { names } = await search(
            12,
            commons(
                page('Alp 01', north(3)),
                page('Alp 02', north(3.4, 0.0005)),
                page('Pass', north(3.6)),
                page('Alp 03', north(9)),
                page('Alp 04', north(9.2), { author: 'Ben' }),
            ).fetch,
        );
        expect(names).toEqual(['Alp 01', 'Pass', 'Alp 03', 'Alp 04']);
    });
});

test('the author is text without markup', () => {
    expect(plainText('<a href="//x">Ann</a>, <b>Tbilisi</b> &amp; Co&#33;')).toBe('Ann, Tbilisi & Co!');
});
