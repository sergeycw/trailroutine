// The shelters from the Overpass API: Layercake has no shelter_type (layercake.mjs). One query for the world, about
// 57 000 objects and 4 minutes on 2026-12-19, one time a month: well inside the usage policy of overpass-api.de.

import {names, point} from './osm.mjs';

// The main instance answered 502 to the GitHub runner on 2026-12-19, while the same query from a Mac went through:
// a busy gateway. So each public instance gets two tries with a pause, and then the next instance
// (https://wiki.openstreetmap.org/wiki/Overpass_API#Public_Overpass_API_instances)
export const ENDPOINTS = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://overpass.private.coffee/api/interpreter',
];
const TRIES = 2;
const PAUSE_MS = 60_000;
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

async function ask(endpoint, kind, fetch) {
    const response = await fetch(endpoint, {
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
        throw new Error(`Overpass ${new URL(endpoint).host}: status ${response.status} for ${kind.id}`);
    }
    return parseOverpass(await response.json());
}

export async function loadOverpass(kind, {fetch = globalThis.fetch, endpoints = ENDPOINTS, pause = PAUSE_MS} = {}) {
    const errors = [];
    for (const endpoint of endpoints) {
        for (let attempt = 0; attempt < TRIES; attempt++) {
            if (errors.length > 0) {
                await new Promise((resolve) => setTimeout(resolve, pause));
            }
            try {
                return await ask(endpoint, kind, fetch);
            } catch (error) {
                errors.push(error instanceof Error ? error.message : String(error));
                console.log(errors.at(-1));
            }
        }
    }
    throw new Error(`Overpass: no instance answered: ${errors.join('; ')}`);
}
