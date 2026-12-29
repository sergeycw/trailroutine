import { describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import '@/index.css';
import { config } from '@/config';
import {
    climbApi,
    elevationApi,
    height,
    openTrackProfile,
    profilePanel,
    render,
    SOUTH,
    stat,
    trackLink,
    trackMenu,
} from '@/test/elevation-profile';
import { chooseFromMenu, editPanel, editTrack, P, rightClick } from '@/test/map-events';
import { setupApp } from '@/test/setup-app';

// The panel of the elevation profile: opening, summary, slope colors, errors. The test titles are the scenarios of the
// specs tracks and route-editing.

setupApp();

const NORTH = [P(41.7, 44.79), P(41.709, 44.79)];

// the numbers that the header shows only after «More»
async function moreStats() {
    await profilePanel().getByRole('button', { name: 'More' }).click();
}

const slopeFill = (step: number) =>
    page.getByTestId('profile-graph').element().querySelector(`[data-slope="${step}"]`)?.getAttribute('d') ?? '';

describe('Профиль высот трека и отрезка', () => {
    test('Профиль трека', async () => {
        const { api } = await render(trackLink('Walk', [SOUTH, NORTH]));
        await openTrackProfile('Walk');
        // the distance is the sum of the segments without the gap between them
        expect(stat('distance')).toBe('2.00 km');
        expect(api.requests).toHaveLength(1);
        const link = profilePanel().getByRole('link', { name: /viewfinderpanoramas/ });
        await expect.element(link).toHaveAttribute('href', config.elevationsAttribution.url);
    });

    test('Профиль отрезка', async () => {
        const { map, api } = await render(trackLink('Walk', [SOUTH, NORTH]));
        // the page of the track from the link asked for the elevations of the whole track
        await expect.poll(() => api.requests).toHaveLength(1);
        // the menu of a line is the menu of the edited track: «Edit» of the card starts the edit of the segment
        await editTrack(map, P(41.705, 44.79));
        await rightClick(map, P(41.705, 44.79));
        await chooseFromMenu('Show elevation profile for segment');
        await expect.poll(() => stat('distance')).toBe('1.00 km');
        await expect.element(profilePanel().getByText('Walk, segment 2')).toBeVisible();
        expect(api.requests).toHaveLength(2);
        // the link rounds the coordinates to the nktk grid (≈ 2.4 m)
        const [lat, lng] = api.requests[1].split('\n')[0].split(' ').map(Number);
        expect(lat).toBeCloseTo(41.7, 4);
        expect(lng).toBeCloseTo(44.79, 4);
        // the edit continues, and the editor panel is above the profile
        await expect.element(editPanel()).toBeVisible();
        const editBottom = editPanel().element().getBoundingClientRect().bottom;
        expect(editBottom).toBeLessThanOrEqual(profilePanel().element().getBoundingClientRect().top);
    });

    test('Трек без линий', async () => {
        const { api } = await render(trackLink('Points', [], [{ lat: 41.69, lng: 44.78, name: 'Camp' }]));
        await trackMenu('Points', 'Show elevation profile');
        await expect.element(page.getByText('Track is empty')).toBeVisible();
        expect(profilePanel().query()).toBeNull();
        expect(api.requests).toEqual([]);
    });

    test('Close the profile', async () => {
        await render(trackLink('Walk', [SOUTH]));
        await openTrackProfile('Walk');
        await page.getByRole('button', { name: 'Close elevation profile' }).click();
        await expect.poll(() => profilePanel().query()).toBeNull();
    });
});

describe('Distance scale of the elevation profile', () => {
    test('Distance scale', async () => {
        await render(trackLink('Walk', [SOUTH, NORTH]));
        await openTrackProfile('Walk');
        const marks = page.getByTestId('profile-distance');
        await expect.poll(() => marks.elements().length).toBeGreaterThan(1);
        const texts = marks.elements().map((element) => element.textContent ?? '');
        expect(texts.filter((text) => text.endsWith(' km'))).toEqual([texts.at(-1)]);
        const values = texts.map(Number.parseFloat);
        for (const [i, value] of values.entries()) {
            expect(value).toBeCloseTo(values[0] * (i + 1), 6);
        }
        const boxes = marks.elements().map((element) => element.getBoundingClientRect());
        for (let i = 1; i < boxes.length; i++) {
            expect(boxes[i].left).toBeGreaterThan(boxes[i - 1].right);
        }
    });
});

describe('Кнопка профиля высот', () => {
    test('Открыть профиль кнопкой', async () => {
        const { map } = await render(trackLink('Walk', [SOUTH]));
        const button = page.getByRole('button', { name: 'Elevation profile', exact: true });
        // a track at rest has no button: its menu in the list opens the profile
        expect(button.query()).toBeNull();
        await editTrack(map, P(41.6845, 44.78));
        await button.click();
        await expect.poll(() => stat('ascent')).toBe('90 m');
        expect(button.query()).toBeNull();
        await page.getByRole('button', { name: 'Close elevation profile' }).click();
        await expect.poll(() => profilePanel().query()).toBeNull();
        await expect.element(button).toBeVisible();
    });
});

describe('Сводка профиля', () => {
    test('Подъём и спуск: стык отрезков не считается подъёмом', async () => {
        await render(trackLink('Walk', [SOUTH, NORTH]));
        await openTrackProfile('Walk');
        // 800 → 890 and 1000 → 1090: the ascent is 180 m, not 290
        expect(stat('ascent')).toBe('180 m');
        expect(stat('descent')).toBe('0 m');
        expect(stat('max')).toBe('1090 m');
        await moreStats();
        expect(stat('min')).toBe('800 m');
        expect(stat('start')).toBe('800 m');
        expect(stat('finish')).toBe('1090 m');
    });

    test('Точки без данных', async () => {
        const api = elevationApi((body) => {
            const rows = body.split('\n').map((row) => {
                const lat = Number.parseFloat(row);
                return lat > 41.684 && lat < 41.686 ? 'NULL' : height(lat).toFixed(2);
            });
            return new Response(rows.join('\n'));
        });
        await render(trackLink('Walk', [SOUTH]), api);
        await openTrackProfile('Walk');
        await expect.element(page.getByTestId('profile-note')).toHaveTextContent('Some elevation data missing');
        // the graph breaks at the points without data: two runs of the polyline
        const d = page.getByTestId('profile-line').element().getAttribute('d') ?? '';
        expect(d.match(/M/gu)).toHaveLength(2);
        // the points without data do not pull the scale to zero
        expect(stat('ascent')).toBe('~90 m');
        await moreStats();
        expect(stat('min')).toBe('800 m');
    });
});

describe('Order of the profile summary', () => {
    test('Order of the summary', async () => {
        await render(trackLink('Walk', [SOUTH, NORTH]));
        await openTrackProfile('Walk');
        const lines = () =>
            [...profilePanel().element().querySelectorAll('dl')].map((list) =>
                [...list.querySelectorAll<HTMLElement>('[data-stat]')].map((value) => value.dataset.stat),
            );
        const main = ['distance', 'ascent', 'descent', 'max'];
        expect(lines()).toEqual([main]);
        await moreStats();
        expect(lines()).toEqual([main, ['ascent-slope', 'descent-slope', 'min', 'start', 'finish']]);
        // a climb of 90 m in 1 km, in percent as the legend
        expect(stat('ascent-slope')).toBe('9% / 9%');
        expect(stat('descent-slope')).toBe('-');
    });
});

describe('Раскраска профиля по крутизне', () => {
    test('Участки разной крутизны', async () => {
        await render(trackLink('Walk', [SOUTH]), climbApi());
        await openTrackProfile('Walk');
        await expect.poll(() => slopeFill(0)).not.toBe('');
        expect(slopeFill(4)).not.toBe('');
        expect(slopeFill(5)).toBe('');
        const legend = page.getByRole('img', { name: /^Slope: under 3%, 3–6%/ });
        await expect.element(legend).toBeVisible();
        await expect.element(legend).toHaveTextContent('36101525%');
    });
});

describe('Ошибка сервиса высот в профиле', () => {
    test('Сервис недоступен', async () => {
        // the first request is the one of the page of the track: the service is down for it and for the profile
        let down = true;
        const api = elevationApi(() => {
            if (down) {
                throw new TypeError('Failed to fetch');
            }
            return null;
        });
        await render(trackLink('Walk', [SOUTH]), api);
        await trackMenu('Walk', 'Show elevation profile');
        // toHaveTextContent with a string compares the full text, and the banner also contains the Retry button
        await expect.element(profilePanel().getByText('Failed to get elevation data: network error')).toBeVisible();
        down = false;
        await profilePanel().getByRole('button', { name: 'Retry' }).click();
        await expect.poll(() => stat('distance')).toBe('1.00 km');
        expect(profilePanel().getByRole('alert').query()).toBeNull();
        await expect.element(page.getByTestId('profile-line')).toBeInTheDocument();
    });

    test('Слишком частые запросы', async () => {
        await render(
            trackLink('Walk', [SOUTH]),
            elevationApi(() => new Response('Too many requests\n', { status: 429 })),
        );
        await trackMenu('Walk', 'Show elevation profile');
        await expect
            .element(profilePanel().getByText('Failed to get elevation data: too many requests, try again in a minute'))
            .toBeVisible();
    });
});
