import { describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import '@/index.css';
import { fakeRouter } from '@/test/fake-router';
import { backToMap, click, editPanel, fire, idle, legs, near, newTrack, waypoints } from '@/test/map-events';
import { reduceMotion, tracksButton } from '@/test/render-app';
import { A, B, badge, C, D, pendingLeg, render, VIEW } from '@/test/route-editor';
import { setupApp } from '@/test/setup-app';
import { RoutingError } from './brouter';

// What the route editor shows while the router works and after its error. Test names are scenarios of the specs routing
// and route-editing.

setupApp();

describe('Ошибка прокладки', () => {
    test('Нет маршрута', async () => {
        const { map, router } = await render(VIEW, fakeRouter(), 'hiking');
        await newTrack(map, [A, B]);
        router.live()[0].reject(new RoutingError('no route found'));
        // a marked straight line between the waypoints, a notice with the reason, no wait badge at the pointer
        await expect.element(page.getByText('Routing failed: no route found')).toBeVisible();
        await expect.poll(() => legs(map).map((f) => f.properties?.unrouted)).toEqual([true]);
        await expect.element(badge()).not.toBeInTheDocument();
        await expect.element(pendingLeg()).not.toBeInTheDocument();
    });
});

describe('Бейдж ожидания у указателя', () => {
    test('Указатель ушёл с карты', async () => {
        const { map } = await render(VIEW, fakeRouter(), 'hiking');
        await newTrack(map, [A, B]);
        await expect.element(badge()).toBeInTheDocument();
        map.getCanvas().dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' }));
        await expect.element(badge()).not.toBeInTheDocument();
        fire(map, 'mousemove', C);
        await expect.element(badge()).toBeInTheDocument();
        // the badge is to the right of and below the tip
        const canvas = map.getCanvas().getBoundingClientRect();
        const point = map.project([C.lng, C.lat]);
        const box = badge().element().getBoundingClientRect();
        expect(box.left - (canvas.left + point.x)).toBeGreaterThan(0);
        expect(box.top - (canvas.top + point.y)).toBeGreaterThan(0);
        // the badge is still there and follows the pointer
        fire(map, 'mousemove', D);
        const to = map.project([D.lng, D.lat]);
        const moved = badge().element().getBoundingClientRect();
        expect(moved.left - box.left).toBeCloseTo(to.x - point.x, 0);
        expect(moved.top - box.top).toBeCloseTo(to.y - point.y, 0);
    });

    test('Клик сквозь бейдж', async () => {
        const { map } = await render(VIEW, fakeRouter(), 'hiking');
        await newTrack(map, [A, B]);
        await expect.element(badge()).toBeInTheDocument();
        // a badge press hits the canvas: the synthetic click below goes straight to the canvas and does not check this
        const box = badge().element().getBoundingClientRect();
        expect(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)).toBe(map.getCanvas());
        await click(map, C);
        await expect.poll(() => waypoints(map)).toHaveLength(3);
        expect(near(waypoints(map)[2], C)).toBe(true);
    });

    test('Касание без бейджа', async () => {
        const { map } = await render(VIEW, fakeRouter(), 'hiking');
        await page.getByRole('button', { name: 'New track' }).first().click();
        // a touch: a pointer of type touch, then compatibility mouse events: mousemove without a mouse pointermove
        // (fire would add it), and the badge must not appear on it
        for (const point of [A, B]) {
            await idle(map);
            const rect = map.getCanvas().getBoundingClientRect();
            const at = map.project([point.lng, point.lat]);
            const client = { bubbles: true, clientX: rect.left + at.x, clientY: rect.top + at.y };
            map.getCanvas().dispatchEvent(new PointerEvent('pointerdown', { ...client, pointerType: 'touch' }));
            map.getCanvas().dispatchEvent(new MouseEvent('mousemove', client));
            fire(map, 'mousedown', point);
            fire(map, 'mouseup', point);
            fire(map, 'click', point);
        }
        await expect.poll(() => waypoints(map)).toHaveLength(2);
        expect(page.getByTestId('routing-badge').query()).toBeNull();
    });
});

