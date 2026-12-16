import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import '@/index.css';
import { P } from '@/test/map-events';
import { renderApp } from '@/test/render-app';
import { type FixtureTiles, fixtureTiles } from '@/test/tiles';
import { saveNktk } from '@/tracks/nktk';

// The card of the first visit and the product name (spec web-client). The test titles are the scenarios of the spec.

let tiles: FixtureTiles;

beforeEach(() => {
    localStorage.clear();
    tiles = fixtureTiles();
});

afterEach(async () => {
    await cleanup();
    expect(tiles.external, 'requests past localhost and the tiles').toEqual([]);
});

const VIEW = '#m=14/41.695/44.785';
const GPX = '<gpx><trk><trkseg><trkpt lat="41.69" lon="44.78"/><trkpt lat="41.70" lon="44.79"/></trkseg></trk></gpx>';
const card = () => page.getByTestId('first-visit-card');
const visit = (hash = VIEW) => renderApp(tiles, hash, { firstVisit: true, tracksOpen: false });

describe('First visit card', () => {
    test('First visit card', async () => {
        await visit();
        await expect.element(card()).toBeVisible();
        await expect.element(card().getByText('Find a place, press +, then click on the map.')).toBeVisible();
        const bar = page.getByTestId('search-bar').element().getBoundingClientRect();
        expect(card().element().getBoundingClientRect().top).toBeGreaterThanOrEqual(bar.bottom);
    });

    test('Any action closes the card', async () => {
        const { map } = await visit();
        await expect.element(card()).toBeVisible();
        map.getCanvas().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        await expect.element(card()).not.toBeInTheDocument();
    });

    test('Second visit', async () => {
        await visit();
        await expect.element(card()).toBeVisible();
        // a "reload" without an action: the card shows one time
        await cleanup();
        await visit();
        expect(card().query()).toBeNull();
    });

    test('First visit by a track link', async () => {
        const nktk = saveNktk({ name: 'Walk', segments: [[P(41.69, 44.776), P(41.692, 44.784)]], points: [] });
        await visit(`${VIEW}&nktk=${nktk}`);
        await expect.element(page.getByTestId('track-card')).toBeVisible();
        expect(card().query()).toBeNull();
    });

    test('Open a file from the card', async () => {
        await visit();
        const input = page.getByTestId('top-bar-file-input');
        let opened = 0;
        input.element().addEventListener('click', (event) => {
            event.preventDefault();
            opened += 1;
        });
        await card().getByRole('button', { name: 'open a file' }).click();
        expect(opened).toBe(1);
        await userEvent.upload(input, new File([GPX], 'walk.gpx'));
        await expect.element(page.getByTestId('track-card')).toHaveAttribute('data-track', 'walk.gpx');
        expect(card().query()).toBeNull();
    });
});

describe('Product name on the screen', () => {
    test('Product name', async () => {
        await page.viewport(1440, 900);
        await visit();
        await expect.element(page.getByTestId('search-bar').getByText('trailroutine')).toBeVisible();
        await expect.element(page.getByRole('combobox', { name: 'Search' })).toBeVisible();
    });
});
