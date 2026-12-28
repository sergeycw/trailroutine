import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import '@/index.css';
import { P, routePage } from '@/test/map-events';
import { renderApp } from '@/test/render-app';
import { type FixtureTiles, fixtureTiles } from '@/test/tiles';
import { saveNktk } from '@/tracks/nktk';

// Spec web-client, «Corners inside menus, popovers and dialogs». Test names are scenarios of the spec.

let tiles: FixtureTiles;

beforeEach(() => {
    localStorage.clear();
    tiles = fixtureTiles();
});

afterEach(async () => {
    await cleanup();
    expect(tiles.external, 'requests to other hosts').toEqual([]);
});

const px = (value: string) => Number.parseFloat(value);

function corners(outer: Element, inner: Element) {
    const box = getComputedStyle(outer);
    return {
        outer: px(box.borderTopLeftRadius),
        padding: px(box.paddingLeft),
        inner: px(getComputedStyle(inner).borderTopLeftRadius),
    };
}

const closest = (element: Element, selector: string) => {
    const found = element.closest(selector);
    if (!found) throw new Error(`no ${selector}`);
    return found;
};

describe('Corners inside menus, popovers and dialogs', () => {
    test('Field in a popover', async () => {
        await renderApp(tiles);
        await page.getByRole('button', { name: 'All layers' }).click();
        const field = page.getByLabelText('Find a layer');
        await expect.element(field).toBeVisible();
        const popover = closest(field.element(), '[data-slot="popover-content"]');
        // the inner corner has the same center as the outer corner: 20 - 8 = 12
        expect(corners(popover, field.element())).toEqual({ outer: 20, padding: 8, inner: 12 });
    });

    test('Item in a menu', async () => {
        const track = saveNktk({ name: 'Climb', segments: [[P(41.69, 44.775), P(41.699, 44.775)]], points: [] });
        await renderApp(tiles, `#m=14/41.695/44.785&l=O&nktk=${track}`, { routePage: true, tracksOpen: false });
        await routePage().getByRole('button', { name: 'More' }).click();
        const item = page.getByRole('menuitem', { name: 'Rename' });
        await expect.element(item).toBeVisible();
        const menu = closest(item.element(), '[data-slot="dropdown-menu-content"]');
        expect(corners(menu, item.element())).toEqual({ outer: 20, padding: 8, inner: 12 });
    });

    test('Field in a dialog', async () => {
        await renderApp(tiles);
        await page.getByRole('button', { name: 'All layers' }).click();
        await page.getByText('Add custom layer').click();
        const field = page.getByLabelText('Layer name');
        await expect.element(field).toBeVisible();
        const dialog = closest(field.element(), '[data-slot="dialog-content"]');
        expect(corners(dialog, field.element())).toEqual({ outer: 28, padding: 16, inner: 12 });
    });
});