describe('Ожидание прокладки в верхней строке', () => {
    // in the editor row: the open track list under it shows its own routing button
    const routingButton = () => editPanel().getByRole('button', { name: /^Routing/ });

    test('Ожидание в строке редактора', async () => {
        const { map, router } = await render(VIEW, fakeRouter(), 'hiking');
        await newTrack(map, [A, B]);
        await expect.element(routingButton()).toHaveAttribute('aria-busy', 'true');
        await expect.element(routingButton()).toHaveAttribute('aria-label', 'Routing: Hiking. Calculating route');
        router.live()[0].resolve([]);
        await expect.element(routingButton()).not.toHaveAttribute('aria-busy');
        await expect.element(routingButton()).toHaveAttribute('aria-label', 'Routing: Hiking');
    });

    test('Ожидание, пока движок загружается', async () => {
        const { map } = await render(VIEW, fakeRouter({ status: 'loading' }), 'hiking');
        await newTrack(map, [A, B]);
        await expect.element(routingButton()).toHaveAttribute('aria-busy', 'true');
        await expect
            .element(routingButton())
            .toHaveAttribute('aria-label', 'Routing: Hiking. BRouter engine is loading');
    });

    test('Engine loads during an edit', async () => {
        const router = fakeRouter({ status: 'loading' });
        const { map } = await render(VIEW, router, 'hiking');
        await newTrack(map, [A]);
        await expect
            .element(page.getByRole('status'))
            .toHaveTextContent('Loading routing… The first route takes a few seconds');
        router.setStatus('ready');
        await expect.element(page.getByTestId('engine-loading-hint')).not.toBeInTheDocument();
    });

    test('Routing is off while the engine loads', async () => {
        const { map } = await render(VIEW, fakeRouter({ status: 'loading' }));
        await newTrack(map, [A]);
        await expect.element(editPanel()).toBeVisible();
        await expect.element(page.getByTestId('engine-loading-hint')).not.toBeInTheDocument();
    });

    test('Прокладку выключили во время ожидания', async () => {
        const { map, router } = await render(VIEW, fakeRouter(), 'hiking');
        await newTrack(map, [A, B]);
        await routingButton().click();
        await page.getByRole('menuitemradio', { name: 'Off: straight lines' }).click();
        await expect.element(routingButton()).toHaveAttribute('aria-label', 'Routing is off. Calculating route');
        await expect.element(routingButton()).toHaveAttribute('aria-busy', 'true');
        router.live()[0].resolve([]);
        await expect.element(routingButton()).toHaveAttribute('aria-label', 'Routing is off: lines are straight');
    });

    test('Ожидание после конца правки', async () => {
        const { map } = await render(VIEW, fakeRouter(), 'hiking');
        await newTrack(map, [A, B]);
        await page.getByRole('button', { name: 'Done, finish editing' }).click();
        await backToMap();
        await expect.element(tracksButton()).toHaveAttribute('aria-busy', 'true');
        await expect.element(tracksButton()).toHaveAttribute('aria-description', 'Calculating route');
    });

    test('Ответ снимает ожидание', async () => {
        const { map, router } = await render(VIEW, fakeRouter(), 'hiking');
        await newTrack(map, [A, B]);
        await page.getByRole('button', { name: 'Done, finish editing' }).click();
        await backToMap();
        await expect.element(tracksButton()).toHaveAttribute('aria-busy', 'true');
        router.live()[0].resolve([]);
        await expect.element(tracksButton()).not.toHaveAttribute('aria-busy');
        await expect.element(tracksButton()).not.toHaveAttribute('aria-description');
    });

    test('Ошибка снимает ожидание', async () => {
        const { map, router } = await render(VIEW, fakeRouter(), 'hiking');
        await newTrack(map, [A, B]);
        await expect.element(routingButton()).toHaveAttribute('aria-busy', 'true');
        router.live()[0].reject(new RoutingError('no route found'));
        await expect.element(routingButton()).not.toHaveAttribute('aria-busy');
        await expect.element(routingButton()).toHaveAttribute('aria-label', 'Routing: Hiking');
    });
});

describe('Вид ожидания прокладки', () => {
    const routingButton = () => editPanel().getByRole('button', { name: /^Routing/ });
    const thread = () => routingButton().getByTestId('route-thread');
    const stroke = () => {
        const path = thread().element().querySelector('path');
        if (!path) {
            throw new Error('нет нитки');
        }
        return getComputedStyle(path);
    };

    test('Нитка на кнопке прокладки', async () => {
        const { map, router } = await render(VIEW, fakeRouter(), 'hiking');
        await reduceMotion(false);
        await newTrack(map, [A, B]);
        await expect.element(thread()).toBeInTheDocument();
        expect(routingButton().element().querySelector('.animate-spin')).toBeNull();
        expect(stroke().animationName).toBe('route-thread');
        // after the end of the edit and the return to the map, on Tracks
        await page.getByRole('button', { name: 'Done, finish editing' }).click();
        await backToMap();
        await expect.element(tracksButton().getByTestId('route-thread')).toBeInTheDocument();
        router.live()[0].resolve([]);
        await expect.element(tracksButton().getByTestId('route-thread')).not.toBeInTheDocument();
    });

    test('Меньше движения', async () => {
        // `renderApp` sets the reduced motion
        const { map } = await render(VIEW, fakeRouter(), 'hiking');
        await newTrack(map, [A, B]);
        await expect.element(thread()).toBeInTheDocument();
        // the thread stays whole: no animation, the stroke is on the visible part, on the button and on the badge
        expect(stroke().animationName).toBe('none');
        expect(stroke().strokeDashoffset).toBe('-270px');
        const onBadge = badge().element().querySelector('path');
        expect(onBadge && getComputedStyle(onBadge).animationName).toBe('none');
        // the dots of the waiting leg stand
        const dots = pendingLeg().element().querySelector('line');
        expect(dots && getComputedStyle(dots).animationName).toBe('none');
    });
});
