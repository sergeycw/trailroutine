import type { Point } from 'geojson';
import { describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import '@/index.css';
import { fakeRouter } from '@/test/fake-router';
import { click, features, near, P, trackCard, waypoints } from '@/test/map-events';
import { openTracks, renderApp } from '@/test/render-app';
import { MARK, placemark, render, searchNetwork, VIEW } from '@/test/search-app';
import { setupApp, tiles } from '@/test/setup-app';
import { saveNktk } from '@/tracks/nktk';
import { TRACK_POINTS } from '@/tracks/style';

// The placemark of a found place in App (spec map-search). The test titles are the scenarios of the spec.

setupApp();

describe('Метка найденного места', () => {
    test('Клик мимо метки', async () => {
        const { map } = await render(MARK);
        await expect.element(placemark()).toHaveTextContent('Mtatsminda');
        await click(map, P(41.688, 44.789));
        await expect.element(placemark()).not.toBeInTheDocument();
    });

    test('Точка трека на месте метки', async () => {
        const { map } = await render(`${MARK}&nktp=41.689/44.784/Spring`);
        await page.getByRole('button', { name: 'Actions for Spring' }).click();
        await page.getByRole('menuitem', { name: 'Add point', exact: true }).click();
        await placemark().click();
        // the name window of the new point has the placemark name
        await expect.element(page.getByRole('textbox', { name: 'Point name' })).toHaveValue('Mtatsminda');
        await page.getByRole('button', { name: 'Save' }).click();
        await expect
            .poll(() =>
                features<Point>(map, TRACK_POINTS).map((f) => [
                    f.properties?.name,
                    near(P(f.geometry.coordinates[1], f.geometry.coordinates[0]), P(41.691, 44.783)),
                ]),
            )
            .toContainEqual(['Mtatsminda', true]);
        await expect.element(placemark()).not.toBeInTheDocument();
    });

    test('Линия к метке', async () => {
        const { map } = await render(MARK);
        await page.getByRole('button', { name: 'New track' }).first().click();
        await click(map, P(41.688, 44.789));
        await placemark().click();
        await expect.poll(() => waypoints(map)).toHaveLength(2);
        expect(near(waypoints(map)[1], P(41.691, 44.783))).toBe(true);
        await expect.element(placemark()).not.toBeInTheDocument();
    });
});

describe('Клик по метке вне постановки точек и рисования', () => {
    test('уходит карте: метка снимается, как клик мимо неё у старого клиента', async () => {
        await render(MARK);
        await placemark().click();
        await expect.element(placemark()).not.toBeInTheDocument();
    });
});

describe('Метка в адресе', () => {
    test('Ссылка с меткой', async () => {
        await render('&r=41.693040/44.779477/Mtatsminda%20Park');
        await expect.element(placemark()).toHaveTextContent('Mtatsminda Park');
    });

    test('Метка убрана', async () => {
        const { map } = await render(MARK);
        await click(map, P(41.688, 44.789));
        await expect.poll(() => location.hash).not.toContain('r=');
    });

    test('Copy link без метки', async () => {
        const net = searchNetwork({ other: async () => new Response('', { status: 200 }) });
        let copied: string | null = null;
        const walk = saveNktk({ name: 'Walk', segments: [[P(41.69, 44.776), P(41.692, 44.784)]], points: [] });
        await renderApp(tiles, `${VIEW}${MARK}&nktp=41.689/44.784/Spring&nktk=${walk}`, {
            fetch: net.fetch,
            router: fakeRouter({ auto: true }),
            writeClipboard: async (text) => {
                copied = await text;
            },
        });
        await page.getByRole('button', { name: 'Spring', exact: true }).click();
        await trackCard().getByRole('button', { name: 'Share', exact: true }).click();
        await page.getByRole('dialog', { name: 'Share route' }).getByRole('button', { name: 'Copy link' }).click();
        await expect.poll(() => copied, { timeout: 8000 }).toMatch(/\/r\/[\w-]{22}$/u);
        await openTracks();
        // the link to several tracks keeps the other parameters of the address, but not the mark
        await page.getByRole('button', { name: 'Tracks menu' }).click();
        await page.getByRole('menuitem', { name: 'Copy link for all tracks' }).click();
        await expect.poll(() => copied).toContain('nktl=');
        expect(copied).not.toContain('r=');
    });
});
