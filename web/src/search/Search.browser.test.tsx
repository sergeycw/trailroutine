import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '@/index.css';
import { pageOf } from '@/test/map-events';
import { GPX, json, options, optionTitles, placemark, render, searchField, searchNetwork } from '@/test/search-app';
import { setupApp } from '@/test/setup-app';
import mapyczJson from './fixtures/mapycz-mtatsminda.json';
import photonJson from './fixtures/photon-mtatsminda.json';
import { SEARCH_HINT } from './search';

// The search by a name in App (spec map-search). The test titles are the scenarios of the spec.

setupApp();

describe('Строка поиска', () => {
    test('Короткий запрос', async () => {
        const net = searchNetwork();
        await render('', net.fetch);
        await searchField().fill('ab');
        await expect.element(page.getByText('Type at least 3 characters')).toBeVisible();
        await new Promise((resolve) => setTimeout(resolve, 600));
        expect(net.requests).toEqual([]);
    });

    test('Подсказка в пустой строке', async () => {
        await render();
        await searchField().click();
        const hint = page.getByTestId('search-hint');
        await expect.element(hint).toBeVisible();
        for (const source of ['nakarte', 'Yandex ruler', 'OpenStreetMap traces', 'Tracedetrail', 'Sports Tracker']) {
            await expect.element(hint.getByText(SEARCH_HINT.linkSources)).toBeVisible();
            expect(SEARCH_HINT.linkSources).toContain(source);
        }
        await searchField().fill('Tbilisi');
        await expect.element(hint).not.toBeInTheDocument();
    });

    test('Open a file from the hint', async () => {
        await render();
        await searchField().click();
        const input = page.getByTestId('top-bar-file-input');
        let opened = 0;
        // the click of the input would open the dialog of the browser
        input.element().addEventListener('click', (event) => {
            event.preventDefault();
            opened += 1;
        });
        await page.getByTestId('search-hint').getByRole('button', { name: 'Open file' }).click();
        expect(opened).toBe(1);
        await userEvent.upload(input, new File([GPX], 'walk.gpx'));
        await expect.element(pageOf('walk.gpx')).toBeVisible();
    });

    test('Горячая клавиша', async () => {
        await render();
        document.querySelector<HTMLElement>('.maplibregl-canvas')?.focus();
        await userEvent.keyboard('{Alt>}l{/Alt}');
        await expect.element(searchField()).toHaveFocus();
    });
});

describe('Поиск по названию', () => {
    test('Ответ mapy.cz', async () => {
        const net = searchNetwork({ mapy: () => json(mapyczJson) });
        await render('', net.fetch);
        await searchField().fill('mtatsminda');
        await expect.poll(optionTitles).toHaveLength(5);
        expect(optionTitles()[0]).toBe('Mtatsminda Park');
        await expect.element(page.getByText('Amusement park, Tbilisi, Georgia')).toBeVisible();
        await expect.element(page.getByRole('link', { name: 'Mapy.com' })).toBeVisible();
        // input pause: one string, one request
        expect(net.requests.filter((url) => url.includes('pro.mapy.cz'))).toHaveLength(1);
        expect(net.requests[0]).toContain('phrase=mtatsminda');
    });

    test('mapy.cz недоступен', async () => {
        const net = searchNetwork({ mapy: () => json({}, 502), photon: () => json(photonJson) });
        await render('', net.fetch);
        await searchField().fill('mtatsminda');
        await expect.poll(optionTitles).toHaveLength(5);
        await expect.element(page.getByRole('link', { name: 'Photon by Komoot' })).toBeVisible();
    });

    test('Ничего не найдено', async () => {
        const net = searchNetwork({ mapy: () => json({ result: [] }) });
        await render('', net.fetch);
        await searchField().fill('qqqqqq');
        await expect.element(page.getByTestId('search-error')).toHaveTextContent('Nothing found');
    });

    test('Оба сервиса недоступны', async () => {
        const net = searchNetwork({ mapy: () => json({}, 500), photon: () => json({}, 503) });
        const { map } = await render('', net.fetch);
        const center = map.getCenter();
        await searchField().fill('mtatsminda');
        await expect.element(page.getByTestId('search-error')).toHaveTextContent('Search failed: HTTP 503');
        expect(map.getCenter()).toEqual(center);
    });
});

