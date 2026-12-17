// The small file of trails for the browser tests of the app (web/src/test/trails.pmtiles):
//     node fixture.mjs
// Invented trails near Kazbegi: a long one from zoom 8 and a short one from zoom 12.

import {copyFileSync, mkdirSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {makeTiles} from './tiles.mjs';

const WORK = fileURLToPath(new URL('work', import.meta.url));
const TRAILS = [
    [8, [[44.2, 42.71], [44.5, 42.715], [44.8, 42.71]]],
    [12, [[44.51, 42.7], [44.525, 42.704]]],
];

mkdirSync(WORK, {recursive: true});
const lines = TRAILS.map(([z, coordinates]) =>
    JSON.stringify({type: 'Feature', properties: {z}, geometry: {type: 'LineString', coordinates}}),
);
writeFileSync(`${WORK}/fixture.geojsonl`, lines.join('\n'));
makeTiles({directory: WORK, input: 'fixture.geojsonl', output: 'fixture.pmtiles'});
copyFileSync(`${WORK}/fixture.pmtiles`, new URL('../../web/src/test/trails.pmtiles', import.meta.url));
