// Places → vector tiles with ready groups: near places of one kind are one point with their number. The browser gets
// only the groups of its tiles, not 800 thousand points.

import Supercluster from 'supercluster';
import vtpbf from 'vt-pbf';

const EXTENT = 4096;
// A group takes 60 px of the 512 px tile: the icon with its number does not touch the next one
const RADIUS = (60 / 512) * EXTENT;
// From zoom 14 the basemap has all places itself (layer poi of OpenMapTiles)
export const MAX_ZOOM = 13;
// The names start when a valley fills the screen; before, they only make the tiles bigger
const NAME_ZOOM = 10;
export const LAYER = 'places';
const MAX_LATITUDE = 85.0511;

function tileOf([lng, lat], zoom) {
    const count = 2 ** zoom;
    const sin = Math.sin((lat * Math.PI) / 180);
    const x = (lng / 360 + 0.5) * count;
    const y = (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * count;
    const tileX = Math.min(count - 1, Math.max(0, Math.floor(x)));
    const tileY = Math.min(count - 1, Math.max(0, Math.floor(y)));
    return {
        key: `${zoom}/${tileX}/${tileY}`,
        point: [Math.floor((x - tileX) * EXTENT), Math.floor((y - tileY) * EXTENT)],
    };
}

// n — the number of places in a group, z — the zoom where the group opens (a click on the group goes there)
function tags(feature, zoom, index, kind) {
    const {cluster, cluster_id: id, point_count: count, ...names} = feature.properties;
    if (cluster) {
        return {kind, n: count, z: Math.min(index.getClusterExpansionZoom(id), MAX_ZOOM + 1)};
    }
    return {kind, ...(zoom >= NAME_ZOOM && names)};
}

// [{id, minzoom, places}] → Map «z/x/y» → MVT bytes. All kinds are in one layer: the style sorts them by importance.
export function buildTiles(kinds) {
    const tiles = new Map();
    for (const {id, minzoom, places} of kinds) {
        const index = new Supercluster({radius: RADIUS, extent: EXTENT, maxZoom: MAX_ZOOM, minZoom: minzoom});
        index.load(places.filter(({geometry}) => Math.abs(geometry.coordinates[1]) < MAX_LATITUDE));
        for (let zoom = minzoom; zoom <= MAX_ZOOM; zoom++) {
            for (const feature of index.getClusters([-180, -90, 180, 90], zoom)) {
                const {key, point} = tileOf(feature.geometry.coordinates, zoom);
                if (!tiles.has(key)) {
                    tiles.set(key, []);
                }
                tiles.get(key).push({type: 1, geometry: [point], tags: tags(feature, zoom, index, id)});
            }
        }
    }
    return new Map(
        [...tiles].map(([key, features]) => {
            const tile = vtpbf.fromGeojsonVt({[LAYER]: {features}}, {version: 2, extent: EXTENT});
            return [key, Buffer.from(tile)];
        }),
    );
}
