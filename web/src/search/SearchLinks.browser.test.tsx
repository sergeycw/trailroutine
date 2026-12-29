import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '@/index.css';
import { config } from '@/config';
import { backToMap, near, P, pageOf } from '@/test/map-events';
import { options, optionTitles, placemark, render, searchField, searchNetwork, shows } from '@/test/search-app';
import { setupApp } from '@/test/setup-app';
import { saveNktk } from '@/tracks/nktk';

// Coordinates and links in the search of App (spec map-search). The test titles are the scenarios of the spec.
// The order of the results with a link to a track is in design search-track-links.

setupApp();

describe('Поиск по координатам и ссылкам', () => {
    test('Координаты с полушариями', async () => {
        const net = searchNetwork();
        await render('', net.fetch);
        await searchField().fill('55°52.981′S36°59.540′W');
        await expect.poll(optionTitles).toEqual(['S 55°52.981′ W 36°59.54′']);
        expect(net.requests).toEqual([]);
    });

    test('Неоднозначный порядок', async () => {
        await render();
        await searchField().fill('55.2 37.6');
        await expect.poll(optionTitles).toEqual(['55.2° 37.6°', '37.6° 55.2°']);
    });

    test('Неверные координаты', async () => {
        await render();
        await searchField().fill('95 200');
        await expect.element(page.getByTestId('search-error')).toHaveTextContent('Invalid coordinates');
    });

    test('Ссылка Google с местом', async () => {
        await render();
        await searchField().fill(
            'https://www.google.com/maps/place/Nerskoye+Ozero/@56.0836099,37.3849634,16z/data=!3m1!4b1!4m5!3m4!1s0x46b5178a0be6c5b1:0xb13c53547e1d966d!8m2!3d56.0826073!4d37.388256',
        );
        await expect.poll(optionTitles).toEqual(['Google map - Nerskoye Ozero', 'Google map view']);
    });

    test('Ссылка OpenStreetMap', async () => {
        const { map } = await render();
        await searchField().fill('https://www.openstreetmap.org/#map=14/49.2199/16.5486');
        await expect.poll(optionTitles).toEqual(['OpenStreetMap view']);
        await options().first().click();
        await expect.poll(() => near(map.getCenter(), P(49.2199, 16.5486))).toBe(true);
        expect(map.getZoom()).toBe(13);
        await expect.poll(() => location.hash).toContain('m=14/49.21990/16.54860');
    });

    test('Неизвестная ссылка', async () => {
        const network = searchNetwork();
        await render('', network.fetch);
        await searchField().fill('https://example.com/map');
        await expect.poll(optionTitles).toEqual(['map']);
        await expect.element(options().first().getByText('Open as track · example.com')).toBeVisible();
        expect(network.requests).toEqual([]);
    });
});

describe('Ссылки на треки в поиске', () => {
    test('Ссылка nakarte с треком и видом', async () => {
        // the track is far from the link view: Enter opens the track and shows it, not the view
        const nktk = saveNktk({ name: 'Linked', segments: [[P(43, 42), P(43.01, 42.02)]], points: [] });
        const { map } = await render();
        await searchField().fill(`https://nakarte-routing.pages.dev/#m=12/41.7/44.8&nktk=${nktk}`);
        await expect.poll(optionTitles).toEqual(['Tracks from link', 'Nakarte view']);
        await userEvent.keyboard('{Enter}');
        await expect.element(pageOf('Linked')).toBeVisible();
        await expect.poll(() => shows(map, P(43, 42)) && shows(map, P(43.01, 42.02))).toBe(true);
        await backToMap();
        await expect.element(searchField()).toHaveValue('');
        await expect.element(placemark()).not.toBeInTheDocument();
    });

    test('Линейка и вид Яндекса', async () => {
        const network = searchNetwork();
        await render('', network.fetch);
        await searchField().fill('https://yandex.ru/maps/?ll=44.8,41.7&z=12&rl=44.8%2C41.7~0.01%2C0.02');
        await expect.poll(optionTitles).toEqual(['Yandex ruler', 'Yandex map view']);
        expect(network.requests).toEqual([]);
    });

    test('Ссылка на карту с негодными координатами', async () => {
        await render();
        await searchField().fill('https://www.google.com/maps/@49.1906435,190.5429962,14z');
        await expect.element(page.getByTestId('search-error')).toHaveTextContent('Invalid coordinates in Google link');
        expect(options().elements()).toHaveLength(0);
    });
});

describe('Выбор ссылки на трек', () => {
    test('Трек OSM из поиска', async () => {
        const gpx =
            '<gpx><trk><name>Kazbek</name><trkseg><trkpt lat="42.7" lon="44.5"/><trkpt lat="42.71" lon="44.52"/></trkseg></trk></gpx>';
        const network = searchNetwork({
            other: async (input) =>
                String(input) === `${config.corsProxyUrl}https/www.openstreetmap.org/trace/3376100/data`
                    ? new Response(gpx)
                    : new Response('', { status: 404 }),
        });
        const { map } = await render('', network.fetch);
        await searchField().fill('https://www.openstreetmap.org/user/Wladich/traces/3376100');
        await expect.poll(optionTitles).toEqual(['OSM track 3376100']);
        // before the choice, the track does not download
        expect(network.requests).toEqual([]);
        await userEvent.keyboard('{Enter}');
        await expect.element(pageOf('Kazbek')).toBeVisible();
        await expect.poll(() => shows(map, P(42.7, 44.5)) && shows(map, P(42.71, 44.52))).toBe(true);
        await backToMap();
        await expect.element(searchField()).toHaveValue('');
    });

    test('Файл трека из поиска', async () => {
        const gpx = '<gpx><trk><trkseg><trkpt lat="1" lon="2"/><trkpt lat="3" lon="4"/></trkseg></trk></gpx>';
        const network = searchNetwork({ other: async () => new Response(gpx) });
        await render('', network.fetch);
        await searchField().fill('https://example.test/files/route.gpx');
        await options().first().click();
        await expect.element(pageOf('route.gpx')).toBeVisible();
        // the page of the loaded track also asks the elevation API and Wikimedia Commons
        expect(network.requests.filter((url) => url.startsWith(config.corsProxyUrl))).toEqual([
            `${config.corsProxyUrl}https/example.test/files/route.gpx`,
        ]);
    });

    test('Ссылка не скачалась', async () => {
        const network = searchNetwork({ other: async () => new Response('', { status: 404 }) });
        await render('', network.fetch);
        await searchField().fill('https://example.test/files/missing.gpx');
        await expect.poll(optionTitles).toEqual(['missing.gpx']);
        await userEvent.keyboard('{Enter}');
        await expect
            .element(page.getByText(/^Could not download file from url "https:\/\/example\.test\/files\/missing\.gpx"/))
            .toBeVisible();
        await expect.element(page.getByText('No tracks yet', { exact: false })).toBeVisible();
    });
});
