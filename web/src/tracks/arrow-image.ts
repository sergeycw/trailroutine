import type { ExpressionSpecification, Map as MaplibreMap } from 'maplibre-gl';

// The arrow on a track line (design track-at-rest): an image for each track color, drawn on request, because the style
// has no sprite (as the POI icons, layers/poi-icons.ts) and a track can have any color.

const PREFIX = 'track-arrow-';
// CSS px; the image has twice as many for a dense screen
const SIZE = 14;
const PIXEL_RATIO = 2;

export const arrowImageId = (color: ExpressionSpecification): ExpressionSpecification => ['concat', PREFIX, color];

export function provideTrackArrow(map: Pick<MaplibreMap, 'addImage' | 'hasImage'>, id: string): void {
    if (!id.startsWith(PREFIX) || map.hasImage(id)) {
        return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = SIZE * PIXEL_RATIO;
    canvas.height = SIZE * PIXEL_RATIO;
    const context = canvas.getContext('2d');
    if (!context) {
        return;
    }
    context.scale(PIXEL_RATIO, PIXEL_RATIO);
    // a chevron to the right, the direction of the line: the track color over a white outline, as the line itself
    context.beginPath();
    context.moveTo(4.5, 2.5);
    context.lineTo(9.5, SIZE / 2);
    context.lineTo(4.5, SIZE - 2.5);
    context.lineCap = 'round';
    context.lineJoin = 'round';
    context.strokeStyle = '#fff';
    context.lineWidth = 5;
    context.stroke();
    context.strokeStyle = id.slice(PREFIX.length);
    context.lineWidth = 2.5;
    context.stroke();
    map.addImage(id, context.getImageData(0, 0, canvas.width, canvas.height), { pixelRatio: PIXEL_RATIO });
}
