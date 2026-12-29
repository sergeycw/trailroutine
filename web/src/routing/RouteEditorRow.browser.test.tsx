import { describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import '@/index.css';
import { bend, fakeRouter } from '@/test/fake-router';
import { backToMap, click, editPanel, features, legs, newTrack, waypoints } from '@/test/map-events';
import { renderApp } from '@/test/render-app';
import { A, B, C, D, line, render, VIEW } from '@/test/route-editor';
import { setupApp, tiles } from '@/test/setup-app';
import { TRACK_LINES } from '@/tracks/style';

// The row of the route editor: activity menu, actions, numbers of the route. Test names are scenarios of the
// specs routing, route-editing and tracks.

setupApp();

describe('Меню активностей', () => {
    async function chooseActivity(name: string) {
        await page.getByRole('button', { name: /^Routing/ }).click();
        await page.getByRole('menuitemradio', { name, exact: true }).click();
    }

    test('Выбор активности', async () => {
        const { router } = await render(VIEW);
        await chooseActivity('Gravel bike');
        await expect.element(page.getByRole('button', { name: 'Routing: Gravel bike' })).toBeVisible();
        expect(localStorage.getItem('nakarte-web:routing-activity')).toBe('gravel');
        // the engine starts to load before the first map click
        expect(router.warmUps).toBeGreaterThan(0);
        await page.getByRole('button', { name: 'Routing: Gravel bike' }).click();
        await expect.element(page.getByRole('menuitemradio', { name: 'Gravel bike' })).toBeChecked();
    });

    // spec routing, «Выбор активности сохраняется», and spec browser-routing-engine, «Запуск движка при выборе
    // активности»
    test('Первый визит', async () => {
        const router = fakeRouter({ auto: true });
        const { map } = await renderApp(tiles, VIEW, { router, firstVisit: true });
        await expect.element(page.getByRole('button', { name: 'Routing: Hiking', exact: true })).toBeVisible();
        // nothing is saved, and the engine does not load at the page load
        expect(localStorage.getItem('nakarte-web:routing-activity')).toBeNull();
        expect(router.warmUps).toBe(0);
        // Наведение на «New track»
        await page.getByRole('button', { name: 'New track' }).hover();
        expect(router.warmUps).toBe(1);
        await newTrack(map, [A, B]);
        await expect.poll(() => router.calls).toHaveLength(1);
        expect(router.calls[0].activity.id).toBe('hiking');
    });

    test('«Off» после перезагрузки', async () => {
        await renderApp(tiles, VIEW, { router: fakeRouter(), firstVisit: true });
        await chooseActivity('Off: straight lines');
        await expect.element(page.getByRole('button', { name: 'Routing is off: lines are straight' })).toBeVisible();
        // a "reload": a new render of App with the same localStorage
        await cleanup();
        await renderApp(tiles, VIEW, { router: fakeRouter(), firstVisit: true });
        await expect.element(page.getByRole('button', { name: 'Routing is off: lines are straight' })).toBeVisible();
    });

    test('Прокладка выключена', async () => {
        const { map, router } = await render(VIEW, fakeRouter(), 'hiking');
        await chooseActivity('Off: straight lines');
        await expect.element(page.getByRole('button', { name: 'Routing is off: lines are straight' })).toBeVisible();
        await newTrack(map, [A, B]);
        await expect.poll(() => legs(map)).toHaveLength(1);
        expect(router.calls).toHaveLength(0);
    });

    test('Движок загружается', async () => {
        const router = fakeRouter({ status: 'loading' });
        await render(VIEW, router, 'hiking');
        const loading = page.getByRole('button', { name: 'Routing: Hiking. BRouter engine is loading' });
        await expect.element(loading).toBeVisible();
        // the loading indicator is the wait thread, as for a route wait (spec route-editing, «Вид ожидания прокладки»)
        await expect.element(loading.getByTestId('route-thread')).toBeInTheDocument();
        router.setStatus('ready');
        // The engine is ready
        await expect.element(page.getByRole('button', { name: 'Routing: Hiking', exact: true })).toBeVisible();
    });

    test('Option applies to the next leg', async () => {
        const { map, router } = await render(VIEW, fakeRouter({ auto: true }), 'hiking');
        await page.getByRole('button', { name: /^Routing/ }).click();
        await page.getByRole('menuitemcheckbox', { name: 'Avoid climbs' }).click();
        await page.getByRole('menuitemcheckbox', { name: 'Allow steps' }).click();
        await page.getByRole('menuitem', { name: 'Max difficulty: T3' }).click();
        await page.getByRole('menuitemradio', { name: 'T5 · demanding alpine hiking' }).click();
        await expect.element(page.getByRole('menuitem', { name: /^Max difficulty/ })).not.toBeInTheDocument();
        await newTrack(map, [A, B]);
        await expect.poll(() => router.calls.length).toBeGreaterThan(0);
        expect(router.calls[0].activity.params).toEqual([
            ['SAC_scale_limit', 5],
            ['consider_elevation', 1],
            ['allow_steps', 0],
        ]);
        expect(JSON.parse(localStorage.getItem('nakarte-web:hiking-options') ?? '')).toEqual({
            sacLimit: 5,
            avoidClimbs: true,
            allowSteps: false,
        });
    });

    test('Options only for hiking', async () => {
        await render(VIEW, fakeRouter({ auto: true }), 'gravel');
        await page.getByRole('button', { name: /^Routing/ }).click();
        await expect.element(page.getByRole('menuitemradio', { name: 'Gravel bike' })).toBeChecked();
        await expect.element(page.getByRole('menuitemcheckbox', { name: 'Avoid climbs' })).not.toBeInTheDocument();
    });

    test('Движок в браузере не запустился', async () => {
        const router = fakeRouter({ status: 'failed' });
        await render(VIEW, router, 'hiking');
        // the button is red immediately, without a route and without opening the menu
        await expect.element(page.getByRole('button', { name: /^Routing/ })).toHaveAttribute('data-state', 'down');
        await page.getByRole('button', { name: /^Routing/ }).click();
        await expect
            .element(page.getByRole('menuitem', { name: 'BRouter is not running, start it with docker compose up -d' }))
            .toBeVisible();
        // opening the menu checks again that the router is alive: the button is red, the hint tells what to do
        await expect
            .element(page.getByRole('button', { name: /^Routing: Hiking\. BRouter/ }))
            .toHaveAttribute('data-state', 'down');
    });
});

describe('Действия с треком', () => {
    test('Новый трек', async () => {
        const { map } = await render(VIEW);
        await newTrack(map, [A, B]);
        await page.getByRole('button', { name: 'Done, finish editing' }).click();
        await backToMap();
        await expect.element(page.getByRole('button', { name: 'New track', exact: true }).last()).toBeVisible();
        await expect.poll(() => features(map, TRACK_LINES)).toHaveLength(1);
    });

    test('Добавить отрезок', async () => {
        const { map } = await render(`${VIEW}&nktk=${line('Walk', [A, B])}`);
        await page.getByRole('button', { name: 'Actions for Walk' }).click();
        await page.getByRole('menuitem', { name: 'Add segment' }).click();
        await click(map, C);
        await click(map, D);
        await page.getByRole('button', { name: 'Done, finish editing' }).click();
        await expect.poll(() => features(map, TRACK_LINES).map((f) => f.properties?.segment)).toEqual([0, 1]);
    });
});

// Spec route-editing, «Route numbers in the editor row»: the router is fake, the test gives the numbers of each leg
describe('Route numbers in the editor row', () => {
    const numbers = () => page.getByTestId('edit-stats').query()?.textContent ?? null;
    const length = () => page.getByTestId('edit-length');
    const FIRST = { ascent: 356, descent: 431, time: 8504 };
    const SECOND = { ascent: 244, descent: 0, time: 3600 };

    test('All legs are routed', async () => {
        const router = fakeRouter();
        const { map } = await render(VIEW, router, 'hiking');
        await newTrack(map, [A, B, C]);
        await expect.poll(() => router.calls).toHaveLength(2);
        router.calls[0].resolve(bend(A, B), FIRST);
        router.calls[1].resolve(bend(B, C), SECOND);
        await expect.poll(numbers).toBe(' · ↑ 600 m · ~3 h 20 min');
        await expect.element(length()).toBeVisible();
    });

    test('Name and numbers on a phone', async () => {
        const { innerWidth, innerHeight } = window;
        await page.viewport(390, 664);
        try {
            const router = fakeRouter();
            const { map } = await render(VIEW, router, 'hiking');
            await newTrack(map, [A, B, C]);
            await expect.poll(() => router.calls).toHaveLength(2);
            router.calls[0].resolve(bend(A, B), FIRST);
            router.calls[1].resolve(bend(B, C), SECOND);
            await expect.poll(numbers).toBe(' · ↑ 600 m · ~3 h 20 min');
            const line = length().element().parentElement;
            expect(line?.scrollWidth).toBeLessThanOrEqual(line?.clientWidth ?? 0);
            const top = (name: string) =>
                editPanel().getByRole('button', { name }).element().getBoundingClientRect().top;
            const tools = ['Undo', 'Redo', 'Discard track'].map(top);
            expect(new Set(tools).size).toBe(1);
            expect(tools[0]).toBeGreaterThanOrEqual(line?.getBoundingClientRect().bottom ?? 0);
        } finally {
            await page.viewport(innerWidth, innerHeight);
        }
    });

    test('Name and numbers on a computer', async () => {
        const { innerWidth, innerHeight } = window;
        await page.viewport(1024, 768);
        try {
            const router = fakeRouter();
            const { map } = await render(VIEW, router, 'hiking');
            await newTrack(map, [A, B, C]);
            await expect.poll(() => router.calls).toHaveLength(2);
            const undo = () => editPanel().getByRole('button', { name: 'Undo' }).element().getBoundingClientRect().left;
            const before = undo();
            router.calls[0].resolve(bend(A, B), { ascent: 5356, descent: 0, time: 87_600 });
            router.calls[1].resolve(bend(B, C), { ascent: 5356, descent: 0, time: 87_600 });
            await expect.poll(numbers).toBe(' · ↑ 10712 m · ~48 h 40 min');
            const line = length().element().parentElement;
            expect(line?.scrollWidth).toBeLessThanOrEqual(line?.clientWidth ?? 0);
            // the numbers of the router do not move the buttons
            expect(undo()).toBe(before);
            const name = 'A long name of a track '.repeat(8).trim();
            await page.getByRole('textbox', { name: 'Track name' }).fill(name);
            const layers = page.getByRole('button', { name: 'All layers' }).element().getBoundingClientRect();
            expect(editPanel().element().getBoundingClientRect().right).toBeLessThan(layers.left);
            expect(line?.scrollWidth).toBeLessThanOrEqual(line?.clientWidth ?? 0);
        } finally {
            await page.viewport(innerWidth, innerHeight);
        }
    });

    test('A leg in calculation', async () => {
        const router = fakeRouter();
        const { map } = await render(VIEW, router, 'hiking');
        await newTrack(map, [A, B, C]);
        await expect.poll(() => router.calls).toHaveLength(2);
        router.calls[0].resolve(bend(A, B), FIRST);
        await expect.poll(() => legs(map).filter((leg) => !leg.properties?.pending)).toHaveLength(1);
        // the numbers of one leg are not the numbers of the track
        expect(numbers()).toBeNull();
        router.calls[1].resolve(bend(B, C), SECOND);
        await expect.poll(numbers).toBe(' · ↑ 600 m · ~3 h 20 min');
    });

    test('A straight leg', async () => {
        const router = fakeRouter();
        const { map } = await render(VIEW, router, 'hiking');
        await newTrack(map, [A, B]);
        await expect.poll(() => router.calls).toHaveLength(1);
        router.calls[0].resolve(bend(A, B), FIRST);
        await expect.poll(numbers).toBe(' · ↑ 356 m · ~2 h 20 min');
        await editPanel()
            .getByRole('button', { name: /^Routing/ })
            .click();
        await page.getByRole('menuitemradio', { name: 'Off: straight lines', exact: true }).click();
        await click(map, C);
        await expect.poll(() => waypoints(map)).toHaveLength(3);
        expect(numbers()).toBeNull();
    });

    test('a response without numbers: the length only', async () => {
        const { map } = await render(VIEW, fakeRouter({ auto: true }), 'hiking');
        await newTrack(map, [A, B]);
        await expect.poll(() => legs(map).filter((leg) => !leg.properties?.pending)).toHaveLength(1);
        expect(numbers()).toBeNull();
    });
});

// Spec tracks, «Name of a new track»: the list of places is in the unit tests of editing.ts; here the name field of
// the editor and the places of the real map
