import { describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { config } from '@/config';
import '@/index.css';
import { fakeRouter } from '@/test/fake-router';
import { click, trackCard } from '@/test/map-events';
import { AUTO_ACTIONS, AUTO_NAME, renderApp } from '@/test/render-app';
import { setupApp, tiles } from '@/test/setup-app';
import { A, B, drawTrack, tickLabels, trackMenu, VIEW } from '@/test/ticks';
import { parseNktkSequence } from './nktk';

// Distance marks in App (spec tracks, «Отметки расстояния»). Test names are scenarios of the spec.

setupApp();

describe('Отметки расстояния', () => {
    test('Отметки на отрезке', async () => {
        const { map } = await renderApp(tiles, VIEW, { router: fakeRouter({ auto: true }) });
        await drawTrack(map, [A, B]);
        expect(tickLabels(map)).toEqual([]);
        await trackMenu(AUTO_ACTIONS, 'Show distance marks');
        // z14 MapLibre at latitude 41.7: 15 mm ≈ 170 m, so the step is 0.5 km
        await expect.poll(() => tickLabels(map)).toEqual(['0.5 km', '1 km', '1.5 km', '2 km', '0 km', '2.3 km']);
        await trackMenu(AUTO_ACTIONS, 'Show distance marks');
        await expect.poll(() => tickLabels(map)).toEqual([]);
    });

    test('Зум меняет шаг', async () => {
        const { map } = await renderApp(tiles, VIEW, { router: fakeRouter({ auto: true }) });
        await drawTrack(map, [A, B]);
        await trackMenu(AUTO_ACTIONS, 'Show distance marks');
        await expect.poll(() => tickLabels(map)).toHaveLength(6);
        // z11: 15 mm ≈ 1.6 km, so the step is 2 km, and the 2 km tick is nearer than 0.8 km to the end and goes away
        map.jumpTo({ zoom: 11 });
        await expect.poll(() => tickLabels(map)).toEqual(['0 km', '2.3 km']);
    });

    test('Отметки в ссылке', async () => {
        const stored: string[] = [];
        const fetchFn: typeof fetch = async (input, init) => {
            // the card also asks for elevations
            if (String(input).startsWith(`${config.tracksStorageServer}/track/`)) {
                stored.push(String(init?.body));
            }
            return new Response('', { status: 200 });
        };
        const { map } = await renderApp(tiles, VIEW, {
            router: fakeRouter({ auto: true }),
            fetch: fetchFn,
            writeClipboard: async (text) => {
                await text;
            },
        });
        await drawTrack(map, [A, B]);
        await trackMenu(AUTO_ACTIONS, 'Show distance marks');
        await page.getByRole('button', { name: AUTO_NAME, exact: true }).click();
        await trackCard().getByRole('button', { name: 'Share' }).click();
        await page.getByRole('dialog').getByRole('button', { name: 'Copy link' }).click();
        await expect
            .poll(() => stored.map((body) => parseNktkSequence(body)[0].measureTicksShown), { timeout: 4000 })
            .toContain(true);
    });

    test('отметки видны во время правки отрезка', async () => {
        const { map } = await renderApp(tiles, VIEW, { router: fakeRouter({ auto: true }) });
        await page.getByRole('button', { name: 'Measure distance' }).click();
        await click(map, A);
        await click(map, B);
        // drawing still goes on
        await expect.poll(() => tickLabels(map)).toContain('2.3 km');
    });
});
