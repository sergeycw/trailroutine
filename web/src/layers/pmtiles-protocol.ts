import type { AddProtocolAction } from 'maplibre-gl';
import type { PMTiles, Source } from 'pmtiles';

// The handler of the tiles from our own file in one piece (PMTiles): the browser reads it in parts by Range. The library
// loads with the first tile: the other basemaps do not need it. source is the address, or the file in memory in tests
export function pmtilesProtocol(protocol: string, source: string | Source): AddProtocolAction {
    let file: Promise<PMTiles> | null = null;
    const open = () => {
        file ??= import('pmtiles').then((lib) => new lib.PMTiles(source));
        return file;
    };
    return async ({ url }, abortController) => {
        const [z, x, y] = url.slice(`${protocol}://`.length).split('/').map(Number);
        try {
            const tile = await (await open()).getZxy(z, x, y, abortController.signal);
            // no tile: nothing is here, an empty answer and not an error
            return { data: tile?.data ?? new ArrayBuffer(0) };
        } catch (error) {
            // the library keeps a failed read of the header: without a new object, one lost request would hide the data
            // until a reload of the page
            if (!abortController.signal.aborted) {
                file = null;
            }
            throw error;
        }
    };
}
