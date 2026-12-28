import type { LineString } from 'geojson';
import type { Map as MaplibreMap } from 'maplibre-gl';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import { config } from '@/config';
import '@/index.css';
import type { SegmentRoute } from '@/routing/line';
import {
    backToMap,
    click,
    editPanel,
    features,
    fire,
    idle,
    P,
    pageOf,
    pressEscape,
    routePage,
} from '@/test/map-events';
import { memoryAutosave } from '@/test/memory-autosave';
import { renderApp } from '@/test/render-app';
import { type FixtureTiles, fixtureTiles } from '@/test/tiles';
import { type LatLng, TRACK_COLORS } from './model';
import { parseNktk, saveNktk } from './nktk';
import { TRACK_LINES } from './style';

// A track on the map at rest and on its page (spec tracks: «Selected track», «Saved in this browser»; spec route-page:
// «Content of the page»). Test names are scenarios of the spec.

let tiles: FixtureTiles;

beforeEach(() => {
    localStorage.clear();
    tiles = fixtureTiles();
});

afterEach(async () => {
    await cleanup();
    expect(tiles.external, 'запросы мимо localhost и тайлов').toEqual([]);
});

// Tbilisi, zoom 14 of the old client: a kilometer along the meridian ≈ 330 px; the raster basemap, as in the editor
// tests (the vector one did not fit into the timeouts)
const VIEW = '#m=14/41.695/44.785&l=O';
// 0.009° of latitude ≈ 1 km
const WEST = [P(41.69, 44.775), P(41.699, 44.775)];
const EAST = [P(41.69, 44.795), P(41.699, 44.795)];
const PAST = P(41.705, 44.785);
const middle = ([a, b]: LatLng[]) => P((a.lat + b.lat) / 2, (a.lng + b.lng) / 2);

const link = (name: string, segments: LatLng[][]) => saveNktk({ name, segments, points: [] });

// the elevation is (latitude − 41.6) × 10 000: WEST and EAST climb 900 → 990 m
const elevations: typeof fetch = async (input, init) => {
    if (String(input) !== config.elevationsServer) {
        throw new TypeError(`no network in tests: ${String(input)}`);
    }
    const rows = String(init?.body)
        .split('\n')
        .map((row) => ((Number.parseFloat(row) - 41.6) * 10000).toFixed(2));
    return new Response(rows.join('\n'));
};

// a link with one track opens its page: the test keeps it
const SHOWN = { routePage: true, tracksOpen: false };
const figures = () => page.getByTestId('route-figures');
// «Length 1.00 km», then «Ascent 90 m»…: a <dd> with the number and a <dt> with the label
const numbers = () =>
    [...(figures().query()?.querySelectorAll('dl > div') ?? [])].map(
        (item) => `${item.querySelector('dt')?.textContent} ${item.querySelector('dd')?.textContent}`,
    );
// the ids of the tracks whose lines have the glow of the selection
const glowing = (map: MaplibreMap) => [
    ...new Set(
        features<LineString>(map, TRACK_LINES)
            .filter((f) => f.properties?.selected)
            .map((f) => f.properties?.id),
    ),
];

// the glow under the pointer is a feature state of the track lines
const hovered = (map: MaplibreMap, id: string) => Boolean(map.getFeatureState({ source: TRACK_LINES, id }).hover);
const cursor = (map: MaplibreMap) => map.getCanvas().style.cursor;

describe('Track at rest', () => {
    test('Pointer over a track line', async () => {
        const { map } = await renderApp(tiles, `${VIEW}&nktk=${link('A', [WEST])}/${link('B', [EAST])}`);
        await expect.poll(() => features<LineString>(map, TRACK_LINES)).toHaveLength(2);
        const [a, b] = features<LineString>(map, TRACK_LINES).map((f) => f.properties?.id as string);
        await idle(map);
        fire(map, 'mousemove', middle(EAST));
        expect(cursor(map)).toBe('pointer');
        expect([hovered(map, a), hovered(map, b)]).toEqual([false, true]);
        fire(map, 'mousemove', PAST);
        expect(cursor(map)).toBe('');
        expect(hovered(map, b)).toBe(false);
    });

    test('Pointer over a track line while drawing', async () => {
        const { map } = await renderApp(tiles, `${VIEW}&nktk=${link('A', [WEST])}`);
        await expect.poll(() => features<LineString>(map, TRACK_LINES)).toHaveLength(1);
        const id = features<LineString>(map, TRACK_LINES)[0].properties?.id as string;
        await page.getByRole('button', { name: 'New track' }).first().click();
        await idle(map);
        fire(map, 'mousemove', middle(WEST));
        expect(cursor(map)).toContain('crosshair');
        expect(hovered(map, id)).toBe(false);
    });

    test('Direction of a track', async () => {
        const { map } = await renderApp(tiles, `${VIEW}&nktk=${link('A', [WEST])}`);
        await expect.poll(() => map.hasImage(`track-arrow-${TRACK_COLORS[0]}`)).toBe(true);
    });
});

