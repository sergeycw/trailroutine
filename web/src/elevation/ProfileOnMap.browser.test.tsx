import type { Map as MaplibreMap } from 'maplibre-gl';
import { describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import '@/index.css';
import {
    climbApi,
    openTrackProfile,
    profilePanel,
    render,
    SOUTH,
    stat,
    trackLink,
    trackMenu,
    VIEW,
} from '@/test/elevation-profile';
import { chooseFromMenu, drag, features, fire, idle, menuItems, newTrack, P, rightClick } from '@/test/map-events';
import { setupApp } from '@/test/setup-app';
import { PROFILE_SELECTION } from './style';

// The graph of the elevation profile and the map: cursor, selection, fingers, edits of the track. The test titles are
// the scenarios of the specs tracks and route-editing.

setupApp();

// the graph point at a fraction of the width: screen coordinates for synthetic pointer events
function graphAt(fraction: number) {
    const rect = page.getByTestId('profile-graph').element().getBoundingClientRect();
    return { clientX: Math.round(rect.left + (rect.width - 1) * fraction), clientY: Math.round(rect.top + 20) };
}

function pointer(type: string, fraction: number, init: PointerEventInit = {}) {
    page.getByTestId('profile-graph')
        .element()
        .dispatchEvent(
            new PointerEvent(type, {
                bubbles: true,
                cancelable: true,
                pointerType: 'mouse',
                pointerId: 1,
                button: 0,
                buttons: type === 'pointerup' ? 0 : 1,
                ...graphAt(fraction),
                ...init,
            }),
        );
}

const cursorLabel = () => page.getByTestId('profile-cursor-label').element().textContent ?? '';

// the center of the cursor marker on the map, in map coordinates
function markerAt(map: MaplibreMap) {
    const rect = page.getByTestId('profile-marker').element().getBoundingClientRect();
    const container = map.getCanvasContainer().getBoundingClientRect();
    return map.unproject([rect.left + rect.width / 2 - container.left, rect.top + rect.height / 2 - container.top]);
}

// a finger on the graph: a touch pointer event at a fraction of the width of the graph frame (the scroller), so the
// fingers stay in place on the screen while the graph grows with the zoom
function finger(type: string, id: number, fraction: number) {
    const frame = page.getByTestId('profile-graph').element().parentElement as HTMLElement;
    const rect = frame.getBoundingClientRect();
    page.getByTestId('profile-graph')
        .element()
        .dispatchEvent(
            new PointerEvent(type, {
                bubbles: true,
                cancelable: true,
                pointerType: 'touch',
                pointerId: id,
                isPrimary: id === 1,
                clientX: rect.left + (rect.width - 1) * fraction,
                clientY: rect.top + 20,
            }),
        );
}

describe('Курсор профиля и карта', () => {
    test('Курсор на графике', async () => {
        const { map } = await render(trackLink('Walk', [SOUTH]));
        await openTrackProfile('Walk');
        pointer('pointermove', 0.5);
        await expect.element(page.getByTestId('profile-marker')).toBeVisible();
        expect(cursorLabel()).toContain('0.50 km');
        expect(cursorLabel()).toContain('845 m');
        const at = markerAt(map);
        expect(at.lat).toBeCloseTo(41.6845, 3);
        expect(at.lng).toBeCloseTo(44.78, 3);
        // React builds onPointerLeave from pointerout with a relatedTarget outside
        pointer('pointerout', 0.5, { relatedTarget: document.body });
        await expect.poll(() => page.getByTestId('profile-marker').query()).toBeNull();
    });

    test('Курсор над линией', async () => {
        const { map } = await render(trackLink('Walk', [SOUTH]));
        await openTrackProfile('Walk');
        await idle(map);
        fire(map, 'mousemove', SOUTH[1]);
        await expect.element(page.getByTestId('profile-cursor')).toBeVisible();
        expect(cursorLabel()).toContain('1.00 km');
        const graph = page.getByTestId('profile-graph').element().getBoundingClientRect();
        const cursor = page.getByTestId('profile-cursor').element().getBoundingClientRect();
        expect(graph.right - cursor.left).toBeLessThan(4);
        // the mouse moved away from the line, so there is no cursor
        fire(map, 'mousemove', P(41.684, 44.79));
        await expect.poll(() => page.getByTestId('profile-cursor').query()).toBeNull();
        // the line of a hidden track is not visible, so a hover on its place does not set the cursor
        await page.getByRole('checkbox', { name: 'Show Walk' }).click();
        await idle(map);
        fire(map, 'mousemove', SOUTH[1]);
        await new Promise((resolve) => setTimeout(resolve, 200));
        expect(page.getByTestId('profile-cursor').query()).toBeNull();
    });

    test('Выделение участка', async () => {
        const { map } = await render(trackLink('Walk', [SOUTH]));
        await openTrackProfile('Walk');
        pointer('pointerdown', 0.25);
        pointer('pointermove', 0.4);
        pointer('pointermove', 0.5);
        pointer('pointerup', 0.5);
        await expect.element(profilePanel().getByText('Selection')).toBeVisible();
        expect(stat('distance')).toBe('0.25 km');
        // 0.25 km of a climb of 90 m per 1 km: 22.5 m; the selection points are the nearest sample points
        expect(stat('ascent')).toMatch(/^2[23] m$/);
        await expect.poll(() => features(map, PROFILE_SELECTION).length).toBe(1);
        // the graph outside the selection is dimmed: on the left and on the right of the section
        expect(page.getByTestId('profile-dim').elements()).toHaveLength(2);
        // a click without a move removes the selection
        pointer('pointerdown', 0.7);
        pointer('pointerup', 0.7);
        await expect.poll(() => stat('distance')).toBe('1.00 km');
        await expect.poll(() => features(map, PROFILE_SELECTION).length).toBe(0);
    });

    test('Уклон у курсора', async () => {
        await render(trackLink('Walk', [SOUTH]), climbApi());
        await openTrackProfile('Walk');
        pointer('pointermove', 0.1);
        await expect.element(page.getByTestId('profile-cursor-label')).toBeVisible();
        expect(cursorLabel()).toMatch(/km0%$/u);
        pointer('pointermove', 0.9);
        await expect.poll(cursorLabel).toMatch(/km↑ 20%$/u);
    });

    test('двойной клик переводит карту в точку графика', async () => {
        const { map } = await render(trackLink('Walk', [SOUTH]));
        await openTrackProfile('Walk');
        const zoom = map.getZoom();
        page.getByTestId('profile-graph')
            .element()
            .dispatchEvent(new MouseEvent('dblclick', { bubbles: true, ...graphAt(0) }));
        await expect.poll(() => map.getCenter().lat).toBeCloseTo(41.68, 4);
        expect(map.getCenter().lng).toBeCloseTo(44.78, 4);
        expect(map.getZoom()).toBeCloseTo(zoom, 6);
    });
});

describe('Finger gestures on the elevation profile', () => {
    test('Finger cursor', async () => {
        await render(trackLink('Walk', [SOUTH]));
        await openTrackProfile('Walk');
        finger('pointerdown', 1, 0.25);
        finger('pointermove', 1, 0.4);
        finger('pointermove', 1, 0.5);
        await expect.poll(cursorLabel).toContain('0.50 km');
        // the finger stays on the graph longer than a long press after the move: still no selection
        await new Promise((resolve) => setTimeout(resolve, 600));
        expect(profilePanel().getByText('Selection').query()).toBeNull();
        finger('pointerup', 1, 0.5);
        expect(stat('distance')).toBe('1.00 km');
    });

    test('Selection with a long press', async () => {
        const { map } = await render(trackLink('Walk', [SOUTH]));
        await openTrackProfile('Walk');
        finger('pointerdown', 1, 0.25);
        // the long press: the panel shows the selection before the move
        await expect.element(profilePanel().getByText('Selection')).toBeVisible();
        finger('pointermove', 1, 0.4);
        finger('pointermove', 1, 0.5);
        finger('pointerup', 1, 0.5);
        await expect.poll(() => stat('distance')).toBe('0.25 km');
        await expect.poll(() => features(map, PROFILE_SELECTION).length).toBe(1);
        // a tap removes the selection
        finger('pointerdown', 1, 0.7);
        finger('pointerup', 1, 0.7);
        await expect.poll(() => stat('distance')).toBe('1.00 km');
        expect(profilePanel().getByText('Selection').query()).toBeNull();
    });

    test('Two-finger zoom', async () => {
        await render(trackLink('Walk', [SOUTH]));
        await openTrackProfile('Walk');
        const graph = page.getByTestId('profile-graph').element();
        const scroller = graph.parentElement as HTMLElement;
        const before = graph.getBoundingClientRect().width;
        finger('pointerdown', 1, 0.4);
        finger('pointerdown', 2, 0.6);
        finger('pointermove', 1, 0.3);
        finger('pointermove', 2, 0.7);
        await expect.poll(() => graph.getBoundingClientRect().width).toBeCloseTo(before * 2, -1);
        // the middle of the graph stays in the middle of the frame, between the fingers
        expect(scroller.scrollLeft + scroller.clientWidth / 2).toBeCloseTo(graph.getBoundingClientRect().width / 2, -1);
        // a move of both fingers scrolls the graph
        const scroll = scroller.scrollLeft;
        finger('pointermove', 1, 0.2);
        finger('pointermove', 2, 0.6);
        await expect.poll(() => scroller.scrollLeft).toBeCloseTo(scroll + scroller.clientWidth * 0.1, -1);
        finger('pointerup', 1, 0.2);
        // the finger that stays after the pinch does not remove the selection and does not start one
        finger('pointerup', 2, 0.6);
        await new Promise((resolve) => setTimeout(resolve, 600));
        expect(profilePanel().getByText('Selection').query()).toBeNull();
    });
});

describe('Профиль следует за треком', () => {
    test('Правка во время профиля', async () => {
        const { map, api, router } = await render(VIEW);
        const a = P(41.69, 44.775);
        const b = P(41.692, 44.785);
        await newTrack(map, [a, b]);
        await expect.poll(() => router.calls.length).toBe(1);
        await rightClick(map, b);
        expect(await menuItems()).toContain('Show elevation profile for segment');
        await chooseFromMenu('Show elevation profile for segment');
        await expect.poll(() => api.requests.length).toBe(1);
        // a drag of a point: the router routes a new segment, and the profile builds again with one request after
        // the pause
        await drag(map, b, P(41.695, 44.785));
        await expect.poll(() => router.calls.length).toBe(2);
        await expect.poll(() => api.requests.length, { timeout: 3000 }).toBe(2);
        expect(api.requests[1]).toContain('41.695000');
        await new Promise((resolve) => setTimeout(resolve, 1500));
        expect(api.requests).toHaveLength(2);
    });

    test('Удаление трека', async () => {
        await render(trackLink('Walk', [SOUTH]));
        await openTrackProfile('Walk');
        await trackMenu('Walk', 'Delete');
        await expect.poll(() => profilePanel().query()).toBeNull();
    });
});
