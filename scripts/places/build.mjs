// Builds the file of places for the far zooms of the basemap OpenFreeMap Outdoor and puts it into the bucket of the
// tiles (change places-from-far). The workflow «places tiles» runs it once a month.
//
//     node build.mjs                    only the file places.pmtiles in this directory
//     R2_MODE=local node build.mjs      also into the local R2 of workers/tiles (npm run dev:clone)
//     R2_MODE=remote node build.mjs     also into Cloudflare through the R2 S3 API, with the keys in the environment

import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {archive} from './archive.mjs';
import {loadLayercake} from './layercake.mjs';
import {checkCount, KINDS} from './osm.mjs';
import {loadOverpass} from './overpass.mjs';
import {buildTiles, LAYER, MAX_ZOOM} from './tiles.mjs';

const BUCKET = process.env.R2_BUCKET ?? 'nakarte-tiles';
const KEY = 'places.pmtiles';
const FILE = fileURLToPath(new URL(KEY, import.meta.url));

function upload() {
    if (process.env.R2_MODE === 'local') {
        const tilesWorker = fileURLToPath(new URL('../../workers/tiles', import.meta.url));
        const args = ['wrangler@4', 'r2', 'object', 'put', `${BUCKET}/${KEY}`, '--file', FILE, '--local'];
        execFileSync('npx', args, {cwd: tilesWorker, stdio: 'inherit'});
        return;
    }
    // the keys from GitHub secrets often come with a line feed (scripts/brouter-tiles-sync.mjs)
    const secret = (name) => (process.env[name] ?? '').replace(/\s/gu, '');
    const env = {
        ...process.env,
        AWS_ACCESS_KEY_ID: secret('R2_ACCESS_KEY_ID'),
        AWS_SECRET_ACCESS_KEY: secret('R2_SECRET_ACCESS_KEY'),
        AWS_DEFAULT_REGION: 'auto',
    };
    const args = ['s3', 'cp', FILE, `s3://${BUCKET}/${KEY}`, '--endpoint-url', process.env.R2_ENDPOINT, '--no-progress'];
    execFileSync('aws', args, {env, stdio: 'inherit'});
}

const layercake = await loadLayercake(KINDS.filter((kind) => kind.from === 'layercake'));
const kinds = [];
for (const kind of KINDS) {
    const places = checkCount(kind, kind.from === 'overpass' ? await loadOverpass(kind) : layercake.get(kind.id));
    console.log(`${kind.id}: ${places.length} places`);
    kinds.push({...kind, places});
}
const tiles = buildTiles(kinds);
const minzoom = Math.min(...KINDS.map((kind) => kind.minzoom));
const metadata = {
    name: 'Places for hikers',
    attribution: '© OpenStreetMap contributors',
    vector_layers: [
        {
            id: LAYER,
            minzoom,
            maxzoom: MAX_ZOOM,
            fields: {kind: 'String', n: 'Number', z: 'Number', name: 'String', 'name:latin': 'String'},
        },
    ],
};
const file = archive(tiles, {minzoom, maxzoom: MAX_ZOOM, metadata});
writeFileSync(FILE, file);
console.log(`${tiles.size} tiles, ${(file.length / 1e6).toFixed(1)} MB`);
if (['local', 'remote'].includes(process.env.R2_MODE)) {
    upload();
}
