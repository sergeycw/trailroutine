import { describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '@/index.css';
import { click, editPanel, editTrack, features, legs, newTrack, routePage, waypoints } from '@/test/map-events';
import { AUTO_COLOR, openTracks } from '@/test/render-app';
import { A, B, C, line, render, VIEW } from '@/test/route-editor';
import { setupApp } from '@/test/setup-app';
import { TRACK_COLORS } from '@/tracks/model';
import { TRACK_LINES } from '@/tracks/style';

// The track in the panel of the route editor: discard, name, export menu, color. Test names are scenarios of the specs
// route-editing and tracks.

setupApp();

describe('Discard of a new track', () => {
    const discard = () => page.getByRole('button', { name: 'Discard track' });
    const tracksButton = (count: number) =>
        page.getByRole('button', { name: count ? `Tracks ${count}` : 'Tracks', exact: true });

    test('Discard and undo', async () => {
        const { map } = await render(VIEW);
        await newTrack(map, [A, B, C]);
        await discard().click();
        await expect.element(editPanel()).not.toBeInTheDocument();
        await expect.element(routePage()).not.toBeInTheDocument();
        await expect.element(tracksButton(0)).toBeVisible();
        await expect.poll(() => features(map, TRACK_LINES)).toHaveLength(0);
        await expect.element(page.getByText('Track deleted')).toBeVisible();
        await page.getByRole('button', { name: 'Undo' }).click();
        await expect.element(tracksButton(1)).toBeVisible();
        await expect.poll(() => features(map, TRACK_LINES)).toHaveLength(1);
    });

    test('Discard without a line', async () => {
        const { map } = await render(VIEW);
        await newTrack(map, [A]);
        await discard().click();
        await expect.element(editPanel()).not.toBeInTheDocument();
        await expect.element(tracksButton(0)).toBeVisible();
        expect(page.getByText('Track deleted').elements()).toHaveLength(0);
    });

    test('Edit of a finished track', async () => {
        const { map } = await render(VIEW);
        await newTrack(map, [A, C]);
        await page.getByRole('button', { name: 'Done, finish editing' }).click();
        await routePage().getByRole('button', { name: 'Edit', exact: true }).click();
        await expect.element(editPanel()).toBeVisible();
        expect(discard().elements()).toHaveLength(0);
    });
});

describe('Название трека в панели редактирования', () => {
    test('Переименовать в редакторе', async () => {
        const { map } = await render(`${VIEW}&nktk=${line('Walk', [A, C])}`);
        await editTrack(map, B);
        const name = editPanel().getByRole('textbox', { name: 'Track name' });
        await name.fill('Kazbek');
        await userEvent.keyboard('{Enter}');
        await expect.element(name).toHaveValue('Kazbek');
        await expect.element(editPanel()).toBeVisible();
        await page.getByRole('button', { name: 'Done, finish editing' }).click();
        await openTracks();
        await expect.element(page.getByRole('button', { name: 'Kazbek' })).toBeVisible();
    });

    test('Пустое название в редакторе', async () => {
        const { map } = await render(`${VIEW}&nktk=${line('Walk', [A, C])}`);
        await editTrack(map, B);
        const name = editPanel().getByRole('textbox', { name: 'Track name' });
        await name.fill('');
        // a focus loss acts as a map click, without the end of editing
        (name.element() as HTMLInputElement).blur();
        await expect.element(name).toHaveValue('Walk');
    });

    test('Escape в поле названия', async () => {
        const { map } = await render(`${VIEW}&nktk=${line('Walk', [A, C])}`);
        await editTrack(map, B);
        const name = editPanel().getByRole('textbox', { name: 'Track name' });
        await name.fill('Discarded');
        await userEvent.keyboard('{Escape}');
        await expect.element(name).toHaveValue('Walk');
        await expect.element(editPanel()).toBeVisible();
        await expect.poll(() => waypoints(map)).toHaveLength(2);
    });
});

describe('Меню «Save track»', () => {
    test('Экспорт из редактора', async () => {
        const saved: string[] = [];
        const blobs: Blob[] = [];
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
            saved.push(this.download);
        });
        const createObjectURL = URL.createObjectURL.bind(URL);
        vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
            blobs.push(blob as Blob);
            return createObjectURL(blob);
        });
        try {
            const { map } = await render(`${VIEW}&nktk=${line('Kazbek', [A, C])}`);
            await editTrack(map, B);
            await page.getByRole('button', { name: 'Save track' }).click();
            await page.getByRole('menuitem', { name: 'Save as GPX', exact: true }).click();
            // the test has no elevation API: the same GPX, no elevations (spec track-files, «GPX с высотами»)
            await expect.poll(() => saved).toEqual(['Kazbek.gpx']);
            // the file has the track line: a segment with points
            const gpx = await blobs[0].text();
            expect(gpx).toContain('<name>Kazbek</name>');
            expect(gpx.match(/<trkpt /gu)?.length).toBeGreaterThanOrEqual(2);
            await expect.element(editPanel()).toBeVisible();
        } finally {
            vi.restoreAllMocks();
        }
    });

    test('Пункты меню Save track', async () => {
        const { map } = await render(`${VIEW}&nktk=${line('Kazbek', [A, C])}`);
        await editTrack(map, B);
        await page.getByRole('button', { name: 'Save track' }).click();
        const menu = page.getByRole('menu');
        await expect.element(menu).toBeVisible();
        // GPX comes with elevations without a separate item, «Send to device» is removed (design trim-track-menus)
        expect(
            menu
                .getByRole('menuitem')
                .elements()
                .map((item) => item.textContent),
        ).toEqual(['Save as GPX', 'Save as KML']);
        await userEvent.keyboard('{Escape}');
        await expect.element(editPanel()).toBeVisible();
    });
});

