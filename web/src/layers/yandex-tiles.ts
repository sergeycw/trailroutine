import type { AddProtocolAction, AJAXError, RequestParameters, RequestTransformFunction } from 'maplibre-gl';
import { loadTile } from './outdoor-tiles';

// The Yandex satellite (S) has tiles only in the elliptical Mercator projection EPSG:3395, and MapLibre draws raster
// only in Web Mercator (EPSG:3857). The two projections have the same x and different y: a Web Mercator tile covers
// one or two Yandex tiles, shifted to the south. The handler here gets them and draws the rows of the Web Mercator tile,
// as the old client moved the Yandex tiles in Leaflet (src/lib/leaflet.layer.yandex, git show 015be893). The Yandex
// map (Y) does not need this: its server gives Web Mercator tiles with projection=web_mercator (design add-yandex-layers).

export const YANDEX_PROTOCOL = 'trailroutine-yandex';

const YANDEX_SATELLITE = /^https:\/\/core-sat\.maps\.yandex\.net\/tiles\?/;
const TILE = /[?&]x=(\d+)&y=(\d+)&z=(\d+)/;
// the eccentricity of the WGS 84 ellipsoid, as L.CRS.EPSG3395 of Leaflet
const ECCENTRICITY = 0.0818191908426;
// the rows of a tile go in strips: inside 16 px the difference of the two projections is less than a pixel
const STRIPS = 16;
const TILE_SIZE = 256;

// The latitude in radians of a row of the Web Mercator tile grid; row is in tiles (fractional) of the zoom z
function webMercatorLatitude(row: number, z: number) {
    return Math.atan(Math.sinh(Math.PI * (1 - (2 * row) / 2 ** z)));
}

// The row in tiles (fractional) of the zoom z in the EPSG:3395 grid for the latitude in radians
function ellipticalRow(latitude: number, z: number) {
    const sin = ECCENTRICITY * Math.sin(latitude);
    const y = Math.log(Math.tan(Math.PI / 4 + latitude / 2) * ((1 - sin) / (1 + sin)) ** (ECCENTRICITY / 2));
    return ((1 - y / Math.PI) / 2) * 2 ** z;
}

// The EPSG:3395 rows (fractional, in tiles) of the top and the bottom of each strip of the Web Mercator tile y
export function yandexRows(z: number, y: number, strips = STRIPS): number[] {
    return Array.from({ length: strips + 1 }, (_, strip) =>
        ellipticalRow(webMercatorLatitude(y + strip / strips, z), z),
    );
}

// The catalog keeps the real address of the server (as for ESRI and Bing in sparse-tiles.ts); the request goes to the
// handler with the tile numbers in front: in the tests the address from transformRequest is a fixture without them
export function withYandexTiles(transformRequest?: RequestTransformFunction): RequestTransformFunction {
    return (url, resourceType) => {
        const request = transformRequest?.(url, resourceType);
        const tile = YANDEX_SATELLITE.test(url) ? TILE.exec(url) : null;
        if (!tile) {
            return request;
        }
        const [, x, y, z] = tile;
        const address = (changed: RequestParameters | undefined) => ({
            url: `${YANDEX_PROTOCOL}://${z}/${x}/${y}/${changed?.url ?? url}`,
        });
        return request instanceof Promise ? request.then(address) : address(request);
    };
}

export function yandexProtocol(HttpError: typeof AJAXError): AddProtocolAction {
    return async (request, abortController) => {
        const match = new RegExp(`^${YANDEX_PROTOCOL}://(\\d+)/(\\d+)/(\\d+)/(.+)$`).exec(request.url);
        if (!match) {
            throw new HttpError(400, 'bad Yandex tile address', request.url, new Blob());
        }
        const [z, , y] = match.slice(1, 4).map(Number);
        const url = match[4];
        const rows = yandexRows(z, y);
        const last = 2 ** z - 1;
        const first = Math.min(Math.floor(rows[0]), last);
        const sources = Array.from(
            { length: Math.min(Math.floor(rows[rows.length - 1] - 1e-9), last) - first + 1 },
            (_, index) => first + index,
        );
        // a 404 of one of the tiles is a 404 of the whole tile: MapLibre then enlarges the tile of a smaller zoom
        const images = await Promise.all(
            sources.map(async (row) => {
                const tile = await loadTile(url.replace(/([?&]y=)\d+/, `$1${row}`), abortController, HttpError);
                return createImageBitmap(new Blob([tile.data]));
            }),
        );
        const size = images[0]?.width || TILE_SIZE;
        // the Yandex tiles go into one column first: a strip drawn from two images in two parts gets half-transparent
        // edges where the parts meet, and JPEG makes them a dark line
        const column = new OffscreenCanvas(size, size * images.length);
        const columnContext = column.getContext('2d');
        const canvas = new OffscreenCanvas(size, size);
        const context = canvas.getContext('2d');
        if (!columnContext || !context) {
            throw new HttpError(0, 'no 2d context', url, new Blob());
        }
        for (const [index, image] of images.entries()) {
            columnContext.drawImage(image, 0, index * size, size, size);
        }
        const height = size / STRIPS;
        for (let strip = 0; strip < STRIPS; strip++) {
            const top = (rows[strip] - first) * size;
            const bottom = Math.min((rows[strip + 1] - first) * size, column.height);
            context.drawImage(column, 0, top, size, bottom - top, 0, strip * height, size, height);
        }
        const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
        return { data: await blob.arrayBuffer() };
    };
}
