import type { AddProtocolAction, AJAXError, RequestParameters, RequestTransformFunction } from 'maplibre-gl';
import { loadTile } from './outdoor-tiles';

// The satellites ESRI and Bing do not have detailed imagery everywhere (design bring-back-esri-bing). MapLibre enlarges
// the tile of a smaller zoom only when a tile fails with the status 404, and neither server says that in a way a browser
// can read: ESRI sends its 404 without CORS headers, so fetch sees a network error, and Bing sends 200 with no bytes.
// The handler here makes both of them a 404.

export const SPARSE_PROTOCOL = 'trailroutine-sparse';

const SPARSE_TILE = /^https:\/\/(server\.arcgisonline\.com|t\.ssl\.ak\.tiles\.virtualearth\.net\/tiles\/a\d+\.jpeg\?)/;
// the parameter of the ESRI address in the catalog; without it a missing tile is a picture with the status 200
const NO_PICTURE = '?blankTile=false';

// The catalog keeps the addresses of the servers, as for the other layers: the request goes to the handler here, as in
// withOutdoorTiles. It keeps the address from transformRequest of the tests
export function withSparseTiles(transformRequest?: RequestTransformFunction): RequestTransformFunction {
    return (url, resourceType) => {
        const request = transformRequest?.(url, resourceType);
        if (!SPARSE_TILE.test(url)) {
            return request;
        }
        const address = (changed: RequestParameters | undefined) => ({
            url: `${SPARSE_PROTOCOL}://${changed?.url ?? url}`,
        });
        return request instanceof Promise ? request.then(address) : address(request);
    };
}

export function sparseProtocol(HttpError: typeof AJAXError): AddProtocolAction {
    return async (request, abortController) => {
        const url = request.url.slice(`${SPARSE_PROTOCOL}://`.length);
        const missing = () => new HttpError(404, 'no imagery', url, new Blob());
        const tile = await loadTile(url, abortController, HttpError).catch(async (error: unknown) => {
            throw (await isMissingAtEsri(url, error, abortController.signal)) ? missing() : error;
        });
        if (tile.data.byteLength === 0) {
            throw missing();
        }
        return tile;
    };
}

// A 404 of ESRI looks the same as no network. The address without the parameter answers with the picture and with CORS:
// if it answers, the server works and only the imagery is missing
async function isMissingAtEsri(url: string, error: unknown, signal: AbortSignal) {
    const networkError = (error as { status?: number }).status === 0;
    if (!networkError || !url.endsWith(NO_PICTURE)) {
        return false;
    }
    return fetch(url.slice(0, -NO_PICTURE.length), { signal }).then(
        (response) => response.ok,
        () => false,
    );
}
