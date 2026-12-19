// The kinds of places from OpenStreetMap and their sources (change places-from-layercake). QLever answered 403 to the
// GitHub runner, so the monthly build did not run. Now the build reads the open Layercake extract (layercake.mjs) for
// the kinds with a tag that it has as a column, and the Overpass API (overpass.mjs) for the shelters: Layercake has
// no shelter_type, and without it the shelters are mostly bus stops.

// The kinds are the ones of web/src/layers/poi-icons.ts; minzoom is the first
// tile zoom of a kind: from far only the places to sleep (owner 2026-12-16). min is about 80 % of
// the count on 2026-12-16: a smaller answer is an error of the service, and the old file stays.
export const KINDS = [
    {id: 'hut', from: 'layercake', tags: {tourism: ['alpine_hut', 'wilderness_hut']}, minzoom: 5, min: 25_000},
    {id: 'campsite', from: 'layercake', tags: {tourism: ['camp_site']}, minzoom: 5, min: 127_000},
    // amenity=shelter itself is mostly bus stops and picnic roofs: only the types where a hiker can wait or sleep
    {
        id: 'shelter',
        from: 'overpass',
        tags: {shelter_type: ['basic_hut', 'lean_to', 'weather_shelter', 'rock_shelter']},
        minzoom: 9,
        min: 45_000,
    },
    {id: 'water', from: 'layercake', tags: {amenity: ['drinking_water']}, minzoom: 9, min: 298_000},
    {id: 'viewpoint', from: 'layercake', tags: {tourism: ['viewpoint']}, minzoom: 9, min: 213_000},
];

const LATIN = /^[\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]+$/u;

// the same two fields as in the tiles of OpenFreeMap: the style shows name:latin, and name if there is none
export function names(name, en, int) {
    const latin = en || int || (LATIN.test(name) ? name : '');
    return {
        ...(name && {name}),
        ...(latin && {'name:latin': latin}),
    };
}

// A smaller answer than min is an error of the source: the build stops, and the old file stays in the bucket
export function checkCount(kind, places) {
    if (places.length < kind.min) {
        throw new Error(`${kind.id}: ${places.length} places, expected at least ${kind.min}`);
    }
    return places;
}

export function point(lng, lat, properties) {
    return {type: 'Feature', geometry: {type: 'Point', coordinates: [lng, lat]}, properties};
}