describe('Цвет трека в панели редактирования', () => {
    test('Цвет нового трека', async () => {
        const { map } = await render(VIEW);
        await newTrack(map, [A, B]);
        await expect.poll(() => legs(map).map((leg) => leg.properties?.color)).toEqual([TRACK_COLORS[0]]);
        await editPanel().getByRole('button', { name: AUTO_COLOR }).click();
        await page.getByRole('button', { name: 'Color 3' }).click();
        await expect.poll(() => legs(map).map((leg) => leg.properties?.color)).toEqual([TRACK_COLORS[2]]);
        // drawing continues: the next click places a third point of the same color
        await expect.element(editPanel()).toHaveAttribute('data-drawing');
        await click(map, C);
        await expect.poll(() => waypoints(map)).toHaveLength(3);
        await expect
            .poll(() => legs(map).map((leg) => leg.properties?.color))
            .toEqual([TRACK_COLORS[2], TRACK_COLORS[2]]);
        await page.getByRole('button', { name: 'Done, finish editing' }).click();
        await openTracks();
        await expect
            .poll(() =>
                page
                    .getByRole('button', { name: AUTO_COLOR })
                    .element()
                    .querySelector('[data-color]')
                    ?.getAttribute('data-color'),
            )
            .toBe('2');
    });

    test('Свой цвет во время правки', async () => {
        const { map } = await render(VIEW);
        await newTrack(map, [A, B]);
        await editPanel().getByRole('button', { name: AUTO_COLOR }).click();
        await page.getByRole('textbox', { name: 'Hex color' }).fill('#14b8a6');
        await userEvent.keyboard('{Enter}');
        await expect.poll(() => legs(map).map((leg) => leg.properties?.color)).toEqual(['#14b8a6']);
        await expect.poll(() => waypoints(map)).toHaveLength(2);
        await expect.element(editPanel()).toHaveAttribute('data-drawing');
    });

    test('Escape, закрывающий палитру, рисование не заканчивает', async () => {
        const { map } = await render(VIEW);
        await newTrack(map, [A]);
        await editPanel().getByRole('button', { name: 'Color of New track' }).click();
        await expect.element(page.getByRole('button', { name: 'Color 3' })).toBeVisible();
        await userEvent.keyboard('{Escape}');
        await expect.element(page.getByRole('button', { name: 'Color 3' })).not.toBeInTheDocument();
        await expect.element(editPanel()).toHaveAttribute('data-drawing');
        await click(map, B);
        await expect.poll(() => waypoints(map)).toHaveLength(2);
    });
});
