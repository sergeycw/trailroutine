// The small file of places for the browser tests of the app (web/src/test/places.pmtiles):
//     node fixture.mjs
// Invented places near Kazbegi: two huts in one group, a campsite and water away from them.

import {writeFileSync} from 'node:fs';
import {archive} from './archive.mjs';
import {KINDS} from './osm.mjs';
import {buildTiles, MAX_ZOOM} from './tiles.mjs';

const PLACES = {
    hut: [
        [44.5, 42.69, 'Upper Hut'],
        [44.53, 42.69, 'Lower Hut'],
    ],
    campsite: [[44.56, 42.72, 'Meadow Camp']],
    water: [[44.54, 42.67, 'Cold Spring']],
};

const kinds = KINDS.filter(({id}) => PLACES[id]).map((kind) => ({
    ...kind,
    places: PLACES[kind.id].map(([lng, lat, name]) => ({
        type: 'Feature',
        geometry: {type: 'Point', coordinates: [lng, lat]},
        properties: {name, 'name:latin': name},
    })),
}));
const minzoom = Math.min(...kinds.map((kind) => kind.minzoom));
const file = archive(buildTiles(kinds), {minzoom, maxzoom: MAX_ZOOM, metadata: {name: 'Test places'}});
writeFileSync(new URL('../../web/src/test/places.pmtiles', import.meta.url), file);
