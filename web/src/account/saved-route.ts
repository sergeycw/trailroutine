import { routePending } from '@/routing/line';
import { simplify, tracksLength, unwrapLine } from '@/tracks/geometry';
import type { LatLng, Track, TrackData } from '@/tracks/model';
import { parseNktk, saveNktk } from '@/tracks/nktk';
import { MAX_NAME_LENGTH, MAX_OUTLINE_LENGTH, type RouteBody } from './api';

// A track as a route of the account: the string, the body of a save and the picture for the list (design
// add-saved-routes-interface).

const strings = new WeakMap<TrackData, string>();

// The track as the service keeps it. No simplification: a saved route opens with the same line. The distance ticks and
// the visibility are settings of the view, so they do not count as a change. The cache is by the object: the store
// makes a new track object for each change, and the page of the route compares the strings at each render.
export function routeString(track: TrackData): string {
    let text = strings.get(track);
    if (text === undefined) {
        text = saveNktk({ ...track, hidden: false, measureTicksShown: undefined });
        strings.set(track, text);
    }
    return text;
}

export function hasUnsavedChanges(track: Track): boolean {
    return track.saved !== undefined && routeString(track) !== track.saved.nktk;
}

// The track of a saved string; null for a string that this app cannot read
export function readRouteString(nktk: string, name?: string): TrackData | null {
    const data = parseNktk(nktk);
    if (data.length !== 1 || data[0].error) {
        return null;
    }
    const { error: _error, ...track } = data[0];
    return name === undefined ? track : { ...track, name };
}

// PATCH of the service changes the name of a route and not the name inside its string. The link of the track gets the
// new name here: without this a rename would look like an unsaved change
export function withName(nktk: string, name: string): string {
    const track = readRouteString(nktk, name);
    return track ? routeString(track) : nktk;
}

// The service refuses an empty name, a lone surrogate and the zero character
export function routeName(name: string): string {
    const chars = Array.from(name.replaceAll('\0', '').trim());
    let result = '';
    for (const char of chars) {
        if (result.length + char.length > MAX_NAME_LENGTH) {
            break;
        }
        result += /^\p{Surrogate}$/u.test(char) ? '\ufffd' : char;
    }
    return result.trim() || 'Track';
}

export function isRouting(track: TrackData): boolean {
    return track.routes?.some(routePending) ?? false;
}

export function routeBody(track: Track, ascent: number | null): RouteBody {
    const length = tracksLength(track.segments);
    return {
        name: routeName(track.name),
        nktk: routeString(track),
        length: length > 0 ? Math.round(length) : null,
        ascent: ascent === null ? null : Math.max(0, Math.round(ascent)),
        outline: encodeOutline(track.segments),
    };
}

// The outline is up to 1,000 printable ASCII characters. Two characters are a point on a grid of 94 × 94 cells (`!` is
// 0, `~` is 93), a space separates the lines. The longer side of the track takes the whole grid.
const FIRST_CHAR = 33;
const GRID = 93;
const OUTLINE = /^(?:[!-~]{2})+(?: (?:[!-~]{2})+)*$/u;

export type OutlineLine = { x: number; y: number }[];

function lineText(line: readonly LatLng[]): string {
    let text = '';
    for (const { lng, lat } of line) {
        const point = String.fromCharCode(FIRST_CHAR + Math.round(lng), FIRST_CHAR + Math.round(lat));
        if (text.slice(-2) !== point) {
            text += point;
        }
    }
    return text;
}

export function encodeOutline(segments: readonly (readonly LatLng[])[]): string | null {
    const lines = segments.filter((line) => line.length > 1).map(unwrapLine);
    if (lines.length === 0) {
        return null;
    }
    const all = lines.flat();
    let [west, east, south, north] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const { lat, lng } of all) {
        west = Math.min(west, lng);
        east = Math.max(east, lng);
        south = Math.min(south, lat);
        north = Math.max(north, lat);
    }
    // a degree of longitude is shorter than a degree of latitude: without the cosine a northern track looks too wide
    const shrink = Math.cos((((south + north) / 2) * Math.PI) / 180);
    const span = Math.max((east - west) * shrink, north - south);
    if (!(span > 0)) {
        return null;
    }
    // LatLng here is only the shape that simplify() takes: lng is x, lat is y down
    const scaled = lines.map((line) =>
        line.map(({ lat, lng }) => ({
            lng: ((lng - west) * shrink * GRID) / span,
            lat: ((north - lat) * GRID) / span,
        })),
    );
    for (let tolerance = 0.5; tolerance < GRID; tolerance *= 1.5) {
        const text = scaled
            .map((line) => lineText(simplify(line, tolerance)))
            .filter((line) => line.length > 2)
            .join(' ');
        if (text.length <= MAX_OUTLINE_LENGTH) {
            return text || null;
        }
    }
    // hundreds of separate lines do not fit in any form: the list shows an icon
    return null;
}

export function decodeOutline(text: string | null): OutlineLine[] {
    if (!text || !OUTLINE.test(text)) {
        return [];
    }
    return text.split(' ').map((line) =>
        Array.from({ length: line.length / 2 }, (_, i) => ({
            x: line.charCodeAt(2 * i) - FIRST_CHAR,
            y: line.charCodeAt(2 * i + 1) - FIRST_CHAR,
        })),
    );
}
