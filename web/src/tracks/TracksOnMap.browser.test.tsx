import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { config } from '@/config';
import '@/index.css';
import { pageOf } from '@/test/map-events';
import { renderApp } from '@/test/render-app';
import { setupApp, tiles } from '@/test/setup-app';
import { lines, listMenu, points, rows, track } from '@/test/track-list';
import { TRACK_COLORS } from './model';

// Tracks from links and files on a real map; the storage and the proxy are a fetch stub. Test names are scenarios of the
// spec tracks.

setupApp();

// Luminance (WCAG) of a CSS color over a gray backdrop; the canvas turns oklch into RGB
function luminance(color: string, backdrop: string) {
    const context = new OffscreenCanvas(1, 1).getContext('2d') as OffscreenCanvasRenderingContext2D;
    for (const fill of [backdrop, color]) {
        context.fillStyle = fill;
        context.fillRect(0, 0, 1, 1);
    }
    const [r, g, b] = [...context.getImageData(0, 0, 1, 1).data].map((byte) => {
        const c = byte / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// The panel is glass: the test takes a mid-gray map under it, darker than the basemaps of the catalog
async function expectClear(control: Element, panel: Element) {
    const MAP = '#808080';
    const glass = luminance(getComputedStyle(panel).backgroundColor, MAP);
    // the colors change with a transition: the blue of the checked state goes away first
    await expect.poll(() => getComputedStyle(control).backgroundColor).toBe('rgba(0, 0, 0, 0)');
    await Promise.all(control.getAnimations().map((animation) => animation.finished));
    const border = luminance(getComputedStyle(control).borderTopColor, MAP);
    expect((glass + 0.05) / (border + 0.05)).toBeGreaterThanOrEqual(3);
}

describe('Треки на карте', () => {
    test('Скрыть трек', async () => {
        const { map } = await renderApp(
            tiles,
            `#m=12/41.69/44.8&l=O&nktk=${track('A', { points: [{ lat: 41.69, lng: 44.8, name: 'P' }] })}`,
        );
        await expect.poll(() => [lines(map).length, points(map).length]).toEqual([1, 1]);
        await page.getByRole('checkbox', { name: 'Show A' }).click();
        await expect.poll(() => [lines(map).length, points(map).length]).toEqual([0, 0]);
        await expect.element(rows()).toHaveLength(1);
    });

    test('Сменить цвет', async () => {
        const { map } = await renderApp(tiles, `#m=12/41.69/44.8&l=O&nktk=${track('A')}`);
        await expect.poll(() => lines(map)[0]?.properties?.color).toBe(TRACK_COLORS[0]);
        await page.getByRole('button', { name: 'Color of A' }).click();
        await page.getByRole('button', { name: 'Color 4' }).click();
        await expect.poll(() => lines(map)[0]?.properties?.color).toBe(TRACK_COLORS[3]);
    });

    test('Hide all tracks', async () => {
        const { map } = await renderApp(tiles, `#l=O&nktk=${track('A')}/${track('B', { hidden: true })}`);
        await page.getByRole('button', { name: 'Hide all tracks' }).click();
        await expect.element(page.getByRole('checkbox', { name: 'Show A' })).not.toBeChecked();
        await expect.element(page.getByRole('checkbox', { name: 'Show B' })).not.toBeChecked();
        await expect.poll(() => lines(map).length).toBe(0);
        await expect.element(page.getByRole('button', { name: 'Show all tracks' })).toBeVisible();
    });

    test('Clear checkbox on the glass', async () => {
        await renderApp(tiles, `#l=O&nktk=${track('A')}`);
        const checkbox = page.getByRole('checkbox', { name: 'Show A' });
        await checkbox.click();
        await expect.element(checkbox).not.toBeChecked();
        await expectClear(checkbox.element(), page.getByTestId('track-list').element());
        await page.getByRole('button', { name: 'All layers' }).click();
        const switcher = page.getByTestId('layer-switcher');
        const radio = switcher.getByRole('radio', { name: 'OpenTopoMap' });
        await expect.element(radio).not.toBeChecked();
        await expectClear(radio.element(), switcher.element());
    });

    test('No tracks', async () => {
        await renderApp(tiles, '#l=O');
        await expect.element(page.getByRole('button', { name: 'Open file' }).first()).toBeVisible();
        expect(page.getByRole('button', { name: /(Hide|Show) all tracks/ }).query()).toBeNull();
    });

    test('Show all tracks', async () => {
        const { map } = await renderApp(
            tiles,
            `#l=O&nktk=${track('A', { hidden: true })}/${track('B', { hidden: true })}`,
        );
        await page.getByRole('button', { name: 'Show all tracks' }).click();
        await expect.element(page.getByRole('checkbox', { name: 'Show A' })).toBeChecked();
        await expect.element(page.getByRole('checkbox', { name: 'Show B' })).toBeChecked();
        await expect.poll(() => lines(map).length).toBe(2);
    });

    test('Shift+клик по флажку — показать только этот трек', async () => {
        await renderApp(tiles, `#l=O&nktk=${track('A')}/${track('B', { hidden: true })}/${track('C')}`);
        await userEvent.keyboard('{Shift>}');
        await page.getByRole('checkbox', { name: 'Show B' }).click();
        await userEvent.keyboard('{/Shift}');
        await expect.element(page.getByRole('checkbox', { name: 'Show A' })).not.toBeChecked();
        await expect.element(page.getByRole('checkbox', { name: 'Show B' })).toBeChecked();
        await expect.element(page.getByRole('checkbox', { name: 'Show C' })).not.toBeChecked();
    });
});

describe('Импорт', () => {
    test('Открыть GPX', async () => {
        await renderApp(tiles, '#l=O');
        const gpx =
            '<gpx><wpt lat="1" lon="2"><name>W1</name></wpt><wpt lat="1" lon="3"><name>W2</name></wpt>' +
            '<trk><trkseg><trkpt lat="1" lon="2"/><trkpt lat="1.1" lon="2.1"/></trkseg>' +
            '<trkseg><trkpt lat="1.2" lon="2.2"/><trkpt lat="1.3" lon="2.3"/></trkseg></trk></gpx>';
        await userEvent.upload(page.getByTestId('track-file-input'), new File([gpx], 'walk.gpx'));
        await expect.element(pageOf('walk.gpx')).toBeVisible();
    });

    test('Неизвестный формат — тост, трек не добавлен', async () => {
        await renderApp(tiles, '#l=O');
        await userEvent.upload(page.getByTestId('track-file-input'), new File(['hello'], 'x.bin'));
        await expect
            .element(page.getByText('File "x.bin" has unsupported format or is badly corrupt, no data could be loaded'))
            .toBeVisible();
        await expect.element(page.getByRole('list', { name: 'Tracks' })).not.toBeInTheDocument();
    });

    test('Файл по ссылке', async () => {
        const requested: string[] = [];
        const gpx = '<gpx><trk><trkseg><trkpt lat="1" lon="2"/><trkpt lat="3" lon="4"/></trkseg></trk></gpx>';
        await renderApp(tiles, '#l=O', {
            fetch: async (input) => {
                requested.push(String(input));
                return new Response(gpx);
            },
        });
        // the link goes into the search box (design search-track-links)
        await page.getByRole('combobox', { name: 'Search' }).fill('https://example.test/files/route.gpx');
        await expect.element(page.getByRole('option').getByText('route.gpx')).toBeVisible();
        await userEvent.keyboard('{Enter}');
        await expect.element(pageOf('route.gpx')).toBeVisible();
        // the page of the loaded track also asks the elevation API and Wikimedia Commons
        expect(requested.filter((url) => url.startsWith(config.corsProxyUrl))).toEqual([
            'https://nakarte-cors-proxy.nakarte-routing.workers.dev/https/example.test/files/route.gpx',
        ]);
    });
});

describe('Ссылка на треки после ответа хранилища', () => {
    function deferredStorage(response: () => Response | Promise<Response>) {
        let release!: () => void;
        const released = new Promise<void>((resolve) => {
            release = resolve;
        });
        const posts: { url: string; body: string }[] = [];
        const fetchStub: typeof fetch = async (input, init) => {
            // the page of the track also asks the elevation API and Wikimedia Commons
            if (!String(input).startsWith(config.tracksStorageServer)) {
                throw new TypeError('Failed to fetch');
            }
            posts.push({ url: String(input), body: String(init?.body) });
            await released;
            return response();
        };
        return { fetchStub, posts, release };
    }

    test('Ссылка готова', async () => {
        const storage = deferredStorage(() => new Response(''));
        let clipboardText: string | null = null;
        let linkPromise: Promise<string> | null = null;
        await renderApp(tiles, `#m=12/41.69/44.8&l=O&q=search&nktk=${track('A')}`, {
            fetch: storage.fetchStub,
            writeClipboard: async (text) => {
                linkPromise = text;
                clipboardText = await text;
            },
        });
        await listMenu('Copy link for all tracks');
        await expect.poll(() => storage.posts).toHaveLength(1);
        // the write request is sent, there is no link yet: the storage did not respond
        expect(linkPromise).not.toBeNull();
        await new Promise((resolve) => setTimeout(resolve, 50));
        expect(clipboardText).toBeNull();
        storage.release();
        // one track: the short address of the route, with nothing from the page address
        await expect.poll(() => clipboardText).toMatch(/\/r\/[\w-]{22}$/u);
        const key = storage.posts[0].url.split('/').pop();
        expect(clipboardText).toBe(`${location.origin}/r/${key}`);
        expect(storage.posts[0].url).toBe(`https://nakarte-tracks.nakarte-routing.workers.dev/track/${key}`);
        await expect.element(page.getByText('Link copied')).toBeVisible();
    });

    test('буфер недоступен — окно со ссылкой', async () => {
        const storage = deferredStorage(() => new Response(''));
        storage.release();
        await renderApp(tiles, `#l=O&nktk=${track('A')}`, {
            fetch: storage.fetchStub,
            writeClipboard: () => Promise.reject(new Error('denied')),
        });
        await listMenu('Copy link for all tracks');
        const input = page.getByRole('textbox', { name: 'Link to tracks' });
        await expect.element(input).toBeVisible();
        expect((input.element() as HTMLInputElement).value).toMatch(/\/r\/[\w-]{22}$/u);
    });

    test('Хранилище недоступно', async () => {
        let clipboardText: string | null = null;
        await renderApp(tiles, `#l=O&nktk=${track('A')}`, {
            fetch: () => Promise.reject(new TypeError('Failed to fetch')),
            writeClipboard: async (text) => {
                clipboardText = await text;
            },
        });
        await listMenu('Copy link for all tracks');
        await expect.element(page.getByText('Error making link: network error')).toBeVisible();
        expect(clipboardText).toBeNull();
    });

    test('Слишком большой трек', async () => {
        await renderApp(tiles, `#l=O&nktk=${track('A')}`, {
            fetch: async () => new Response('', { status: 413 }),
            writeClipboard: async (text) => {
                await text;
            },
        });
        await listMenu('Copy link for visible tracks');
        await expect.element(page.getByText('Error making link: track is too big')).toBeVisible();
    });

    test('без треков — No tracks to copy', async () => {
        await renderApp(tiles, '#l=O');
        await listMenu('Copy link for all tracks');
        await expect.element(page.getByText('No tracks to copy')).toBeVisible();
    });
});