describe('Selected track', () => {
    test('Select a track on the map', async () => {
        const { map } = await renderApp(tiles, `${VIEW}&nktk=${link('A', [WEST])}/${link('B', [EAST])}`);
        await expect.element(routePage()).not.toBeInTheDocument();
        const view = { center: map.getCenter(), zoom: map.getZoom() };
        await click(map, middle(EAST));
        await expect.element(pageOf('B')).toBeVisible();
        await expect.poll(() => glowing(map)).toHaveLength(1);
        const b = features<LineString>(map, TRACK_LINES).find((f) => f.properties?.selected);
        expect(b?.geometry.coordinates[0][0]).toBeCloseTo(EAST[0].lng, 3);
        await expect.element(editPanel()).not.toBeInTheDocument();
        // from the page of one track, a click on another line opens the page of the other one
        map.jumpTo(view);
        await idle(map);
        await click(map, middle(WEST));
        await expect.element(pageOf('A')).toBeVisible();
    });

    test('Clear the selection', async () => {
        const { map } = await renderApp(tiles, `${VIEW}&nktk=${link('A', [WEST])}`, SHOWN);
        await expect.poll(() => glowing(map)).toHaveLength(1);
        await backToMap();
        await expect.poll(() => glowing(map)).toHaveLength(0);
    });

    test('Escape clears the selection', async () => {
        const { map } = await renderApp(tiles, `${VIEW}&nktk=${link('A', [WEST])}`, SHOWN);
        await expect.poll(() => glowing(map)).toHaveLength(1);
        pressEscape();
        await expect.element(routePage()).not.toBeInTheDocument();
        await expect.poll(() => glowing(map)).toHaveLength(0);
    });

    test('Select from the list', async () => {
        const { map } = await renderApp(tiles, `${VIEW}&nktk=${link('A', [WEST])}/${link('B', [EAST])}`);
        // far from the tracks
        map.jumpTo({ center: [43, 42] });
        await page.getByRole('button', { name: 'B', exact: true }).click();
        await expect.element(pageOf('B')).toBeVisible();
        await expect.poll(() => map.getBounds().contains([EAST[0].lng, EAST[0].lat])).toBe(true);
    });

    test('Click past the lines', async () => {
        const { map } = await renderApp(tiles, `${VIEW}&nktk=${link('A', [WEST])}`, SHOWN);
        await expect.poll(() => glowing(map)).toHaveLength(1);
        await click(map, PAST);
        await new Promise((resolve) => setTimeout(resolve, 100));
        await expect.element(pageOf('A')).toBeVisible();
    });

    test('Hidden track', async () => {
        const { map } = await renderApp(tiles, `${VIEW}&nktk=${link('A', [WEST])}`);
        await page.getByRole('checkbox', { name: 'Show A' }).click();
        await expect.poll(() => features<LineString>(map, TRACK_LINES)).toHaveLength(0);
        // the row of a hidden track shows the track and opens its page
        await page.getByRole('button', { name: 'A', exact: true }).click();
        await expect.element(pageOf('A')).toBeVisible();
        await expect.poll(() => features<LineString>(map, TRACK_LINES)).not.toHaveLength(0);
    });
});

describe('Loaded track', () => {
    test('Track from a link', async () => {
        await renderApp(tiles, `${VIEW}&nktk=${link('Kazbek', [WEST])}`, SHOWN);
        await expect.element(pageOf('Kazbek')).toBeVisible();
        await expect.poll(numbers).toEqual(['Length 1.00 km']);
    });

    test('Track from a file', async () => {
        const { map } = await renderApp(tiles, VIEW);
        const gpx = '<gpx><trk><trkseg><trkpt lat="1" lon="2"/><trkpt lat="1.5" lon="2.5"/></trkseg></trk></gpx>';
        await userEvent.upload(page.getByTestId('track-file-input'), new File([gpx], 'walk.gpx'));
        await expect.element(pageOf('walk.gpx')).toBeVisible();
        // spec track-files, «Карта показывает трек из файла»
        await expect
            .poll(() => {
                const bounds = map.getBounds();
                return bounds.contains([2, 1]) && bounds.contains([2.5, 1.5]);
            })
            .toBe(true);
    });
});

