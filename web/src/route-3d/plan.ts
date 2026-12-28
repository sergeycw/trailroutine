import type { RequestTransformFunction } from 'maplibre-gl';
import { buildCatalog } from '@/layers/catalog';
import { OUTDOOR_TERRAIN, OUTDOOR_TERRAIN_ATTRIBUTION } from '@/layers/outdoor-tiles';
import { unwrapLine } from '@/tracks/geometry';
import type { LatLng } from '@/tracks/model';
import { chooseView, samplePoints } from './camera';
import type { PlanRouteView } from './context';
import { far, isFlat, loadRelief, NEAR, tileHeights } from './relief';
import { drawStill } from './still';

// From a line to the picture of its 3D view (design route-3d-view): the heights, the flat test, the camera, the map.
// The page loads this module only when it needs a view.

// for the relief and for the picture: later the reader is at another part of the page. A drawing has its own limit,
// because a new color of the route draws the picture again at any time
const TIMEOUT_MS = 15_000;

// Browser tests give their own network
interface Network {
    fetch?: typeof fetch;
    transformRequest?: RequestTransformFunction;
}

export function createPlanRouteView({
    fetch = window.fetch.bind(window),
    transformRequest,
}: Network = {}): PlanRouteView {
    return async (segments, unmounted) => {
        const line = withoutJump(segments);
        const samples = samplePoints(line);
        if (samples.length === 0) {
            return null;
        }
        const limited = () => AbortSignal.any([unmounted, AbortSignal.timeout(TIMEOUT_MS)]);
        const loadWith = (signal: AbortSignal) => tileHeights(OUTDOOR_TERRAIN.url, signal, fetch);
        const near = await loadRelief(samples, NEAR, loadWith(limited()));
        if (isFlat(samples, near)) {
            return null;
        }
        return async ({ color, width, height, pixelRatio }) => {
            const signal = limited();
            const imagery = sentinel();
            const view = chooseView(samples, near, width / height);
            if (!view) {
                throw new Error('no place for the camera');
            }
            const canvas = await drawStill(
                {
                    segments: line,
                    color,
                    view,
                    width,
                    height,
                    pixelRatio,
                    near,
                    far: await loadRelief(samples, far(near), loadWith(signal)),
                },
                imagery,
                signal,
                transformRequest,
            );
            return { canvas, attribution: `${imagery.attribution} | ${OUTDOOR_TERRAIN_ATTRIBUTION}` };
        };
    };
}

function sentinel() {
    const layers = buildCatalog({ pixelRatio: 1, language: 'en', corsProxyUrl: '' });
    const source = layers.find(({ code }) => code === 'S2')?.source;
    if (source?.type !== 'raster') {
        throw new Error('no Sentinel-2 layer');
    }
    return source;
}

// The segments of a route at 180° can be on different sides of the world: one line has no jump of 360°
function withoutJump(segments: readonly (readonly LatLng[])[]): LatLng[][] {
    const line = unwrapLine(segments.flat());
    let end = 0;
    return segments.map(({ length }) => {
        end += length;
        return line.slice(end - length, end);
    });
}
