import { afterEach, beforeEach, expect, test } from 'vitest';
import '@/index.css';
import { sampleSegments } from '@/elevation/profile';
import { fixtureTerrain } from '@/test/render-app';
import { type FixtureTiles, fixtureTiles } from '@/test/tiles';
import { CARD_HEIGHT, CARD_WIDTH, createDrawCard, PROFILE_HEIGHT } from './draw';
import type { CardProfile } from './route-card';

let tiles: FixtureTiles;

beforeEach(async () => {
    tiles = fixtureTiles();
    await fixtureTerrain(tiles);
});

afterEach(() => {
    expect(tiles.external).toEqual([]);
});

const POINTS = Array.from({ length: 60 }, (_, i) => ({ lat: 41.69 + i * 0.0006, lng: 44.78 + Math.sin(i / 8) * 0.02 }));
const TRACK = { name: 'Ridge', color: '#ff00c8', description: '', segments: [POINTS] } as const;

function profile(): CardProfile {
    const samples = sampleSegments([POINTS]);
    return {
        samples,
        values: samples.points.map((_, i) => 500 + 300 * Math.sin((i / samples.points.length) * Math.PI)),
    };
}

async function drawn(withProfile: CardProfile | null) {
    const blob = await createDrawCard(tiles.transformRequest)(
        { ...TRACK, segments: [POINTS] },
        withProfile,
        AbortSignal.timeout(15_000),
    );
    const bitmap = await createImageBitmap(blob);
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const context = canvas.getContext('2d') as OffscreenCanvasRenderingContext2D;
    context.drawImage(bitmap, 0, 0);
    // the rows that have the colour of the route line; JPEG moves the values a little
    const { data } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    let lowest = 0;
    let pixels = 0;
    for (let i = 0; i < data.length; i += 4) {
        if (data[i] > 215 && data[i + 1] < 50 && data[i + 2] > 160) {
            pixels += 1;
            lowest = Math.floor(i / 4 / bitmap.width);
        }
    }
    return { blob, width: bitmap.width, height: bitmap.height, pixels, lowest };
}

test('Route with elevations', async () => {
    const card = await drawn(profile());
    expect(card.blob.type).toBe('image/jpeg');
    expect([card.width, card.height]).toEqual([CARD_WIDTH, CARD_HEIGHT]);
    expect(card.blob.size).toBeLessThan(400 * 1024);
    expect(card.pixels).toBeGreaterThan(500);
    expect(card.lowest).toBeLessThan(CARD_HEIGHT - PROFILE_HEIGHT);
    // the offscreen map leaves nothing on the page
    expect(document.querySelectorAll('.maplibregl-map')).toHaveLength(0);
});

test('Elevations are not available', async () => {
    const without = await drawn(null);
    expect([without.width, without.height]).toEqual([CARD_WIDTH, CARD_HEIGHT]);
    // the map takes the place of the profile
    expect(without.lowest).toBeGreaterThan(CARD_HEIGHT - PROFILE_HEIGHT);
});

test('the drawing stops when the map does not load', async () => {
    const draw = createDrawCard(tiles.transformRequest);
    await expect(draw({ ...TRACK, segments: [POINTS] }, null, AbortSignal.abort())).rejects.toThrow();
    expect(document.querySelectorAll('.maplibregl-map')).toHaveLength(0);
});