describe('Colors and fonts of the UI kit', () => {
    test('Fonts of the interface', async () => {
        await renderApp(tiles, `${VIEW}&nktk=${link('Climb', [WEST])}`, SHOWN);
        await expect.element(pageOf('Climb')).toBeVisible();
        const font = (element: Element) => getComputedStyle(element).fontFamily;
        expect(font(pageOf('Climb').element())).toContain('Jost Variable');
        expect(font(figures().element())).toContain('Golos Text Variable');
        // the names above are only a wish: these are the font files that the page has
        for (const name of ['Jost Variable', 'Golos Text Variable']) {
            expect(await document.fonts.load(`16px "${name}"`)).not.toHaveLength(0);
        }
    });

    test('Corners of the panels', async () => {
        await renderApp(tiles, `${VIEW}&nktk=${link('Climb', [WEST])}`);
        const radius = (element: Element) => getComputedStyle(element).borderTopLeftRadius;
        expect(radius(page.getByTestId('track-list').element())).toBe('20px');
    });
});

describe('Only in this browser', () => {
    test('Text in the list', async () => {
        await renderApp(tiles, `${VIEW}&nktk=${link('A', [WEST])}`);
        await expect.element(page.getByTestId('tracks-saved')).toHaveTextContent('Only in this browser');
    });
});

// Spec route-page, «Content of the page», and spec route-editing, «Route numbers in the markup»
describe('Source of the page numbers', () => {
    // a line with a bend (the simplification of the link keeps it): 0.5 km up, then 0.5 km up
    const BEND = [P(41.69, 44.775), P(41.6945, 44.776), P(41.699, 44.775)];
    const STATS = { ascent: 600, descent: 431, time: 12104 };
    const numbered: SegmentRoute = { waypoints: [0, 2], legs: [{ state: 'routed', activity: 'hiking', stats: STATS }] };
    const routedLink = (route: SegmentRoute) =>
        saveNktk({ name: 'Routed', segments: [BEND], points: [], routes: [route] });
    // the numbers of the profile when the elevation service answers, the numbers of the router when it does not
    const PROFILE = ['Length 1.01 km', 'Ascent 90 m', 'Descent 0 m', 'Highest 990 m'];
    const ROUTER = ['Length 1.01 km', 'Ascent 600 m', 'Descent 431 m'];
    const time = () => figures().getByText('~3 h 20 min · Hiking');

    test('Numbers of a routed track', async () => {
        let requests = 0;
        const counting: typeof fetch = (input, init) => {
            requests += String(input) === config.elevationsServer ? 1 : 0;
            return elevations(input, init);
        };
        await renderApp(tiles, `${VIEW}&nktk=${routedLink(numbered)}`, { ...SHOWN, fetch: counting });
        await expect.poll(numbers).toEqual(PROFILE);
        await expect.element(time()).toBeVisible();
        // one request for the profile and the numbers
        expect(requests).toBe(1);
    });

    // the link keeps the numbers of the router: the page of the receiver shows them
    test('Numbers in a link', async () => {
        const [parsed] = parseNktk(routedLink(numbered));
        expect(parsed.routes?.[0]?.legs).toEqual(numbered.legs);
        // the default network of the tests rejects each request
        await renderApp(tiles, `${VIEW}&nktk=${routedLink(numbered)}`, SHOWN);
        await expect.poll(numbers).toEqual(ROUTER);
        await expect.element(time()).toBeVisible();
    });

    test('Numbers after a reload', async () => {
        const db = memoryAutosave();
        await renderApp(tiles, `${VIEW}&nktk=${routedLink(numbered)}`, { autosave: db });
        await expect.element(page.getByText('Only in this browser')).toBeVisible();
        await cleanup();
        const { map } = await renderApp(tiles, VIEW, { autosave: db });
        await click(map, BEND[1]);
        await expect.poll(numbers).toEqual(ROUTER);
        await expect.element(time()).toBeVisible();
    });

    test('Track with a straight leg', async () => {
        const mixed: SegmentRoute = { waypoints: [0, 1, 2], legs: [numbered.legs[0], { state: 'straight' }] };
        await renderApp(tiles, `${VIEW}&nktk=${routedLink(mixed)}`, { ...SHOWN, fetch: elevations });
        await expect.poll(numbers).toEqual(PROFILE);
        expect(figures().element().textContent).not.toContain('~');
    });

    test('Reverse drops the numbers', async () => {
        await renderApp(tiles, `${VIEW}&nktk=${routedLink(numbered)}`, { ...SHOWN, fetch: elevations });
        await expect.element(time()).toBeVisible();
        await routePage().getByRole('button', { name: 'More' }).click();
        await page.getByRole('menuitem', { name: 'Reverse' }).click();
        // the time uphill is not the time downhill
        await expect.poll(() => figures().element().textContent).not.toContain('~');
    });
});
