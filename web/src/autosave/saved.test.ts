import { describe, expect, test } from 'vitest';
import type { SegmentRoute } from '@/routing/line';
import { isReceived, type Track } from '@/tracks/model';
import { fromSaved, SAVED_VERSION, toSaved } from './saved';

const A = { lat: 41.690001234567, lng: 44.780009876543 };
const R = { lat: 41.6912, lng: 44.7811 };
// a waypoint exactly on the straight line between A and C: the simplification would remove it
const B = { lat: (A.lat + 41.71) / 2, lng: (A.lng + 44.8) / 2 };
const C = { lat: 41.71, lng: 44.8 };

const ROUTE: SegmentRoute = {
    waypoints: [0, 2, 3],
    legs: [
        { state: 'routed', activity: 'hiking' },
        { state: 'failed', activity: 'mtb' },
    ],
};

function track(fields: Partial<Track> = {}): Track {
    return { id: 't', name: 'T', segments: [], points: [], color: 0, visible: true, ...fields };
}

describe('трек → запись → трек', () => {
    test('Description stays in the track', () => {
        const [restored] = fromSaved(toSaved([track({ description: 'Take water', segments: [[A, C]] })])) ?? [];
        expect(restored.description).toBe('Take water');
        const [plain] = fromSaved(toSaved([track({ segments: [[A, C]] })])) ?? [];
        expect(plain.description).toBeUndefined();
    });

    test('Link of a route', () => {
        const link = { key: 'abcdefghij_KLMNOP-1234', stored: true };
        const [own] = fromSaved(toSaved([track({ link, segments: [[A, C]] })])) ?? [];
        expect(own.link).toEqual(link);
        expect(own.fromLink).toBeUndefined();
        const [saved] = fromSaved(toSaved([track({ link, fromLink: true, segments: [[A, C]] })])) ?? [];
        expect(saved).toMatchObject({ link, fromLink: true });
    });

    test('Page of a track that the previous version saved', () => {
        const link = { key: 'abcdefghij_KLMNOP-1234', stored: true, received: true as const };
        const saved = toSaved([track({ segments: [[A, C]] })]);
        const [restored] = fromSaved({ ...saved, tracks: [{ ...saved.tracks[0], link }] }) ?? [];
        expect(restored.link?.received).toBeUndefined();
        expect(isReceived(restored)).toBe(false);
    });

    test('photos stay in the track, an empty choice too', () => {
        const photo = { file: 'a/ab/Lake.jpg', lat: 42.1, lng: 45.2, author: 'Ann', licence: 'CC0' };
        const photosOf = (photos?: Track['photos']) =>
            fromSaved(toSaved([track({ photos, segments: [[A, C]] })]))?.[0].photos;
        expect(photosOf([photo])).toEqual([photo]);
        expect(photosOf([])).toEqual([]);
        expect(photosOf()).toBeUndefined();
    });

    test('точные координаты, разметка, видимость, цвет и отметки', () => {
        const saved = toSaved([
            track({
                name: 'Маршрут',
                segments: [
                    [A, R, B, C],
                    [A, C],
                ],
                routes: [ROUTE, null],
                points: [{ ...C, name: 'Вершина' }],
                color: 3,
                visible: false,
                measureTicksShown: true,
            }),
        ]);
        expect(saved.version).toBe(SAVED_VERSION);
        expect(saved.tracks[0].segments[0]).toBeInstanceOf(Float64Array);
        expect(fromSaved(saved)).toEqual([
            {
                name: 'Маршрут',
                segments: [
                    [A, R, B, C],
                    [A, C],
                ],
                routes: [ROUTE, null],
                points: [{ ...C, name: 'Вершина' }],
                color: 3,
                hidden: true,
                measureTicksShown: true,
            },
        ]);
    });

    test('the ruler is not in the record', () => {
        const saved = toSaved([track({ segments: [[A, C]], temporary: true }), track({ name: 'Walk' })]);
        expect(saved.tracks.map((item) => item.name)).toEqual(['Walk']);
    });

    test('свой цвет туда и обратно, номер палитры из старой записи — как раньше', () => {
        const saved = toSaved([track({ segments: [[A, C]], color: '#14b8a6' })]);
        expect(fromSaved(saved)?.[0].color).toBe('#14b8a6');
        // a record from before change track-color-picker: a palette index, the same version
        const old = { ...saved, tracks: [{ ...saved.tracks[0], color: 4 }] };
        expect(fromSaved(old)?.[0].color).toBe(4);
    });

    // spec route-editing, «Route numbers in the markup»
    test('Numbers after a reload', () => {
        const numbered: SegmentRoute = {
            waypoints: [0, 2, 3],
            legs: [
                { state: 'routed', activity: 'hiking', stats: { ascent: 356, descent: 431, time: 8504 } },
                { state: 'routed', activity: 'hiking', stats: { ascent: 244, descent: 0, time: 3600 } },
            ],
        };
        const saved = toSaved([track({ segments: [[A, R, B, C]], routes: [numbered] })]);
        expect(fromSaved(structuredClone(saved))?.[0].routes).toEqual([numbered]);
    });

    test('без разметки — без routes', () => {
        expect(fromSaved(toSaved([track({ segments: [[A, C]] })]))?.[0].routes).toBeUndefined();
    });

    test('Перезагрузка во время прокладки: ожидающий отрезок восстанавливается непроложенным', () => {
        const pending: SegmentRoute = { waypoints: [0, 1], legs: [{ state: 'pending', activity: 'gravel' }] };
        const [restored] = fromSaved(toSaved([track({ segments: [[A, C]], routes: [pending] })])) ?? [];
        expect(restored.routes).toEqual([{ waypoints: [0, 1], legs: [{ state: 'failed', activity: 'gravel' }] }]);
    });

    test('разметка, которая не сходится с точками, отбрасывается', () => {
        const [restored] =
            fromSaved(
                toSaved([track({ segments: [[A, C]], routes: [{ waypoints: [0, 5], legs: [ROUTE.legs[0]] }] })]),
            ) ?? [];
        expect(restored.routes).toBeUndefined();
    });

    test('отрезок короче двух точек и пустой трек отбрасываются', () => {
        const restored = fromSaved(
            toSaved([
                track({ name: 'drawing', segments: [[A, C], [A]], routes: [ROUTE, null] }),
                track({ name: 'empty', segments: [[]] }),
            ]),
        );
        expect(restored?.map((item) => item.name)).toEqual(['drawing']);
        expect(restored?.[0].segments).toEqual([[A, C]]);
    });
});

