import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '@/index.css';
import { cardOf } from '@/test/map-events';
import { renderApp, tracksButton } from '@/test/render-app';
import { setupApp, tiles } from '@/test/setup-app';
import { lines, listMenu, points, rows, track } from '@/test/track-list';
import { saveNktk } from './nktk';

// The track list in App on a real map: the panel, the menus of a track and of the list, undo. Test names are scenarios
// of the spec tracks.

setupApp();

// 1° along the equator is 111 194.93 m (R = 6 371 000 m): two segments with a total length of ≈ 12 345 m
const LNG_FOR_METERS = (meters: number) => meters / ((6371000 * Math.PI) / 180);

const TWO_SEGMENTS = saveNktk({
    name: 'Equator',
    segments: [
        [
            { lat: 0, lng: 0 },
            { lat: 0, lng: LNG_FOR_METERS(6000) },
        ],
        [
            { lat: 0, lng: 1 },
            { lat: 0, lng: 1 + LNG_FOR_METERS(6345) },
        ],
    ],
    points: [{ lat: 0, lng: 0.01, name: 'Start' }],
});

async function trackMenu(name: string, item: string) {
    await page.getByRole('button', { name: `Actions for ${name}` }).click();
    await page.getByRole('menuitem', { name: item }).click();
}

describe('Список треков поверх карты', () => {
    test('Трек в списке', async () => {
        const { map } = await renderApp(tiles, `#m=5/0/0&l=O&nktk=${TWO_SEGMENTS}`);
        await expect.element(rows()).toHaveLength(1);
        const row = rows().first();
        await expect.element(row.getByRole('button', { name: 'Equator' })).toBeVisible();
        await expect.element(row.getByTestId('track-length')).toHaveTextContent('12.3 km');
        await expect.element(row.getByRole('checkbox', { name: 'Show Equator' })).toBeChecked();
        // one feature for each segment
        await expect.poll(() => lines(map)).toHaveLength(2);
    });

    test('Показать трек целиком', async () => {
        const { map } = await renderApp(tiles, `#m=8/0/100&l=O&nktk=${track('Far')}`);
        await expect.element(rows()).toHaveLength(1);
        await page.getByRole('button', { name: 'Far' }).click();
        await expect
            .poll(() => {
                const bounds = map.getBounds();
                return bounds.contains([44.8, 41.69]) && bounds.contains([44.81, 41.7]);
            })
            .toBe(true);
    });

    test('Список по кнопке', async () => {
        const { map } = await renderApp(tiles, `#l=O&nktk=${track('A')}`, { tracksOpen: false });
        const button = tracksButton();
        await expect.element(button).toHaveAccessibleName('Tracks 1');
        await expect.element(button).toHaveAttribute('aria-expanded', 'false');
        await expect.element(page.getByRole('list', { name: 'Tracks' })).not.toBeInTheDocument();
        await button.click();
        await expect.element(rows()).toHaveLength(1);
        await expect.element(button).toHaveAttribute('aria-expanded', 'true');
        await button.click();
        await expect.element(page.getByRole('list', { name: 'Tracks' })).not.toBeInTheDocument();
        await expect.element(button).toHaveAttribute('aria-expanded', 'false');
        await expect.poll(() => lines(map)).toHaveLength(1);
    });

    test('Close the list with the cross', async () => {
        const { map } = await renderApp(tiles, `#l=O&nktk=${track('A')}`);
        await expect.element(rows()).toHaveLength(1);
        await page.getByRole('button', { name: 'Close list' }).click();
        await expect.element(page.getByRole('list', { name: 'Tracks' })).not.toBeInTheDocument();
        await expect.element(tracksButton()).toHaveAttribute('aria-expanded', 'false');
        await expect.poll(() => lines(map)).toHaveLength(1);
    });

    test('The list stays while the user works with the map', async () => {
        const { map } = await renderApp(tiles, `#l=O&nktk=${track('A')}`);
        await expect.element(rows()).toHaveLength(1);
        for (const pointerType of ['mouse', 'touch']) {
            map.getCanvas().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType }));
        }
        await rows().first().getByRole('checkbox').click();
        await expect.poll(() => lines(map)).toHaveLength(0);
        await expect.element(rows()).toHaveLength(1);
        await expect.element(tracksButton()).toHaveAttribute('aria-expanded', 'true');
    });

    test('The list comes back after an edit', async () => {
        await renderApp(tiles, `#l=O&nktk=${track('A')}`);
        await page.getByTestId('track-card').getByRole('button', { name: 'Edit' }).click();
        await expect.element(page.getByTestId('edit-panel')).toBeVisible();
        await expect.element(page.getByTestId('track-list')).not.toBeInTheDocument();
        await page.getByRole('button', { name: 'Done, finish editing' }).click();
        await expect.element(rows()).toHaveLength(1);
        // the card is under the list: the rows do not move when the card opens
        const list = page.getByTestId('track-list').element().getBoundingClientRect();
        const card = page.getByTestId('track-card').element().getBoundingClientRect();
        expect(card.top).toBeGreaterThanOrEqual(list.bottom);
    });
});