describe('Устаревшие ответы', () => {
    test('Ответ на устаревший запрос отбрасывается', async () => {
        // the first request answers later than the second
        let releaseFirst!: () => void;
        const firstAnswered = new Promise<void>((resolve) => {
            releaseFirst = resolve;
        });
        const requests: string[] = [];
        const fetchFn: typeof fetch = async (input) => {
            const url = String(input);
            requests.push(url);
            if (url.includes('phrase=mtatsminda')) {
                await firstAnswered;
                return json(mapyczJson);
            }
            return json({
                result: [
                    {
                        userData: {
                            suggestFirstRow: 'Rustaveli',
                            suggestSecondRow: 'Avenue',
                            latitude: 41.7,
                            longitude: 44.79,
                        },
                    },
                ],
            });
        };
        await render('', fetchFn);
        await searchField().fill('mtatsminda');
        await expect.poll(() => requests).toHaveLength(1);
        await searchField().fill('rustaveli');
        await expect.poll(optionTitles).toEqual(['Rustaveli']);
        releaseFirst();
        await new Promise((resolve) => setTimeout(resolve, 200));
        expect(optionTitles()).toEqual(['Rustaveli']);
    });

    test('Enter в паузе ввода не выбирает результат прежнего запроса', async () => {
        const net = searchNetwork({ mapy: () => json(mapyczJson) });
        await render('', net.fetch);
        await searchField().fill('mtatsminda');
        await expect.poll(optionTitles).toHaveLength(5);
        await searchField().fill('mtatsminda park');
        await userEvent.keyboard('{Enter}');
        await expect.element(placemark()).not.toBeInTheDocument();
    });
});

describe('Выбор результата поиска', () => {
    test('Результат с границами', async () => {
        const net = searchNetwork({ mapy: () => json(mapyczJson) });
        const { map } = await render('', net.fetch);
        await searchField().fill('mtatsminda');
        await expect.poll(optionTitles).toHaveLength(5);
        await options().first().click();
        // the bounds of Mtatsminda Park from the answer: 41.6902–41.6959, 44.7752–44.7872
        await expect
            .poll(
                () => Math.abs(map.getCenter().lat - 41.69305) < 1e-3 && Math.abs(map.getCenter().lng - 44.7812) < 1e-3,
            )
            .toBe(true);
        const bounds = map.getBounds();
        expect(bounds.contains([44.7753, 41.6903]) && bounds.contains([44.7871, 41.6958])).toBe(true);
        await expect.element(placemark()).toHaveTextContent('Mtatsminda Park');
        expect(location.hash).toContain('&r=41.693040/44.779477/Mtatsminda%20Park');
        // the list closed, the focus went to the map
        await expect.element(page.getByRole('listbox')).not.toBeInTheDocument();
    });

    test('Выбор клавишами', async () => {
        const net = searchNetwork({ mapy: () => json(mapyczJson) });
        await render('', net.fetch);
        await searchField().fill('mtatsminda');
        await expect.poll(optionTitles).toHaveLength(5);
        await userEvent.keyboard('{ArrowDown}{Enter}');
        await expect.element(placemark()).toHaveTextContent('Mtatsminda, Sololaki');
    });

    test('Escape убирает результаты', async () => {
        await render();
        await searchField().fill('55.2 37.6');
        await expect.poll(optionTitles).toHaveLength(2);
        await userEvent.keyboard('{Escape}');
        await expect.element(page.getByRole('listbox')).not.toBeInTheDocument();
        // the focus goes to the map (escapePressed → setFocusToMap of the old client)
        await expect.poll(() => document.activeElement?.classList.contains('maplibregl-canvas')).toBe(true);
    });
});
