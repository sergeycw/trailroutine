import type { GeoData } from './model';

// Name of a track from a file that the user opens (spec track-files, «Name of an imported track»): first the name inside
// the file, then the cleaned file name. The order of the sources and the list of defaults: design readable-import-names.

const EXTENSION = /\.(?:gpx|kml|kmz|geojson|json|plt|rte|wpt|zip)$/iu;

// Also without the date: a time and a day of the week are left when only the date goes away
const DATE = String.raw`(?:\d{4}[-./_:]\d{2}[-./_:]\d{2}|\d{8})`;
const TIME = String.raw`(?:\d{1,2}[-.:_]\d{2}(?:[-.:_]\d{2}(?:\.\d+)?)?|\d{6})`;
// The word after the time: Garmin devices write Auto, Day and Week, OsmAnd writes the day of the week
const TIME_WORD = '(?:am|pm|auto|day|week|mon|tue|wed|thu|fri|sat|sun)';
const TIMESTAMP = new RegExp(`^${DATE}?[\\sT_-]*${TIME}?Z?[\\s_-]*${TIME_WORD}?$`, 'iu');

// The whole name is a word of a program, with a number or without it. «Morning hike» or «Day 1» is not in the list: a
// person can recognize a route by it.
const DEFAULT_NAME = new RegExp(
    '^(?:(?:new|untitled|unnamed|default|новый|безымянный)[\\s_-]*)?' +
        '(?:track|trk|tracklog|track log|route|rte|path|line|polyline|linestring|file|document|doc|kmlfile|map|gps device|' +
        'трек|маршрут|путь|линия|файл)?' +
        '[\\s_#-]*\\d*$',
    'iu',
);
const NO_NAME = /^(?:(?:no|without) name|noname|без (?:имени|названия))$/iu;
const DEVICE_LOG = /^(?:active log|current track)(?![\p{L}])/iu;

// macOS keeps file names in archives in the decomposed form. A line break in a name breaks the row of the list and the
// name of a saved file.
function normalize(text: string): string {
    return text
        .normalize('NFC')
        .replace(/[\s\p{Cc}]+/gu, ' ')
        .trim();
}

function isDefault(name: string): boolean {
    return TIMESTAMP.test(name) || DEFAULT_NAME.test(name) || NO_NAME.test(name) || DEVICE_LOG.test(name);
}

// the name from the file as the user can see it, or null if it says nothing
function meaningful(raw: string | null | undefined): string | null {
    const name = normalize(raw ?? '').replace(EXTENSION, '');
    return /[\p{L}\p{Extended_Pictographic}]/u.test(name) && !isDefault(name) ? name : null;
}

// One file is one track. Its lines are the best source if all of them have the same name (usually there is one line);
// different names are parts of the track, and then the name of the whole file is correct.
export function nameInFile(lines: readonly (string | null)[], whole: string | null): string | undefined {
    const names = new Set(lines.map(meaningful));
    const [name] = names;
    return (names.size === 1 && name) || meaningful(whole) || undefined;
}

export function cleanFileName(fileName: string): string {
    // an entry of an archive has its folders in the name
    const file = normalize(fileName.replace(/^.*[/\\](?=.)/su, ''));
    const base = file.replace(EXTENSION, '').trim();
    if (!base) {
        return file;
    }
    const spaced = (text: string) => (text.includes(' ') ? text : text.replace(/_+/gu, ' ').trim());
    // «(1)» is the number that a browser adds to a second download
    const named = base.replace(/[\s_]+-[\s_]+komoot(?=(?:[\s_]*\(\d+\))?$)/iu, '');
    const short = spaced(named.replace(/^(?:\d{4}-\d{2}-\d{2}[\s_-]+)?(?:\d{6,}_+)?/u, '').trim());
    if (/\p{L}/u.test(short) && !isDefault(short)) {
        return short;
    }
    return spaced(named) || base;
}

// fileName keeps the real name of the file for the messages about errors
export function withReadableName(data: GeoData): GeoData {
    return { ...data, name: data.nameInFile ?? cleanFileName(data.name), fileName: data.name };
}
