// Track model of the new app (design add-web-tracks, «Модель трека»). The data shapes repeat geodata of the old
// client (src/lib/leaflet.control.track-list/lib/parsers/): file parsers, links and import by link give
// GeoData, and the track list keeps Track.

import type { SegmentRoute } from '@/routing/line';
import type { RoutePhoto } from './photos';

export interface LatLng {
    lat: number;
    lng: number;
}

export interface Waypoint extends LatLng {
    name: string;
}

export interface TrackData {
    name: string;
    segments: LatLng[][];
    points: Waypoint[];
    // index in TRACK_COLORS or a custom '#rrggbb'; without it, the next palette color in a cycle
    color?: TrackColor;
    hidden?: boolean;
    // distance ticks on the line: ticks.ts draws them, the item "Show distance marks" of the track menu (TrackList.tsx)
    // switches them, the ruler (Measure distance in TopBar.tsx) has them on; links and autosave keep the flag
    measureTicksShown?: boolean;
    // the line of the ruler (design modes-and-ruler): it is in the store as a track, because the editor and the map
    // draw tracks, and it lives only while the user measures. The list, links, autosave and feedback do not have it:
    // they take the tracks through keptTracks
    temporary?: boolean;
    // route markup by segment (routing/line.ts): routes[i] is for segments[i], null is a plain polyline. The nktk
    // link (the route field of a segment) and autosave keep it, and GPX/KML files do not (design add-web-autosave).
    routes?: readonly (SegmentRoute | null)[];
    // the route of the account that this track is (design add-saved-routes-interface). Only the autosave keeps it: a
    // copy, a link and a file are other tracks
    saved?: SavedLink;
    // the text of the author for the reader of a link, plain text (design shared-route-page). A link, the autosave and
    // a saved route keep it; GPX/KML files do not
    description?: string;
    // photos that the author chose (design route-page), in the order of the line: only after the author removed one of
    // the found photos. An empty list means that the author removed them all, no field means that the page shows what
    // it finds. A track of a link also has the found photos that its author saw (design share-shown-photos). They belong to the line: a change of segments drops them, as routes (updateTrack of the store)
    photos?: readonly RoutePhoto[];
    // the address of the page for this state of the route; updateTrack drops it when the string of the link changes
    link?: RouteLink;
    // the user saved this route from its link: such a route keeps the way to the page with the text and the photos of
    // the author. Only the autosave keeps it, as `saved`
    fromLink?: true;
}

// The dialog «Share route» does not take more, and a longer text of a foreign link is cut
export const DESCRIPTION_LIMIT = 2000;

export interface RouteLink {
    // the key of the string in the track storage: /r/<key>
    key: string;
    // the route came by a link, and nobody saved it (isReceived)
    received?: boolean;
    // the storage has the string
    stored?: boolean;
    // the track parameters of the address by which a received route came, while the storage does not have its string:
    // the page keeps them in the address, so a reload shows the page again and nothing is uploaded
    source?: string;
}

// nktk is the string of the last save (routeString in account/saved-route.ts): the track has unsaved changes when its
// string is different
export interface SavedLink {
    id: string;
    nktk: string;
}

// Error codes of the old client; any other string is a ready text with the {name} substitution
export type GeoError = 'CORRUPT' | 'UNSUPPORTED' | 'NETWORK' | 'INVALID_URL' | (string & {});

export interface GeoData extends TrackData {
    error?: GeoError;
    // a meaningful name from the content of a GPX or KML file; `name` is the file name until import-name.ts changes it
    nameInFile?: string;
    // the real file name, if `name` is not it any more
    fileName?: string;
}

export interface Track extends TrackData {
    id: string;
    color: TrackColor;
    visible: boolean;
}

// The color in nktk links is an index in this list (TRACKLIST_TRACK_COLORS of the old client: blue, orange, cyan,
// red, pink, yellow). The hue order is the old one, the values are more saturated (design map-chrome): the pale
// colors of the old client on an opaque line with a white outline were lost on a light map. Do not change the
// indexes: links keep them.
export const TRACK_COLORS = ['#2563eb', '#f97316', '#0891b2', '#ef4444', '#d946ef', '#eab308'] as const;

// Track color: a palette index in TRACK_COLORS or a custom color as a lowercase string '#rrggbb' (design
// track-color-picker, «Цвет — номер палитры или #rrggbb»). A palette color is always an index: then a link with it is
// byte for byte the same as in the old client, and the track follows the palette if its hues change. normalizeColor
// from color.ts brings a color to this form.
export type TrackColor = number | string;

// Paint for the map and the panels; an invalid value gives the first palette color
export function trackColor(color: TrackColor | undefined): string {
    if (typeof color === 'string') {
        return color;
    }
    return TRACK_COLORS[color ?? 0] ?? TRACK_COLORS[0];
}

export function geoData(name: string, fields: Partial<GeoData> = {}): GeoData {
    return { name, segments: [], points: [], ...fields };
}

// the tracks of the user, without the line of the ruler and without a route that somebody only looks at
export function keptTracks(tracks: readonly Track[]): Track[] {
    return tracks.filter((track) => !track.temporary && !isReceived(track));
}

// A route on the page of its link before «Add to tracks» (design card-for-own-routes): it is in the store, because
// the map draws tracks, and the page that closes removes it (route-page/controller.ts)
export function isReceived(track: Pick<GeoData, 'link' | 'saved'>): boolean {
    return track.link?.received === true && !track.saved;
}

export function isEmpty(data: TrackData): boolean {
    return data.segments.length === 0 && data.points.length === 0;
}