describe('Действия с треком', () => {
    test('Переименовать', async () => {
        await renderApp(tiles, `#l=O&nktk=${track('Old name')}`);
        await trackMenu('Old name', 'Rename');
        const input = page.getByRole('textbox', { name: 'Track name' });
        await input.fill('New name');
        await page.getByRole('button', { name: 'Save' }).click();
        await expect.element(page.getByRole('button', { name: 'New name' })).toBeVisible();
        // an empty name does not change the track
        await trackMenu('New name', 'Rename');
        await input.fill('  ');
        await page.getByRole('button', { name: 'Save' }).click();
        await expect.element(page.getByRole('button', { name: 'New name' })).toBeVisible();
    });

    test('Развернуть', async () => {
        const { map } = await renderApp(tiles, `#m=12/41.69/44.8&l=O&nktk=${track('A')}`);
        await expect.poll(() => lines(map)).toHaveLength(1);
        const before = lines(map)[0].geometry.coordinates;
        const length = rows().first().getByTestId('track-length');
        const lengthBefore = length.element().textContent;
        await trackMenu('A', 'Reverse');
        await expect.poll(() => lines(map)[0].geometry.coordinates).toEqual([...before].reverse());
        expect(length.element().textContent).toBe(lengthBefore);
    });

    test('Дублировать', async () => {
        const { map } = await renderApp(tiles, `#m=12/41.69/44.8&l=O&nktk=${track('A')}`);
        await trackMenu('A', 'Duplicate');
        await expect.element(rows()).toHaveLength(2);
        await expect
            .poll(() => lines(map).map((feature) => feature.geometry.coordinates))
            .toSatisfy((all: unknown[]) => JSON.stringify(all[0]) === JSON.stringify(all[1]));
    });

    test('Удалить', async () => {
        await renderApp(tiles, `#l=O&nktk=${track('A')}/${track('B')}`);
        await trackMenu('A', 'Delete');
        await expect.element(rows()).toHaveLength(1);
        await expect.element(page.getByRole('button', { name: 'B' })).toBeVisible();
    });
});

