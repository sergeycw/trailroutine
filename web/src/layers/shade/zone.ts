import { wrapLng } from '@/tracks/geometry';

// The local time of a place (design add-mountain-shade-layer). The user plans a hike in the time of the mountains, not
// in the time of the computer, so the control shows the clock of the map center.

export interface ShadeTime {
    // IANA name of the time zone
    zone: string;
    // YYYY-MM-DD and the minutes from midnight on the clock of the place
    date: string;
    minutes: number;
}

// The time zone of a place, by the borders of the zones with an error of about 1 km. The file of the borders loads at the
// first use of the layer. On the open sea, and when the file does not load, the zone is by the longitude: the shade stays
// right for the sun, only the clock can differ from the local one.
export async function zoneAt(lat: number, lng: number): Promise<string> {
    const longitude = wrapLng(lng);
    try {
        borders ??= loadBorders();
        const { names, tree } = await borders;
        const code = codeAt(tree, lat, longitude);
        if (code > SEA) {
            return names[code - SEA - 1];
        }
    } catch {
        borders = undefined;
    }
    const hours = Math.round(longitude / 15);
    // the sign in the names Etc/GMT is opposite to the usual one: Etc/GMT-4 is UTC+4
    return hours === 0 ? 'Etc/GMT' : `Etc/GMT${hours > 0 ? '-' : '+'}${Math.abs(hours)}`;
}

interface Borders {
    names: string[];
    tree: Uint16Array;
}

let borders: Promise<Borders> | undefined;

async function loadBorders(): Promise<Borders> {
    const { TREE, ZONES } = await import('./zones');
    const packed = Uint8Array.from(atob(TREE), (char) => char.charCodeAt(0));
    const unpacked = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
    return { names: ZONES.split(' '), tree: new Uint16Array(await new Response(unpacked).arrayBuffer()) };
}

// The format is in scripts/time-zones.mjs: two squares side by side, each is a quadtree in pre-order
const SPLIT = 0;
const SEA = 1;

function codeAt(tree: Uint16Array, lat: number, lng: number): number {
    let node = 0;
    const skip = () => {
        for (let pending = 1; pending > 0; pending--) {
            if (tree[node++] === SPLIT) {
                pending += 4;
            }
        }
    };
    let west = -180;
    let north = 90;
    let size = 180;
    if (lng >= 0) {
        skip();
        west = 0;
    }
    while (tree[node] === SPLIT) {
        node++;
        size /= 2;
        const east = lng >= west + size;
        const south = lat <= north - size;
        west += east ? size : 0;
        north -= south ? size : 0;
        for (let child = (south ? 2 : 0) + (east ? 1 : 0); child > 0; child--) {
            skip();
        }
    }
    return tree[node];
}

const formats = new Map<string, Intl.DateTimeFormat>();

// the clock of the zone as if it is UTC
function clock(zone: string, ms: number): number {
    let format = formats.get(zone);
    if (!format) {
        format = new Intl.DateTimeFormat('en-US', {
            timeZone: zone,
            hourCycle: 'h23',
            year: 'numeric',
            month: 'numeric',
            day: 'numeric',
            hour: 'numeric',
            minute: 'numeric',
        });
        formats.set(zone, format);
    }
    const part = Object.fromEntries(format.formatToParts(ms).map(({ type, value }) => [type, Number(value)]));
    return Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute);
}

export function localTime(zone: string, ms: number): ShadeTime {
    const iso = new Date(clock(zone, ms)).toISOString();
    return { zone, date: iso.slice(0, 10), minutes: Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16)) };
}

// The moment of the local time. The offset of the zone is known only for a moment, so take it at a near moment first:
// the second step corrects the days when the clock changes.
export function momentOf({ zone, date, minutes }: ShadeTime): number {
    const wall = Date.parse(`${date}T00:00:00Z`) + minutes * 60_000;
    const near = wall - (clock(zone, wall) - wall);
    return wall - (clock(zone, near) - near);
}

export function formatMinutes(minutes: number): string {
    const two = (value: number) => String(value).padStart(2, '0');
    return `${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`;
}
