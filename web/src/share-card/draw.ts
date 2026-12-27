import type { Map as MapLibreMap, RequestTransformFunction } from 'maplibre-gl';
import { config } from '@/config';
import { type Elevation, gridValues, type ProfileSamples, slopeClass, slopeSections } from '@/elevation/profile';
import { buildCatalog, OUTDOOR_CODE } from '@/layers/catalog';
import { withOutdoorTiles } from '@/layers/outdoor-tiles';
import { providePoiIcon } from '@/layers/poi-icons';
import { buildStyle, overlaySources } from '@/layers/style';
import { maplibre } from '@/map/maplibre';
import { provideTrackArrow } from '@/tracks/arrow-image';
import { boundsOf, unwrapLine } from '@/tracks/geometry';
import type { CardProfile, CardTrack } from './route-card';

// The picture of the card (change add-messenger-card, variant B): the route on the map, its elevation profile below.
// The map is a second MapLibre map outside the screen: the map of the user has another place, other layers and other
// tracks. The basemap is always OpenFreeMap Outdoor: its license lets the picture go to a messenger with the
// attribution, and the terms of Google, Bing or Yandex do not.

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;
export const PROFILE_HEIGHT = 160;
// the map draws in CSS pixels: labels and lines are twice as large in the picture, a messenger shows it at 300-600 px
const SCALE = 2;
const PADDING = 32;
const MAX_ZOOM = 15;
// WhatsApp ignores a picture above 600 KB, the storage takes 400 KB
const MAX_BYTES = 300 * 1024;
const QUALITIES = [0.85, 0.7, 0.55, 0.4];
const ATTRIBUTION = 'OpenFreeMap © OpenMapTiles © OpenStreetMap';

export function createDrawCard(transformRequest?: RequestTransformFunction) {
    return async (track: CardTrack, profile: CardProfile | null, signal: AbortSignal): Promise<Blob> => {
        const canvas = document.createElement('canvas');
        canvas.width = CARD_WIDTH;
        canvas.height = CARD_HEIGHT;
        const context = canvas.getContext('2d');
        if (!context) {
            throw new Error('no 2d canvas');
        }
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
        const mapHeight = profile ? CARD_HEIGHT - PROFILE_HEIGHT : CARD_HEIGHT;
        await drawMap(context, track, mapHeight, signal, transformRequest);
        drawLabel(context, 'trailroutine.com', 12, mapHeight - 12, 'left', 24);
        drawLabel(context, ATTRIBUTION, CARD_WIDTH - 12, mapHeight - 12, 'right', 18);
        if (profile) {
            drawProfile(context, profile.samples, profile.values, mapHeight, PROFILE_HEIGHT);
        }
        return toJpeg(canvas);
    };
}

