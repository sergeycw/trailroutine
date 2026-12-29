import type { Map as MaplibreMap } from 'maplibre-gl';
import { page } from 'vitest/browser';
import '@/index.css';
import { config } from '@/config';
import { fakeRouter } from '@/test/fake-router';
import { renderApp } from '@/test/render-app';
import { tiles } from '@/test/setup-app';

// The start of the browser tests of the search and the placemark in App on a real map: the network is a fetch stub with
// saved answers of mapy.cz and photon, the tests do not go to the network.

export const VIEW = '#m=15/41.69/44.785&l=O';

export function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

// the network: mapy.cz through the proxy and photon give the set answers, the rest is a network error; the requests
// are recorded
export function searchNetwork(
    responses: { mapy?: () => Response; photon?: () => Response; other?: typeof fetch } = {},
) {
    const requests: string[] = [];
    const fetchFn: typeof fetch = async (input, init) => {
        const url = String(input);
        requests.push(url);
        if (url.startsWith(`${config.corsProxyUrl}https/pro.mapy.cz/`) && responses.mapy) {
            return responses.mapy();
        }
        if (url.startsWith('https://photon.komoot.io/') && responses.photon) {
            return responses.photon();
        }
        if (responses.other) {
            return responses.other(input, init);
        }
        throw new TypeError('Failed to fetch');
    };
    return { requests, fetch: fetchFn };
}

export const GPX =
    '<gpx><trk><trkseg><trkpt lat="41.69" lon="44.78"/><trkpt lat="41.70" lon="44.79"/></trkseg></trk></gpx>';

export const searchField = () => page.getByRole('combobox', { name: 'Search' });
export const options = () => page.getByRole('option');
export const optionTitles = () =>
    options()
        .elements()
        .map((element) => element.querySelector('div')?.textContent ?? '');
export const placemark = () => page.getByTestId('placemark');

export async function render(hash = '', fetchFn?: typeof fetch) {
    return renderApp(tiles, `${VIEW}${hash}`, { fetch: fetchFn, router: fakeRouter({ auto: true }) });
}

export const shows = (map: MaplibreMap, point: { lat: number; lng: number }) =>
    map.getBounds().contains([point.lng, point.lat]);

export const MARK = '&r=41.691000/44.783000/Mtatsminda';
