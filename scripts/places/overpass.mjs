// The shelters from the Overpass API: Layercake has no shelter_type (layercake.mjs). One query for the world, about
// 57 000 objects and 4 minutes on 2026-12-19, one time a month: well inside the usage policy of overpass-api.de.

import {names, point} from './osm.mjs';

const ENDPOINT = 'https://overpass-api.de/api/interpreter';
const TIMEOUT_MS = 900_000;

export function overpassQuery(kind) {
    const filters = Object.entries(kind.tags).map(([key, values]) => `["${key}"~"^(${values.join('|')})$"]`);
    return `[out:json][timeout:800];nwr${filters.join('')};out center tags qt;`;
}

// a node has its point, a way and a relation have the centre of their bounding box
export function parseOverpass(answer) {
    return answer.elements.flatMap(({lat, lon, center, tags = {}}) => {
        const at = center ?? {lat, lon};
        if (at.lat === undefined || at.lon === undefined) {
            return [];
        }
        return [point(at.lon, at.lat, names(tags.name ?? '', tags['name:en'] ?? '', tags.int_name ?? ''))];
    });
}

export async function loadOverpass(kind) {
    const response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            // the usage policy asks for a User-Agent that names the application
            'User-Agent': 'trailroutine places build (https://github.com/sergeycw/trailroutine)',
        },
        body: new URLSearchParams({data: overpassQuery(kind)}),
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
        throw new Error(`Overpass: status ${response.status} for ${kind.id}`);
    }
    return parseOverpass(await response.json());
}
