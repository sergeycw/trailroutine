import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '@/index.css';
import { loadedPlaces } from '@/map/places';
import { fakeRouter } from '@/test/fake-router';
import { click, newTrack, P, pageOf, waypoints } from '@/test/map-events';
import { AUTO_NAME, renderApp } from '@/test/render-app';
import { A, B, C, D, render, VIEW } from '@/test/route-editor';
import { setupApp, tiles } from '@/test/setup-app';
import { type Place, SETTLEMENT_REACH } from '@/tracks/auto-name';
import type { LatLng } from '@/tracks/model';

// The name that a new track gets from the app (spec tracks). Test names are scenarios of the spec.

setupApp();

describe('Name of a new track', () => {
    const nameField = () => page.getByRole('textbox', { name: 'Track name' }).element() as HTMLInputElement;
    const village = (name: string, at: LatLng): Place => ({ name, ...at, reach: SETTLEMENT_REACH });

    test('Two places', async () => {
        const { map } = await renderApp(tiles, VIEW, {
            router: fakeRouter({ auto: true }),
            places: () => [village('Omalo', A), village('Dochu', C)],
        });
        await newTrack(map, [A]);
        expect(nameField().value).toBe('New track');
        await click(map, C);
        await expect.poll(() => nameField().value).toBe('Omalo → Dochu');
        await page.getByRole('button', { name: 'Done, finish editing' }).click();
        await expect.element(pageOf('Omalo → Dochu')).toBeVisible();
    });

    test('No places', async () => {
        const { map } = await render(VIEW);
        await newTrack(map, [A, C]);
        await expect.poll(() => nameField().value).toMatch(AUTO_NAME);
    });

    test('The user gave a name', async () => {
        const { map } = await renderApp(tiles, VIEW, {
            router: fakeRouter({ auto: true }),
            places: () => [village('Omalo', A), village('Dochu', C)],
        });
        await newTrack(map, [A, B]);
        await expect.poll(() => nameField().value).toBe('Omalo → Dochu');
        // a focus and a blur without a change is not a rename: the name still follows the line
        await page.getByRole('textbox', { name: 'Track name' }).click();
        await userEvent.keyboard('{Enter}');
        await click(map, D);
        await expect.poll(() => waypoints(map)).toHaveLength(3);
        await expect.poll(() => nameField().value).toMatch(/^Omalo, /);
        await page.getByRole('textbox', { name: 'Track name' }).fill('Kazbek');
        await userEvent.keyboard('{Enter}');
        await click(map, C);
        await expect.poll(() => waypoints(map)).toHaveLength(4);
        expect(nameField().value).toBe('Kazbek');
    });

    test('Ruler', async () => {
        const { map } = await renderApp(tiles, VIEW, {
            router: fakeRouter({ auto: true }),
            places: () => [village('Omalo', A), village('Dochu', C)],
        });
        await page.getByRole('button', { name: 'Measure distance' }).click();
        await click(map, A);
        await click(map, C);
        await page.getByRole('button', { name: 'Save as track' }).click();
        await expect.element(pageOf('Omalo → Dochu')).toBeVisible();
    });

    // the vector basemap with the tile fixture: each tile has the peak Kazbegi of the fixture
    test('Places of the map', async () => {
        const { map } = await renderApp(tiles, '#m=13/42.66/44.6&l=Of', {
            router: fakeRouter({ auto: true }),
            places: 'map',
        });
        const peaks = () => loadedPlaces(map).filter((place) => place.name === 'Kazbegi');
        await expect.poll(() => peaks().length, { timeout: 20_000 }).toBeGreaterThan(0);
        const center = map.getCenter();
        const far = (place: LatLng) => Math.hypot(place.lat - center.lat, place.lng - center.lng);
        const [peak] = peaks().sort((a, b) => far(a) - far(b));
        await newTrack(map, [peak, P(peak.lat + 0.002, peak.lng + 0.002)]);
        await expect.poll(() => nameField().value).toMatch(/^Kazbegi, /);
    });
});
