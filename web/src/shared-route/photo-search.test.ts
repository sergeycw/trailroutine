import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { photoTitle, photoUrl, type RoutePhoto } from '@/tracks/photos';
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
}

function page(name: string, place: { lat: number; lng: number }, options: Options = {}) {
    const { width = 4000, height = 3000, mime = 'image/jpeg', author = 'Ann', assessed, file = name } = options;
    const path = `a/ab/${file}.jpg`;
    return {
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
                    ...(assessed ? { Assessments: { value: 'quality' } } : {}),
                },
            },
        ],
    };
}

const answer = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const found = (...pages: unknown[]) => answer({ query: { pages } });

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
    test('the requests cover the line, their number grows with its length', async () => {
        const latitudes = async (km: number) => {
            const centres: number[] = [];
            await search(km, async (url) => {
                centres.push(Number(new URL(url).searchParams.get('ggscoord')?.split('|')[0]));
                return found();
            });
            return centres.sort((a, b) => a - b).map((lat) => Math.round((lat - START.lat) * 111.2));
        };
        expect(await latitudes(6)).toEqual([1, 3, 5]);
        expect(await latitudes(10)).toEqual([1, 3, 5, 7, 9]);
        expect(await latitudes(80)).toEqual([5, 15, 25, 35, 45, 55, 65, 75]);
    });

    test('the list goes along the line and grows with each answer', async () => {
        let turn = 0;
        const { lists, names } = await search(6, async () => {
            turn += 1;
            return found(page(`Photo_${turn}`, north([3, 1, 5][turn - 1])));
        });
        expect(lists.map((photos) => photos.length)).toEqual([1, 2, 3]);
        expect(names).toEqual(['Photo 2', 'Photo 1', 'Photo 3']);
    });

    test('only wide photos that are large and near the line, no views from orbit', async () => {
        const { names } = await search(6, async () =>
            found(
                page('Far', north(0.5, 0.005)),
                page('Portrait', north(1, 0), { width: 3000, height: 4000 }),
                page('Small', north(2), { width: 1000, height: 700 }),
                page('Drawing', north(3), { mime: 'image/svg+xml' }),
                page('Nobody', north(4), { author: '' }),
                page('ISS048-E-8017_-_View_of_Earth', north(4.5)),
                page('Good', north(5)),
                { title: 'File:Broken.jpg' },
            ),
        );
        expect(names).toEqual(['Good']);
    });

    test('one photo for a part of the line: an assessed one, then the nearest one', async () => {
        const { names } = await search(6, async () =>
            found(
                page('Near', north(1)),
                page('Assessed', north(1, 0.001), { assessed: true }),
                page('Second', north(5, 0.002)),
                page('First', north(5)),
            ),
        );
        expect(names).toEqual(['Assessed', 'First']);
        const many = await search(80, async () =>
            found(...Array.from({ length: 40 }, (_, index) => page(`P${index}`, north(index * 2 + 1)))),
        );
        expect(many.names).toHaveLength(PHOTOS_SHOWN);
    });

    test('a busy server gets the same request again, then the search goes on', async () => {
        const urls: string[] = [];
        const { names } = await search(6, async (url) => {
            urls.push(url);
            return urls.length <= 3 ? answer({ error: { code: 'busy' } }) : found(page('Late', north(1)));
        });
        expect(new Set(urls.slice(0, 3)).size).toBe(1);
        expect(new Set(urls).size).toBe(3);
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
        const fetch = vi.fn(async () => {
            controller.abort();
            return found(page('Late', north(3)));
        });
        expect((await search(6, fetch, controller.signal)).lists).toEqual([]);
        expect(fetch).toHaveBeenCalledTimes(1);
    });
});

test('the author is text without markup', () => {
    expect(plainText('<a href="//x">Ann</a>, <b>Tbilisi</b> &amp; Co&#33;')).toBe('Ann, Tbilisi & Co!');
});
