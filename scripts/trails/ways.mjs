// The ways and the geometry: Layercake, the weekly open extract of OpenStreetMap in GeoParquet
// (https://layercake.openstreetmap.us/). DuckDB reads only the columns and the parts of the file that the query needs.

import {DuckDBInstance} from '@duckdb/node-api';
import {joinNode, makeStrokes, strokeLengths} from './strokes.mjs';

const HIGHWAYS = 'https://data.openstreetmap.us/layercake/highways.parquet';
// the direction of a way at its end: the first metres often have a small hook at the crossing
const HEADING_METRES = 40;
// 5 m: less than a pixel at the last zoom of the file
const TOLERANCE = 0.00005;
// On the screen, a main trail is at least this long; a marked route can be shorter (owner 2026-12-17, variant B)
const MAIN_PX = 55;
const ROUTE_PART = 1 / 3;
// metres in a pixel of MapLibre at zoom 0 on the equator: its world is 512 px there
const METRES_PER_PX = 40_075_016.7 / 512;

// bbox: [west, south, east, north] for a run on one region; source is only for tests
export async function openWays({directory, routeWays, bbox, source = HIGHWAYS}) {
    const db = await (await DuckDBInstance.create(`${directory}/ways.duckdb`)).connect();
    const remote = source.startsWith('https:') ? 'INSTALL httpfs; LOAD httpfs;' : '';
    await db.run(`${remote} INSTALL spatial; LOAD spatial; SET geometry_always_xy = true;
        SET preserve_insertion_order = false; SET temp_directory = '${directory}/tmp';
        -- the runner has 16 GB, and the ways of the world in strokes.mjs take a part of them
        SET memory_limit = '9GB'`);
    await db.run('CREATE TABLE routes (id BIGINT)');
    const routes = await db.createAppender('routes');
    for (const id of routeWays) {
        routes.appendBigInt(BigInt(id));
        routes.endRow();
    }
    routes.closeSync();
    const inBox = bbox
        ? `AND bbox.xmax >= ${bbox[0]} AND bbox.ymax >= ${bbox[1]} AND bbox.xmin <= ${bbox[2]} AND bbox.ymin <= ${bbox[3]}`
        : '';
    // Footways and steps are mostly pavements: only the ones of a route are trails. Tracks join the trails at both
    // sides of them into one
    await db.run(`
        CREATE TABLE ways AS
        WITH found AS (
            SELECT highway, highway <> 'track' AS trail, id IN (SELECT id FROM routes) AS route, geometry,
                st_length_spheroid(geometry) AS metres
            FROM '${source}'
            WHERE type = 'way' AND st_geometrytype(geometry) = 'LINESTRING' ${inBox}
                AND highway IN ('path', 'bridleway', 'track', 'footway', 'steps')
                AND coalesce(footway, '') NOT IN ('sidewalk', 'crossing')
        )
        SELECT (row_number() OVER ())::INTEGER - 1 AS i, trail, route, (metres / 1000)::FLOAT AS km,
            st_startpoint(geometry) AS a, st_endpoint(geometry) AS b,
            st_lineinterpolatepoint(geometry, least(0.5, ${HEADING_METRES} / metres)) AS a2,
            st_lineinterpolatepoint(geometry, greatest(0.5, 1 - ${HEADING_METRES} / metres)) AS b2,
            st_simplify(geometry, ${TOLERANCE}) AS line
        FROM found
        WHERE metres > 0 AND (route OR highway IN ('path', 'bridleway', 'track'))`);
    return db;
}

async function* rows(db, sql) {
    const result = await db.stream(sql);
    for (;;) {
        const chunk = await result.fetchChunk();
        if (!chunk || chunk.rowCount === 0) {
            return;
        }
        yield chunk.getRows();
    }
}

// Writes into the table the length of the whole trail of each way and the part of trails in it
export async function measureTrails(db) {
    const [[count]] = (await db.runAndReadAll('SELECT count(*)::INTEGER FROM ways')).getRows();
    const km = new Float32Array(count);
    const isTrail = new Uint8Array(count);
    for await (const part of rows(db, 'SELECT i, km, trail FROM ways')) {
        for (const [i, length, trail] of part) {
            km[i] = length;
            isTrail[i] = trail ? 1 : 0;
        }
    }
    const strokes = makeStrokes(count);
    // two ways that meet have the same node, so the same coordinates to the last digit
    const ends = `
        SELECT st_x(a) AS x, st_y(a) AS y, i * 2 AS e, route, st_x(a2) - x AS dx, st_y(a2) - y AS dy FROM ways
        UNION ALL
        SELECT st_x(b) AS x, st_y(b) AS y, i * 2 + 1 AS e, route, st_x(b2) - x AS dx, st_y(b2) - y AS dy FROM ways`;
    let node = [];
    let [nodeX, nodeY] = [NaN, NaN];
    for await (const part of rows(db, `SELECT * FROM (${ends}) ORDER BY x, y, e`)) {
        for (const [x, y, end, route, east, north] of part) {
            if (x !== nodeX || y !== nodeY) {
                joinNode(strokes, node);
                node = [];
                [nodeX, nodeY] = [x, y];
            }
            const dx = east * Math.cos((y * Math.PI) / 180);
            const length = Math.hypot(dx, north) || 1;
            node.push({end, route, dx: dx / length, dy: north / length});
        }
    }
    joinNode(strokes, node);
    const {total, share} = strokeLengths(strokes, km, isTrail);
    await db.run('CREATE TABLE strokes (i INTEGER, total FLOAT, share FLOAT)');
    const appender = await db.createAppender('strokes');
    for (let i = 0; i < count; i++) {
        appender.appendInteger(i);
        appender.appendFloat(total[i]);
        appender.appendFloat(share[i]);
        appender.endRow();
    }
    appender.closeSync();
    return count;
}

// The first zoom where a trail is long enough on the screen
export function firstZoomSql(km, route, latitude) {
    const px = `(${km} * 1000 / (${METRES_PER_PX} * cos(radians(${latitude}))))`;
    return `ceil(log2(${MAIN_PX} * (CASE WHEN ${route} THEN ${ROUTE_PART} ELSE 1 END) / ${px}))::INTEGER`;
}

// One GeoJSON feature in a line, as tippecanoe reads it; z is the zoom where the trail starts
export async function writeTrails(db, file, {minzoom, maxzoom}) {
    await db.run(`
        CREATE TABLE trails AS
        SELECT greatest(${minzoom}, ${firstZoomSql('total', 'route', 'st_y(a)')}) AS zoom, km, line
        FROM ways JOIN strokes USING (i)
        -- a track is a part of a trail only when most of the trail is not a track
        WHERE trail OR share >= 0.5`);
    await db.run(`
        COPY (
            SELECT '{"type":"Feature","properties":{"z":' || zoom || '},"geometry":'
                || st_asgeojson(line) || '}'
            FROM trails WHERE zoom <= ${maxzoom}
        ) TO '${file}' (FORMAT csv, HEADER false, QUOTE '', ESCAPE '', DELIMITER E'\\x01')`);
    return (
        await db.runAndReadAll(
            `SELECT zoom, count(*)::INTEGER, round(sum(km))::INTEGER FROM trails WHERE zoom <= ${maxzoom} GROUP BY 1 ORDER BY 1`,
        )
    ).getRows();
}