describe('Undo of a track removal', () => {
    const undo = () => page.getByRole('button', { name: 'Undo' });

    test('Undo of one track', async () => {
        const { map } = await renderApp(tiles, `#m=12/41.69/44.8&l=O&nktk=${track('A')}/${track('B')}`);
        await expect.poll(() => lines(map)).toHaveLength(2);
        await trackMenu('A', 'Delete');
        await expect.element(rows()).toHaveLength(1);
        await expect.element(page.getByText('Track deleted')).toBeVisible();
        await undo().click();
        // the track is back at its place in the list and on the map, the notice is closed
        await expect.element(rows()).toHaveLength(2);
        await expect.element(rows().first().getByRole('button', { name: 'A', exact: true })).toBeVisible();
        await expect.poll(() => lines(map)).toHaveLength(2);
        await expect.element(page.getByText('Track deleted')).not.toBeInTheDocument();
    });

    test('Undo of all tracks', async () => {
        await renderApp(tiles, `#l=O&nktk=${track('A')}/${track('B')}/${track('C')}`);
        await expect.element(rows()).toHaveLength(3);
        await listMenu('Delete all tracks');
        await expect.element(page.getByRole('list', { name: 'Tracks' })).not.toBeInTheDocument();
        await expect.element(page.getByText('3 tracks deleted')).toBeVisible();
        await undo().click();
        await expect.element(rows()).toHaveLength(3);
    });

    test('Delete is the last item', async () => {
        await renderApp(tiles, `#l=O&nktk=${track('A')}`);
        await page.getByRole('button', { name: 'Actions for A' }).click();
        const items = page.getByRole('menu').getByRole('menuitem');
        await expect.element(items.last()).toHaveAttribute('data-variant', 'destructive');
        expect(items.last().element().textContent).toBe('Delete');
    });
});

describe('Действия со списком', () => {
    test('Удалить скрытые', async () => {
        await renderApp(tiles, `#l=O&nktk=${track('A')}/${track('B', { hidden: true })}/${track('C')}`);
        await expect.element(rows()).toHaveLength(3);
        await listMenu('Delete hidden tracks');
        await expect.element(rows()).toHaveLength(2);
        await listMenu('Delete all tracks');
        await expect.element(page.getByRole('list', { name: 'Tracks' })).not.toBeInTheDocument();
    });

    test('Новый трек из видимых', async () => {
        const { map } = await renderApp(
            tiles,
            `#m=12/41.69/44.8&l=O&nktk=${track('A', { points: [{ lat: 41.69, lng: 44.8, name: 'P' }] })}/${track('B')}/${track('C', { hidden: true })}`,
        );
        await listMenu('Create new track from all visible tracks');
        await expect.element(rows()).toHaveLength(4);
        // A, B and the two segments of the new track
        await expect.poll(() => lines(map)).toHaveLength(4);
        await expect.poll(() => points(map)).toHaveLength(2);
    });

    // the New track button is in the top row, and the list has no link field (design search-track-links): the new
    // track always gets the name "New track", the old client took the name from that field (design polish-web-ui,
    // «Макет 4a»)
    test('новый трек: New track и сразу рисование', async () => {
        await renderApp(tiles, '#l=O');
        await page.getByRole('button', { name: 'New track' }).click();
        await expect.element(page.getByTestId('edit-panel')).toHaveAttribute('data-drawing');
        // the open list hides while the line is drawn
        await expect.element(page.getByTestId('track-list')).not.toBeInTheDocument();
    });
});

describe('Вид ожидания прокладки', () => {
    test('Загрузка треков по ссылке', async () => {
        let release!: () => void;
        const released = new Promise<void>((resolve) => {
            release = resolve;
        });
        const gpx = '<gpx><trk><trkseg><trkpt lat="1" lon="2"/><trkpt lat="3" lon="4"/></trkseg></trk></gpx>';
        await renderApp(tiles, '#l=O', {
            fetch: async () => {
                await released;
                return new Response(gpx);
            },
        });
        await page.getByRole('combobox', { name: 'Search' }).fill('https://example.test/files/route.gpx');
        await expect.element(page.getByRole('option').getByText('route.gpx')).toBeVisible();
        await userEvent.keyboard('{Enter}');
        // while the file loads, a spinner shows, not the routing thread
        await expect.element(tracksButton().getByLabelText('Loading tracks')).toBeInTheDocument();
        expect(tracksButton().element().querySelector('[data-testid="route-thread"]')).toBeNull();
        release();
        await expect.element(cardOf('route')).toBeVisible();
        await expect.element(tracksButton().getByLabelText('Loading tracks')).not.toBeInTheDocument();
    });
});
