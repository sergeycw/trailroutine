// Huts, campsites, water and viewpoints from the layer pois of Layercake, the weekly open extract of OpenStreetMap in
// GeoParquet (https://layercake.openstreetmap.us/, the same source as the trails, scripts/trails/ways.mjs). DuckDB
// reads only the columns of the query over Range: about 15 s for the world on 2026-12-19.

import {DuckDBInstance} from '@duckdb/node-api';
import {names, point} from './osm.mjs';

const POIS = 'https://data.openstreetmap.us/layercake/pois.parquet';

const quote = (text) => `'${text.replaceAll("'", "''")}'`;

// The tag keys of the kinds are columns of the layer. A place gets the first kind that its tags match
export function poisSql(kinds, source) {
    const match = (kind) =>
        Object.entries(kind.tags)
            .map(([key, values]) => `"${key}" IN (${values.map(quote).join(', ')})`)
            .join(' OR ');
    const cases = kinds.map((kind) => `WHEN ${match(kind)} THEN ${quote(kind.id)}`).join(' ');
    // name is a list (a tag with ;), names is name:<language> → a list. Layercake has no int_name
    return `
        SELECT kind, ST_X(centre) AS lng, ST_Y(centre) AS lat, name, en FROM (
            SELECT CASE ${cases} END AS kind, ST_Centroid(geometry) AS centre,
                coalesce(name[1], '') AS name, coalesce(names['en'][1], '') AS en
            FROM read_parquet(${quote(source)})
            WHERE ${kinds.map(match).join(' OR ')}
        ) WHERE kind IS NOT NULL`;
}

// kind id → places
export async function loadLayercake(kinds, source = POIS) {
    const db = await (await DuckDBInstance.create()).connect();
    const remote = source.startsWith('https:') ? 'INSTALL httpfs; LOAD httpfs;' : '';
    await db.run(`${remote} INSTALL spatial; LOAD spatial; SET geometry_always_xy = true;`);
    const result = await db.runAndReadAll(poisSql(kinds, source));
    const places = new Map(kinds.map((kind) => [kind.id, []]));
    for (const [kind, lng, lat, name, en] of result.getRows()) {
        places.get(kind).push(point(lng, lat, names(name, en, '')));
    }
    db.closeSync();
    return places;
}