describe('чужие и испорченные записи', () => {
    test.each([
        ['нет записи', undefined],
        ['другая версия', { version: 2, tracks: [] }],
        ['не объект', 'nktk'],
        ['без треков', { version: SAVED_VERSION }],
    ])('%s — null', (_, value) => {
        expect(fromSaved(value)).toBeNull();
    });

    test('испорченный трек пропускается, остальные читаются', () => {
        const saved = toSaved([track({ name: 'ok', segments: [[A, C]] })]);
        const value = {
            ...saved,
            tracks: [{ name: 'bad', segments: [[1, 2]] }, saved.tracks[0], null],
        };
        expect(fromSaved(value)?.map((item) => item.name)).toEqual(['ok']);
    });

    test('связь с маршрутом аккаунта: есть, нет, испорчена', () => {
        const link = { id: 'r1', nktk: 'abc' };
        const saved = toSaved([track({ segments: [[A, C]], saved: link })]);
        expect(saved.version).toBe(1);
        expect(fromSaved(saved)?.[0].saved).toEqual(link);
        expect(toSaved([track({ segments: [[A, C]] })]).tracks[0]).not.toHaveProperty('saved');
        for (const broken of [null, 'r1', { id: 'r1' }, { id: 1, nktk: 'abc' }]) {
            const value = { ...saved, tracks: [{ ...saved.tracks[0], saved: broken }] };
            const [read] = fromSaved(value) ?? [];
            expect(read.name).toBe('T');
            expect(read.saved).toBeUndefined();
        }
    });

    test('испорченная разметка — трек без неё', () => {
        const saved = toSaved([track({ segments: [[A, C]] })]);
        for (const route of [
            'x',
            { waypoints: [0, 1], legs: [null] },
            { waypoints: [0, 1], legs: [{ state: 'routed' }] },
            { waypoints: [0, '1'], legs: [{ state: 'routed', activity: 'mtb' }] },
            { waypoints: [0, 1], legs: [{ state: 'flying', activity: 'mtb' }] },
        ]) {
            saved.tracks[0].routes = [route as unknown as SegmentRoute];
            expect(fromSaved(saved)?.[0].routes).toBeUndefined();
        }
    });
});
