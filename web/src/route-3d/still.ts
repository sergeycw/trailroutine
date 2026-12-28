import type { Map as MapLibreMap, RasterSourceSpecification, RequestTransformFunction } from 'maplibre-gl';
import { maplibre } from '@/map/maplibre';
import type { LatLng } from '@/tracks/model';
import { EXAGGERATION, type RouteView } from './camera';
import { MESH_TILE, type Relief, terrariumTile } from './relief';

export const RELIEF_PROTOCOL = 'trailroutine-route-relief';

// The picture of a 3D view: a hidden map draws it once and goes away, so no WebGL context stays on the page (design
// route-3d-view, «One still picture»).

export interface Still {
    segments: readonly (readonly LatLng[])[];
    color: string;
    view: RouteView;
    // CSS px
    width: number;
    height: number;
    pixelRatio: number;
    near: Relief;
    far: Relief;
}

// a protocol of MapLibre is global, and two pictures can be in work at the same time
let pictures = 0;

export async function drawStill(
    { segments, color, view, width, height, pixelRatio, near, far }: Still,
    imagery: RasterSourceSpecification,
    signal: AbortSignal,
    transformRequest?: RequestTransformFunction,
): Promise<HTMLCanvasElement> {
    const lib = await maplibre;
    signal.throwIfAborted();
    const protocol = `${RELIEF_PROTOCOL}-${pictures++}`;
    lib.addProtocol(protocol, async ({ url }) => {
        const [z, x, y] = url
            .slice(protocol.length + 3)
            .split('/')
            .map(Number);
        const pixels = new ImageData(terrariumTile(near, far, z, x, y), MESH_TILE, MESH_TILE);
        return { data: await createImageBitmap(pixels, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }) };
    });
    const container = document.createElement('div');
    container.setAttribute('aria-hidden', 'true');
    container.style.cssText = `position:fixed;top:0;left:-10000px;width:${width}px;height:${height}px`;
    document.body.append(container);
    let map: MapLibreMap | null = null;
    try {
        map = new lib.Map({
            container,
            style: {
                version: 8,
                sky: {
                    'sky-color': '#9cc4e4',
                    'horizon-color': '#e8f0f4',
                    'fog-color': '#e8f0f4',
                    'sky-horizon-blend': 0.6,
                    'horizon-fog-blend': 0.6,
                    'fog-ground-blend': 0.7,
                },
                sources: {
                    imagery,
                    relief: {
                        type: 'raster-dem',
                        encoding: 'terrarium',
                        tiles: [`${protocol}://{z}/{x}/{y}`],
                        tileSize: 512,
                        maxzoom: near.zoom,
                    },
                    route: {
                        type: 'geojson',
                        data: {
                            type: 'MultiLineString',
                            coordinates: segments.map((line) => line.map(({ lat, lng }) => [lng, lat])),
                        },
                    },
                },
                terrain: { source: 'relief', exaggeration: EXAGGERATION },
                layers: [
                    {
                        id: 'imagery',
                        type: 'raster',
                        source: 'imagery',
                        paint: { 'raster-saturation': 0.25, 'raster-brightness-min': 0.08, 'raster-contrast': 0.08 },
                    },
                    ...(['#ffffff', color] as const).map((paint, index) => ({
                        id: `route-${index}`,
                        type: 'line' as const,
                        source: 'route',
                        layout: { 'line-join': 'round' as const, 'line-cap': 'round' as const },
                        paint: { 'line-color': paint, 'line-width': index === 0 ? 6 : 4 },
                    })),
                ],
            },
            // the camera stands in a free point, not above the ground of the center
            maxPitch: 85,
            centerClampedToGround: false,
            interactive: false,
            attributionControl: false,
            fadeDuration: 0,
            pixelRatio,
            // the copy of the picture comes after the frame
            canvasContextAttributes: { preserveDrawingBuffer: true },
            transformRequest,
        });
        const drawn = map;
        await new Promise<void>((resolve, reject) => {
            signal.addEventListener('abort', () => reject(signal.reason), { once: true });
            drawn.on('error', ({ error }) => reject(error));
            drawn.jumpTo(
                drawn.calculateCameraOptionsFromTo(
                    lib.LngLat.convert([view.from.lng, view.from.lat]),
                    view.from.altitude,
                    lib.LngLat.convert([view.to.lng, view.to.lat]),
                    view.to.altitude,
                ),
            );
            drawn.once('idle', () => resolve());
        });
        const canvas = document.createElement('canvas');
        canvas.width = drawn.getCanvas().width;
        canvas.height = drawn.getCanvas().height;
        canvas.getContext('2d')?.drawImage(drawn.getCanvas(), 0, 0);
        return canvas;
    } finally {
        map?.remove();
        lib.removeProtocol(protocol);
        container.remove();
    }
}