async function drawMap(
    context: CanvasRenderingContext2D,
    track: CardTrack,
    height: number,
    signal: AbortSignal,
    transformRequest?: RequestTransformFunction,
): Promise<void> {
    // a line over the 180° meridian without a jump: the bounds go around the route and not around the world
    const bounds = boundsOf(track.segments.flatMap((segment) => unwrapLine(segment)));
    const layer = buildCatalog({
        pixelRatio: SCALE,
        language: navigator.language,
        corsProxyUrl: config.corsProxyUrl,
    }).find((item) => item.code === OUTDOOR_CODE);
    if (!bounds || !layer) {
        throw new Error('nothing to draw');
    }
    const lib = await maplibre;
    signal.throwIfAborted();
    const container = document.createElement('div');
    container.setAttribute('aria-hidden', 'true');
    container.style.cssText = `position:fixed;top:0;left:-10000px;width:${CARD_WIDTH / SCALE}px;height:${height / SCALE}px`;
    document.body.append(container);
    let map: MapLibreMap | null = null;
    try {
        map = new lib.Map({
            container,
            // the points of the route are not on the picture: their names would close the map
            style: buildStyle(
                [layer],
                overlaySources([
                    {
                        name: '',
                        segments: track.segments,
                        points: [],
                        color: track.color ?? 0,
                        id: 'card',
                        visible: true,
                    },
                ]),
            ),
            bounds: [bounds.west, bounds.south, bounds.east, bounds.north],
            fitBoundsOptions: { padding: PADDING, maxZoom: MAX_ZOOM },
            interactive: false,
            attributionControl: false,
            fadeDuration: 0,
            pixelRatio: SCALE,
            canvasContextAttributes: { preserveDrawingBuffer: true },
            transformRequest: withOutdoorTiles(transformRequest),
        });
        const drawn = map;
        drawn.setMissingStyleImageResolver((id) => {
            providePoiIcon(drawn, id);
            provideTrackArrow(drawn, id);
        });
        // a failed tile is an empty place in the picture; without a listener MapLibre writes it to the console
        drawn.on('error', () => {});
        await new Promise<void>((resolve, reject) => {
            signal.addEventListener('abort', () => reject(signal.reason), { once: true });
            drawn.once('idle', () => resolve());
        });
        context.drawImage(drawn.getCanvas(), 0, 0, CARD_WIDTH, height);
    } finally {
        map?.remove();
        container.remove();
    }
}

function drawLabel(
    context: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    align: 'left' | 'right',
    size: number,
) {
    context.font = `500 ${size}px system-ui, sans-serif`;
    context.textAlign = align;
    context.textBaseline = 'bottom';
    const width = context.measureText(text).width + 16;
    context.fillStyle = 'rgb(255 255 255 / 0.8)';
    context.beginPath();
    context.roundRect(align === 'left' ? x : x - width, y - size - 12, width, size + 12, 8);
    context.fill();
    context.fillStyle = '#404040';
    context.fillText(text, align === 'left' ? x + 8 : x - 8, y - 5);
}

// The same fill as the profile panel (ProfileGraph.tsx): a section has the color of its slope
function drawProfile(
    context: CanvasRenderingContext2D,
    samples: ProfileSamples,
    values: readonly Elevation[],
    top: number,
    height: number,
) {
    const known = values.filter((value) => value !== null);
    const grid = gridValues(Math.min(...known), Math.max(...known));
    const low = grid[0];
    const high = grid[grid.length - 1];
    const bottom = top + height;
    const x = (index: number) => (samples.distances[index] / (samples.length || 1)) * CARD_WIDTH;
    const y = (value: number) => bottom - 8 - ((value - low) / (high - low || 1)) * (height - 32);
    const colors = getComputedStyle(document.documentElement);
    for (const section of slopeSections(samples, values)) {
        context.beginPath();
        context.moveTo(x(section.from), bottom);
        for (let index = section.from; index <= section.to; index++) {
            context.lineTo(x(index), y(values[index] ?? low));
        }
        context.lineTo(x(section.to), bottom);
        context.closePath();
        context.fillStyle = colors.getPropertyValue(`--color-slope-${slopeClass(section.grade)}`).trim() || '#93c5fd';
        context.fill();
        // the seam of two sections: the smoothing of both edges lets the white through
        context.strokeStyle = context.fillStyle;
        context.lineWidth = 1;
        context.stroke();
    }
    const starts = new Set(samples.starts);
    context.beginPath();
    let open = false;
    values.forEach((value, index) => {
        if (value === null) {
            open = false;
            return;
        }
        if (open && !starts.has(index)) {
            context.lineTo(x(index), y(value));
        } else {
            context.moveTo(x(index), y(value));
        }
        open = true;
    });
    context.strokeStyle = '#404040';
    context.lineWidth = 3;
    context.lineJoin = 'round';
    context.stroke();
}

async function toJpeg(canvas: HTMLCanvasElement): Promise<Blob> {
    for (const quality of QUALITIES) {
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
        if (blob && blob.size <= MAX_BYTES) {
            return blob;
        }
    }
    throw new Error('the picture is too large');
}
