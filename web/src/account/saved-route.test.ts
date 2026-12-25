import { describe, expect, test } from 'vitest';
import type { Track } from '@/tracks/model';
import { MAX_NAME_LENGTH } from './api';
import {
    decodeOutline,
    encodeOutline,
    hasUnsavedChanges,
    readRouteString,
    routeBody,
    routeName,
    routeString,
    withName,
} from './saved-route';

const A = { lat: 42.65, lng: 44.62 };
const B = { lat: 42.66, lng: 44.64 };
const C = { lat: 42.67, lng: 44.63 };

const track = (fields: Partial<Track> = {}): Track => ({
    id: 't',
    name: 'Gergeti',
    segments: [[A, B, C]],
    points: [{ ...C, name: 'Church' }],
    color: 2,
    visible: true,
    ...fields,
});

describe('the string of a route', () => {
    test('a saved route opens with the same string: no unsaved changes after a save and an open', () => {
        const nktk = routeString(track({ routes: [{ waypoints: [0, 2], legs: [{ state: 'straight' }] }] }));
        const opened = readRouteString(nktk);
        expect(opened?.name).toBe('Gergeti');
        expect(opened && routeString(opened)).toBe(nktk);
    });

    test('the visibility and the distance ticks are not a change', () => {
        const nktk = routeString(track());
        const shown = track({ visible: false, measureTicksShown: true, saved: { id: 'r', nktk } });
        expect(hasUnsavedChanges(shown)).toBe(false);
    });

    test('the line, the name and the color are a change', () => {
        const saved = { id: 'r', nktk: routeString(track()) };
        expect(hasUnsavedChanges(track({ saved, segments: [[A, C]] }))).toBe(true);
        expect(hasUnsavedChanges(track({ saved, name: 'Another' }))).toBe(true);
        expect(hasUnsavedChanges(track({ saved, color: 3 }))).toBe(true);
        expect(hasUnsavedChanges(track({ segments: [[A, C]] }))).toBe(false);
    });

    test('a rename in the account changes the name in the string', () => {
        expect(withName(routeString(track()), 'Sameba')).toBe(routeString(track({ name: 'Sameba' })));
    });

    test('a string that the app cannot read gives null', () => {
        expect(readRouteString('not a track')).toBeNull();
    });

    test('a long name fits the limit of the service, an empty one gets a name', () => {
        expect(routeName('я'.repeat(400))).toHaveLength(MAX_NAME_LENGTH);
        expect(routeName('  ')).not.toBe('');
    });
});

test('the body of a save: whole metres, the name and the picture', () => {
    const body = routeBody(track(), 812.4);
    expect(body).toMatchObject({ name: 'Gergeti', nktk: routeString(track()), ascent: 812 });
    expect(Number.isInteger(body.length)).toBe(true);
    expect(body.length).toBeGreaterThan(3000);
    expect(decodeOutline(body.outline)).toHaveLength(1);
});

describe('the picture of a route', () => {
    test('keeps the ends and the directions of the line', () => {
        const [line] = decodeOutline(encodeOutline([[A, B, C]]));
        expect(line).toHaveLength(3);
        expect(line[0].y).toBe(93);
        expect(line[2].y).toBe(0);
        expect(line[1].x).toBeGreaterThan(line[2].x);
    });

    test('a long winding track fits the limit of the service', () => {
        const long = Array.from({ length: 20_000 }, (_, i) => ({
            lat: 42 + Math.sin(i / 7) / 10 + i / 20_000,
            lng: 44 + Math.cos(i / 5) / 10 + i / 30_000,
        }));
        const text = encodeOutline([long]);
        expect(text?.length).toBeLessThanOrEqual(1000);
        expect(text).toMatch(/^[ -~]+$/);
    });

    test('a line over the antimeridian is not a line around the world', () => {
        const [line] = decodeOutline(
            encodeOutline([
                [
                    { lat: 0, lng: 179 },
                    { lat: 1, lng: -179 },
                ],
            ]),
        );
        expect(line[0].x).toBe(0);
        expect(line[1].x).toBe(93);
    });

    test('no line gives no picture, and a broken picture is empty', () => {
        expect(encodeOutline([])).toBeNull();
        expect(encodeOutline([[A, A]])).toBeNull();
        expect(decodeOutline(null)).toEqual([]);
        expect(decodeOutline('<b')).toHaveLength(1);
        expect(decodeOutline('abc')).toEqual([]);
    });
});
