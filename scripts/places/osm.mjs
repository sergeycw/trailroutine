// The places of the whole world from OpenStreetMap through the public SPARQL service QLever
// (https://qlever.dev/osm-planet): one query for a kind, no key, about a minute for all of them. The planet file is
// 80 GB, and the Overpass API was overloaded for an hour (change places-from-far).

const ENDPOINT = 'https://qlever.dev/api/osm-planet';
const TIMEOUT_MS = 300_000;

// The kinds are the ones of web/src/layers/poi-icons.ts; minzoom is the first
// tile zoom of a kind: from far only the places to sleep (owner 2026-12-16). min is about 80 % of
// the count on 2026-12-16: a smaller answer is an error of the service, and the old file stays.
export const KINDS = [
    {id: 'hut', tags: {tourism: ['alpine_hut', 'wilderness_hut']}, minzoom: 5, min: 25_000},
    {id: 'campsite', tags: {tourism: ['camp_site']}, minzoom: 5, min: 127_000},
    // amenity=shelter itself is mostly bus stops and picnic roofs: only the types where a hiker can wait or sleep
    {
        id: 'shelter',
        tags: {shelter_type: ['basic_hut', 'lean_to', 'weather_shelter', 'rock_shelter']},
        minzoom: 9,
        min: 45_000,
    },
    {id: 'water', tags: {amenity: ['drinking_water']}, minzoom: 9, min: 298_000},
    {id: 'viewpoint', tags: {tourism: ['viewpoint']}, minzoom: 9, min: 213_000},
];

export function query(key, value) {
    return `PREFIX osmkey: <https://www.openstreetmap.org/wiki/Key:>
PREFIX geo: <http://www.opengis.net/ont/geosparql#>
PREFIX geof: <http://www.opengis.net/def/function/geosparql/>
SELECT ?o (geof:centroid(?w) AS ?point) ?name ?en ?int WHERE {
  ?o osmkey:${key} "${value}" ; geo:hasGeometry/geo:asWKT ?w .
  OPTIONAL { ?o osmkey:name ?name }
  OPTIONAL { ?o osmkey:name:en ?en }
  OPTIONAL { ?o osmkey:int_name ?int }
}`;
}

// "text", "text"@en or an empty cell; a quote, a tab and a line feed in the text are escaped
function literal(cell = '') {
    const end = cell.lastIndexOf('"');
    if (!cell.startsWith('"') || end < 1) {
        return '';
    }
    return cell
        .slice(1, end)
        .replace(/\\(.)/gu, (_, char) => ({n: ' ', r: ' ', t: ' '})[char] ?? char)
        .trim();
}

const LATIN = /^[\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]+$/u;

// the same two fields as in the tiles of OpenFreeMap: the style shows name:latin, and name if there is none
export function names(name, en, int) {
    const latin = en || int || (LATIN.test(name) ? name : '');
    return {
        ...(name && {name}),
        ...(latin && {'name:latin': latin}),
    };
}

// An object with two values of a tag comes in two rows: the first one stays
export function parse(tsv) {
    const places = new Map();
    for (const row of tsv.split('\n').slice(1)) {
        const [id, wkt, name, en, int] = row.split('\t');
        const point = /POINT\((-?[\d.]+) (-?[\d.]+)\)/u.exec(wkt ?? '');
        if (!point || places.has(id)) {
            continue;
        }
        places.set(id, {
            type: 'Feature',
            geometry: {type: 'Point', coordinates: [Number(point[1]), Number(point[2])]},
            properties: names(literal(name), literal(en), literal(int)),
        });
    }
    return places;
}

async function ask(key, value) {
    const response = await fetch(ENDPOINT, {
        method: 'POST',
        headers: {
            Accept: 'text/tab-separated-values',
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent': 'places-tiles-build',
        },
        body: new URLSearchParams({query: query(key, value)}),
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
        throw new Error(`QLever: status ${response.status} for ${key}=${value}`);
    }
    return parse(await response.text());
}

export async function loadPlaces(kind, load = ask) {
    const places = new Map();
    for (const [key, values] of Object.entries(kind.tags)) {
        for (const value of values) {
            for (const [id, place] of await load(key, value)) {
                places.set(id, place);
            }
        }
    }
    if (places.size < kind.min) {
        throw new Error(`${kind.id}: ${places.size} places, expected at least ${kind.min}`);
    }
    return [...places.values()];
}
