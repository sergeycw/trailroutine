// Builds the file of the main trails for the far zooms of the basemap OpenFreeMap Outdoor and puts it into the bucket of
// the tiles (change main-trails-from-far). The workflow «trails tiles» runs it once a month: the whole world reads about
// 25 GB from the network. Needs tippecanoe (a package of Ubuntu); TIPPECANOE is the command to run it, for example
// in a container.
//
//     BBOX=41,41.5,46.8,43.6 node build.mjs     one region, only the file work/trails.pmtiles
//     R2_MODE=local node build.mjs              also into the local R2 of workers/tiles (npm run dev:clone)
//     R2_MODE=remote node build.mjs             also into Cloudflare through the R2 S3 API, with the keys in the environment

import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {loadRouteWays} from './routes.mjs';
import {measureTrails, openWays, writeTrails} from './ways.mjs';

const BUCKET = process.env.R2_BUCKET ?? 'nakarte-tiles';
const KEY = 'trails.pmtiles';
const WORK = fileURLToPath(new URL('work', import.meta.url));
// the zooms of MapLibre where the basemap has no trails or only a part of them (web/src/layers/far-trails.ts)
const ZOOMS = {minzoom: 8, maxzoom: 13};
// About 80 % of the world on 2026-12-17: with fewer ways, a source is broken, and the old file stays
const MIN_WAYS = 38_000_000;
const MIN_ROUTE_WAYS = Number(process.env.MIN_ROUTE_WAYS ?? 1_000_000);

function upload(file) {
    if (process.env.R2_MODE === 'local') {
        const tilesWorker = fileURLToPath(new URL('../../workers/tiles', import.meta.url));
        const args = ['wrangler@4', 'r2', 'object', 'put', `${BUCKET}/${KEY}`, '--file', file, '--local'];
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
    const args = ['s3', 'cp', file, `s3://${BUCKET}/${KEY}`, '--endpoint-url', process.env.R2_ENDPOINT, '--no-progress'];
    execFileSync('aws', args, {env, stdio: 'inherit'});
}

// The list is the slow part of a local run, so it stays in work/ for the next one
async function routeWays() {
    const cache = `${WORK}/route-ways.txt`;
    if (existsSync(cache)) {
        return readFileSync(cache, 'utf8').trim().split('\n').map(Number);
    }
    const ways = [...(await loadRouteWays())];
    if (ways.length < MIN_ROUTE_WAYS) {
        throw new Error(`only ${ways.length} ways in hiking routes`);
    }
    writeFileSync(cache, ways.join('\n'));
    return ways;
}

const started = Date.now();
const log = (text) => console.log(`${Math.round((Date.now() - started) / 1000)} s: ${text}`);

mkdirSync(WORK, {recursive: true});
for (const file of ['ways.duckdb', 'ways.duckdb.wal']) {
    rmSync(`${WORK}/${file}`, {force: true});
}
const bbox = process.env.BBOX?.split(',').map(Number);
const routes = await routeWays();
log(`${routes.length} ways in hiking routes`);
const db = await openWays({directory: WORK, routeWays: routes, bbox});
const count = await measureTrails(db);
log(`${count} ways`);
if (!bbox && count < MIN_WAYS) {
    throw new Error('too few ways');
}
for (const [zoom, trails, km] of await writeTrails(db, `${WORK}/trails.geojsonl`, ZOOMS)) {
    console.log(`  from zoom ${zoom}: ${trails} ways, ${km} km`);
}
db.closeSync();
log('trails are ready');

// Each trail from its zoom. Not by the mark «tippecanoe: {minzoom}» of a feature: tippecanoe 2.49 of Ubuntu 24.04 then
// drops most of the lines without a message
const zooms = Array.from({length: ZOOMS.maxzoom - ZOOMS.minzoom + 1}, (_, i) => ZOOMS.minzoom + i);
const filter = {trails: ['any', ...zooms.map((zoom) => ['all', ['==', '$zoom', zoom], ['<=', 'z', zoom]])]};
const [command, ...prefix] = (process.env.TIPPECANOE ?? 'tippecanoe').split(' ');
execFileSync(
    command,
    [
        ...prefix,
        ...['--output', KEY, '--force', '--quiet', '--layer', 'trails', '--read-parallel'],
        ...['--minimum-zoom', ZOOMS.minzoom, '--maximum-zoom', ZOOMS.maxzoom].map(String),
        ...['--name', 'Main trails for hikers', '--attribution', '© OpenStreetMap contributors'],
        ...['--feature-filter', JSON.stringify(filter)],
        // the trails of a tile with the same zoom are one feature
        ...['--coalesce', '--reorder', '--simplification', '4', '--no-feature-limit', '--no-tile-size-limit'],
        'trails.geojsonl',
    ],
    {cwd: WORK, stdio: 'inherit'},
);
const file = `${WORK}/${KEY}`;
log(`${(statSync(file).size / 1e6).toFixed(1)} MB`);
if (['local', 'remote'].includes(process.env.R2_MODE)) {
    upload(file);
}
