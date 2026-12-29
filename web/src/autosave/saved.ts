import { isRouteShape, routeFits, type SegmentRoute, settledRoute } from '@/routing/line';
import {
    type GeoData,
    keptTracks,
    type LatLng,
    type RouteLink,
    type SavedLink,
    type Track,
    type TrackColor,
    type Waypoint,
} from '@/tracks/model';
import { checkedPhotos, type RoutePhoto } from '@/tracks/photos';
import { isLinkKey } from '@/tracks/short-link';

// The record of the working set in IndexedDB (design add-web-autosave, «Автосохранение: структура в IndexedDB»):
// exact coordinates without rounding and simplification, so the waypoint indexes of the markup stay correct as they
// are. A segment is a Float64Array (lat, lng in sequence): structured clone copies the buffer and does not walk the
// {lat, lng} objects.

// A new record shape is a new version; the read skips a record of a different version, and the next write replaces it
export const SAVED_VERSION = 1;

export interface SavedTrack {
    name: string;
    // a palette index or a custom '#rrggbb' (design track-color-picker): records with an index read as before
    color: TrackColor;
    visible: boolean;
    measureTicksShown: boolean;
    segments: Float64Array[];
    points: Waypoint[];
    routes: (SegmentRoute | null)[];
    // the route of the account; optional, so the version stays the same and older records read as before
    saved?: SavedLink;
    // the text of the author; optional for the same reason
    description?: string;
    // photos of the route, an empty list too; optional for the same reason
    photos?: RoutePhoto[];
    // the address of the page; optional for the same reason
    link?: RouteLink;
    // the route was saved from a link; optional for the same reason
    fromLink?: true;
}

export interface SavedSet {
    version: number;
    tracks: SavedTrack[];
}

function packLine(line: readonly LatLng[]): Float64Array {
    const packed = new Float64Array(line.length * 2);
    for (let i = 0; i < line.length; i++) {
        packed[2 * i] = line[i].lat;
        packed[2 * i + 1] = line[i].lng;
    }
    return packed;
}

function unpackLine(packed: Float64Array): LatLng[] {
    const line: LatLng[] = [];
    for (let i = 0; i + 1 < packed.length; i += 2) {
        line.push({ lat: packed[i], lng: packed[i + 1] });
    }
    return line;
}

// The code writes a pending segment as not routed: after a reload, no answer comes for the previous request
function savedRoute(line: readonly LatLng[], route: SegmentRoute | null | undefined): SegmentRoute | null {
    if (!isRouteShape(route)) {
        return null;
    }
    const settled = settledRoute(route);
    return settled && routeFits(line, settled) ? settled : null;
}

export function toSaved(tracks: readonly Track[]): SavedSet {
    return {
        version: SAVED_VERSION,
        tracks: keptTracks(tracks).map((track) => ({
            name: track.name,
            color: track.color,
            visible: track.visible,
            measureTicksShown: track.measureTicksShown ?? false,
            segments: track.segments.map(packLine),
            points: track.points.map(({ lat, lng, name }) => ({ lat, lng, name })),
            routes: track.segments.map((line, i) => savedRoute(line, track.routes?.[i])),
            ...(track.saved ? { saved: { id: track.saved.id, nktk: track.saved.nktk } } : {}),
            ...(track.description ? { description: track.description } : {}),
            ...(track.photos ? { photos: track.photos.map((photo) => ({ ...photo })) } : {}),
            ...(track.link ? { link: { ...track.link } } : {}),
            ...(track.fromLink ? { fromLink: true } : {}),
        })),
    };
}

function isSavedLink(value: unknown): value is SavedLink {
    const link = value as Partial<SavedLink> | null | undefined;
    return typeof link?.id === 'string' && typeof link.nktk === 'string';
}

function isRouteLink(value: unknown): value is RouteLink {
    const key = (value as Partial<RouteLink> | null | undefined)?.key;
    return typeof key === 'string' && isLinkKey(key);
}

function isSavedTrack(value: unknown): value is SavedTrack {
    const track = value as SavedTrack | null;
    return (
        typeof track === 'object' &&
        track !== null &&
        typeof track.name === 'string' &&
        Array.isArray(track.segments) &&
        track.segments.every((segment) => segment instanceof Float64Array) &&
        Array.isArray(track.points) &&
        Array.isArray(track.routes)
    );
}

// Record → tracks for addTracks. null means there is no record, or it has a different version, or it is corrupted.
// The code discards a segment shorter than two points (saved in the middle of a drawing), and also a track without
// segments and points: this is how the edit ends (spec route-editing, «Начало и конец редактирования»). The code
// discards markup that does not agree with the points.
export function fromSaved(value: unknown): GeoData[] | null {
    const set = value as SavedSet | null;
    if (typeof set !== 'object' || set === null || set.version !== SAVED_VERSION || !Array.isArray(set.tracks)) {
        return null;
    }
    const tracks: GeoData[] = [];
    for (const saved of set.tracks) {
        if (!isSavedTrack(saved)) {
            continue;
        }
        const segments: LatLng[][] = [];
        const routes: (SegmentRoute | null)[] = [];
        saved.segments.forEach((packed, i) => {
            const line = unpackLine(packed);
            if (line.length >= 2) {
                segments.push(line);
                routes.push(savedRoute(line, saved.routes[i]));
            }
        });
        const points = saved.points.filter(
            (point) =>
                typeof point?.lat === 'number' && typeof point.lng === 'number' && typeof point.name === 'string',
        );
        if (segments.length === 0 && points.length === 0) {
            continue;
        }
        tracks.push({
            name: saved.name,
            segments,
            points,
            color: saved.color,
            hidden: !saved.visible,
            measureTicksShown: Boolean(saved.measureTicksShown),
            ...(routes.some(Boolean) ? { routes } : {}),
            ...(isSavedLink(saved.saved) ? { saved: { id: saved.saved.id, nktk: saved.saved.nktk } } : {}),
            ...(typeof saved.description === 'string' && saved.description ? { description: saved.description } : {}),
            ...(Array.isArray(saved.photos) ? { photos: checkedPhotos(saved.photos) } : {}),
            // a saved track is mine: records from the time when a received route was in the list have the mark
            ...(isRouteLink(saved.link) ? { link: { ...saved.link, received: undefined } } : {}),
            ...(saved.fromLink === true ? { fromLink: true } : {}),
        });
    }
    return tracks;
}
