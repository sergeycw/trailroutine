import type { LineString } from 'geojson';
import type { Map as MaplibreMap } from 'maplibre-gl';
import { describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import { config } from '@/config';
import '@/index.css';
import type { SegmentRoute } from '@/routing/line';
import {
    cardOf,
    click,
    editPanel,
    editTrack,
    features,
    finishEdit,
    fire,
    idle,
    newTrack,
    P,
    pageOf,
    pressEscape,
    routePage,
    trackCard,
} from '@/test/map-events';
import { memoryAutosave } from '@/test/memory-autosave';
import { openTracks, renderApp } from '@/test/render-app';
import { setupApp, tiles } from '@/test/setup-app';
import { type LatLng, TRACK_COLORS } from './model';
import { parseNktk, saveNktk } from './nktk';
import { TRACK_LINES } from './style';

// The selected track and its card in App on a real map (spec tracks: «Selected track», «Loaded track is selected»,
// «Track card», «Only in this browser»). Test names are scenarios of the spec.

setupApp();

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

const cardStats = () => page.getByTestId('track-card-stats');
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
        await click(map, middle(WEST));
        await expect.element(cardOf('A')).toBeVisible();
        const view = { center: map.getCenter(), zoom: map.getZoom() };
        await click(map, middle(EAST));
        await expect.element(cardOf('B')).toBeVisible();
        // a click only selects: no page, and the map keeps its place
        expect(routePage().query()).toBeNull();
        expect({ center: map.getCenter(), zoom: map.getZoom() }).toEqual(view);
        await expect.poll(() => glowing(map)).toHaveLength(1);
        const b = features<LineString>(map, TRACK_LINES).find((f) => f.properties?.selected);
        expect(b?.geometry.coordinates[0][0]).toBeCloseTo(EAST[0].lng, 3);
        await expect.element(editPanel()).not.toBeInTheDocument();
        // the row of the selected track is marked in the list
        await expect
            .element(page.getByRole('list', { name: 'Tracks' }).getByRole('listitem').nth(1))
            .toHaveAttribute('data-selected');
    });

    test('Clear the selection', async () => {
        const { map } = await renderApp(tiles, `${VIEW}&nktk=${link('A', [WEST])}`);
        await expect.element(trackCard()).toBeVisible();
        await expect.poll(() => glowing(map)).toHaveLength(1);
        await click(map, PAST);
        await expect.element(trackCard()).not.toBeInTheDocument();
        await expect.poll(() => glowing(map)).toHaveLength(0);
    });

    test('Escape clears the selection', async () => {
        await renderApp(tiles, `${VIEW}&nktk=${link('A', [WEST])}`);
        await expect.element(trackCard()).toBeVisible();
        pressEscape();
        await expect.element(trackCard()).not.toBeInTheDocument();
    });

    test('the button «Close» of the card clears the selection', async () => {
        await renderApp(tiles, `${VIEW}&nktk=${link('A', [WEST])}`);
        await trackCard().getByRole('button', { name: 'Close' }).click();
        await expect.element(trackCard()).not.toBeInTheDocument();
    });

    test('Select from the list', async () => {
        const { map } = await renderApp(tiles, `${VIEW}&nktk=${link('A', [WEST])}/${link('B', [EAST])}`);
        // far from the tracks
        map.jumpTo({ center: [43, 42] });
        await page.getByRole('button', { name: 'B', exact: true }).click();
        await expect.element(cardOf('B')).toBeVisible();
        expect(routePage().query()).toBeNull();
        await expect.poll(() => map.getBounds().contains([EAST[0].lng, EAST[0].lat])).toBe(true);
    });

    test('Hidden track', async () => {
        const { map } = await renderApp(tiles, `${VIEW}&nktk=${link('A', [WEST])}`);
        await expect.element(trackCard()).toBeVisible();
        await page.getByRole('checkbox', { name: 'Show A' }).click();
        await expect.element(trackCard()).not.toBeInTheDocument();
        // the row of a hidden track shows the track again and selects it
        await page.getByRole('button', { name: 'A', exact: true }).click();
        await expect.element(cardOf('A')).toBeVisible();
        await expect.poll(() => features<LineString>(map, TRACK_LINES)).not.toHaveLength(0);
    });
});

describe('Loaded track is selected', () => {
    test('Track from a link', async () => {
        await renderApp(tiles, `${VIEW}&nktk=${link('Kazbek', [WEST])}`, { routePage: true, tracksOpen: false });
        await expect.element(pageOf('Kazbek')).toBeVisible();
        expect(trackCard().query()).toBeNull();
        await routePage().getByRole('button', { name: 'Save', exact: true }).click();
        await expect.element(cardOf('Kazbek')).toBeVisible();
        await expect.element(cardStats()).toHaveTextContent('1.00 km');
        expect(routePage().query()).toBeNull();
    });

    test('Track from a file', async () => {
        const { map } = await renderApp(tiles, VIEW);
        const gpx = '<gpx><trk><trkseg><trkpt lat="1" lon="2"/><trkpt lat="1.5" lon="2.5"/></trkseg></trk></gpx>';
        await userEvent.upload(page.getByTestId('track-file-input'), new File([gpx], 'walk.gpx'));
        await expect.element(trackCard()).toHaveAttribute('data-track', 'walk');
        // spec track-files, «Карта показывает трек из файла»
        await expect
            .poll(() => {
                const bounds = map.getBounds();
                return bounds.contains([2, 1]) && bounds.contains([2.5, 1.5]);
            })
            .toBe(true);
    });

    test('Restored tracks', async () => {
        const autosave = memoryAutosave();
        await renderApp(tiles, `${VIEW}&nktk=${link('Kept', [WEST])}`, { autosave });
        await expect.element(trackCard()).toBeVisible();
        await cleanup();
        await new Promise((resolve) => setTimeout(resolve, 50));
        const { map } = await renderApp(tiles, VIEW, { autosave });
        await expect.poll(() => features<LineString>(map, TRACK_LINES)).toHaveLength(1);
        await expect.element(page.getByRole('button', { name: 'Kept', exact: true })).toBeVisible();
        await expect.element(trackCard()).not.toBeInTheDocument();
    });
});

describe('Track card', () => {
    test('Numbers of the card', async () => {
        await renderApp(tiles, `${VIEW}&nktk=${link('Climb', [WEST])}`, { fetch: elevations });
        await expect.element(cardStats()).toHaveTextContent('1.00 km · ↑ 90 m · ↓ 0 m');
    });

    test('No elevation data', async () => {
        // the default network of the tests rejects each request
        await renderApp(tiles, `${VIEW}&nktk=${link('Climb', [WEST])}`);
        await expect.element(cardStats()).toHaveTextContent('1.00 km');
        await new Promise((resolve) => setTimeout(resolve, 100));
        expect(cardStats().element().textContent).toBe('1.00 km');
        expect(page.getByRole('alert').query()).toBeNull();
    });

    const names = () =>
        trackCard()
            .getByRole('button')
            .elements()
            .map((item) => item.getAttribute('aria-label') ?? item.textContent);
    const menuNames = async () => {
        await trackCard().getByRole('button', { name: 'More' }).click();
        const items = page.getByRole('menu').getByRole('menuitem');
        await expect.poll(() => items.elements().map((item) => item.textContent)).toContain('Save as KML');
        return items.elements().map((item) => item.textContent);
    };

    test('Actions of the card', async () => {
        await page.viewport(1280, 720);
        try {
            await renderApp(tiles, `${VIEW}&nktk=${link('Climb', [WEST])}`, { fetch: elevations });
            await expect
                .poll(names)
                .toEqual(['Save to your account', 'Close', 'Edit', 'Profile', 'GPX', 'Share', 'More', 'Delete']);
            const menu = await menuNames();
            expect(menu).toContain('Rename');
            expect(menu).not.toContain('Route page');
            expect(menu).not.toContain('Delete');
            await userEvent.keyboard('{Escape}');
            const profile = trackCard().getByRole('button', { name: 'Profile' });
            await profile.click();
            await expect.element(page.getByTestId('elevation-profile')).toBeVisible();
            await expect.element(profile).toHaveAttribute('aria-pressed', 'true');
            await trackCard().getByRole('button', { name: 'Delete' }).click();
            await expect.element(page.getByText('Track deleted')).toBeVisible();
            await expect.element(trackCard()).not.toBeInTheDocument();
        } finally {
            await page.viewport(414, 896);
        }
    });

    test('Card on a phone', async () => {
        await page.viewport(390, 844);
        try {
            await renderApp(tiles, `${VIEW}&nktk=${link('Climb', [WEST])}`, {
                fetch: elevations,
                shareSheet: async () => {},
            });
            await expect
                .poll(names)
                .toEqual(['Save to your account', 'Close', 'Edit', 'Profile', 'GPX', 'Share', 'More', 'Delete']);
            // one row
            const middles = ['Edit', 'Profile', 'GPX', 'Share', 'More', 'Delete'].map((name) => {
                const box = trackCard().getByRole('button', { name, exact: true }).element().getBoundingClientRect();
                return Math.round(box.top + box.height / 2);
            });
            expect(new Set(middles).size).toBe(1);
            // at the bottom of the map, and the map buttons of the corner stand above it
            const card = () => trackCard().element().getBoundingClientRect();
            await expect.poll(() => Math.round(844 - card().bottom)).toBe(12);
            const corner = document.querySelector('.maplibregl-ctrl-attrib');
            await expect.poll(() => corner?.getBoundingClientRect().bottom).toBeLessThanOrEqual(card().top);
        } finally {
            await page.viewport(414, 896);
        }
    });

    test('Card after the end of an edit', async () => {
        const { map } = await renderApp(tiles, VIEW);
        await newTrack(map, WEST);
        // no card while the line is in editing: the editor row has the numbers
        await expect.element(editPanel()).toBeVisible();
        expect(trackCard().query()).toBeNull();
        await finishEdit();
        await expect.element(cardOf('Oct 9, 1.00 km')).toBeVisible();
        expect(routePage().query()).toBeNull();
        await expect.element(cardStats()).toHaveTextContent('1.00 km');
    });
});

// Spec route-editing, «Download after an edit»
describe('Download after an edit', () => {
    test('Download after a new track', async () => {
        const { map } = await renderApp(tiles, VIEW, { tracksOpen: false });
        await newTrack(map, WEST);
        expect(
            editPanel()
                .getByRole('button', { name: /save|download|gpx/i })
                .query(),
        ).toBeNull();
        await finishEdit();
        await expect.element(trackCard().getByRole('button', { name: 'GPX' })).toBeVisible();
    });

    test('Download after an edit', async () => {
        const saved: string[] = [];
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
            saved.push(this.download);
        });
        try {
            const { map } = await renderApp(tiles, `${VIEW}&nktk=${link('Climb', [WEST])}`);
            await editTrack(map, middle(WEST));
            await finishEdit();
            await trackCard().getByRole('button', { name: 'GPX' }).click();
            await expect.poll(() => saved).toEqual(['Climb.gpx']);
        } finally {
            vi.restoreAllMocks();
        }
    });
});

// Spec route-page, «Upload at the press of the main button»: the storage gets a route only when somebody asks for its link
describe('Upload of the route', () => {
    const storage = () => {
        const uploads: string[] = [];
        const fetchFn: typeof fetch = async (input, init) => {
            const url = String(input);
            if (init?.method === 'POST' && url.startsWith(`${config.tracksStorageServer}/track/`)) {
                uploads.push(url.slice(url.lastIndexOf('/') + 1));
                return new Response();
            }
            return url.startsWith(config.tracksStorageServer) ? new Response() : elevations(input, init);
        };
        return { fetchFn, uploads };
    };

    test('Look at a route', async () => {
        const { fetchFn, uploads } = storage();
        const { map } = await renderApp(tiles, `${VIEW}&nktk=${link('A', [WEST])}/${link('B', [EAST])}`, {
            fetch: fetchFn,
        });
        await click(map, middle(EAST));
        await expect.element(cardStats()).toHaveTextContent('1.00 km · ↑ 90 m · ↓ 0 m');
        expect(uploads).toEqual([]);
        expect(location.pathname).not.toContain('/r/');
        await expect.poll(() => location.hash).toMatch(/m=/);
    });
});

describe('Colors and fonts of the UI kit', () => {
    test('Fonts of the interface', async () => {
        await renderApp(tiles, `${VIEW}&nktk=${link('Climb', [WEST])}`, { fetch: elevations });
        await expect.element(cardStats()).toHaveTextContent('1.00 km · ↑ 90 m · ↓ 0 m');
        const font = (element: Element) => getComputedStyle(element).fontFamily;
        expect(font(trackCard().getByRole('heading').element())).toContain('Jost Variable');
        expect(font(cardStats().element())).toContain('Golos Text Variable');
        // the names above are only a wish: these are the font files that the page has
        for (const name of ['Jost Variable', 'Golos Text Variable']) {
            expect(await document.fonts.load(`16px "${name}"`)).not.toHaveLength(0);
        }
    });

    test('Corners of the panels', async () => {
        await renderApp(tiles, `${VIEW}&nktk=${link('Climb', [WEST])}`, { fetch: elevations });
        await expect.element(trackCard()).toBeVisible();
        const radius = (element: Element) => getComputedStyle(element).borderTopLeftRadius;
        expect(radius(trackCard().element())).toBe('20px');
        await openTracks();
        expect(radius(page.getByTestId('track-list').element())).toBe('20px');
    });
});

describe('Only in this browser', () => {
    test('Text in the card and in the list', async () => {
        const { map } = await renderApp(tiles, `${VIEW}&nktk=${link('A', [WEST])}`);
        await expect.element(trackCard().getByText('Only in this browser')).toBeVisible();
        // one copy on the screen: the open list does not repeat the text of the card
        expect(page.getByTestId('tracks-saved').query()).toBeNull();
        await click(map, PAST);
        await openTracks();
        await expect.element(page.getByTestId('tracks-saved')).toHaveTextContent('Only in this browser');
    });
});

// Spec tracks, «Source of the card numbers», and spec route-editing, «Route numbers in the markup»
describe('Source of the card numbers', () => {
    // a line with a bend (the simplification of the link keeps it): 0.5 km up, then 0.5 km up
    const BEND = [P(41.69, 44.775), P(41.6945, 44.776), P(41.699, 44.775)];
    const STATS = { ascent: 600, descent: 431, time: 12104 };
    const numbered: SegmentRoute = { waypoints: [0, 2], legs: [{ state: 'routed', activity: 'hiking', stats: STATS }] };
    const routedLink = (route: SegmentRoute) =>
        saveNktk({ name: 'Routed', segments: [BEND], points: [], routes: [route] });
    // each request to the elevation service is counted
    function countingElevations() {
        let requests = 0;
        const fetchFn: typeof fetch = async (input, init) => {
            if (String(input) === config.elevationsServer) {
                requests += 1;
            }
            return elevations(input, init);
        };
        return { fetchFn, requests: () => requests };
    }

    test('Numbers of a routed track', async () => {
        const network = countingElevations();
        // two tracks in the link: the page of one track would ask for its profile
        const { map } = await renderApp(tiles, `${VIEW}&nktk=${routedLink(numbered)}/${link('B', [EAST])}`, {
            fetch: network.fetchFn,
        });
        await click(map, BEND[1]);
        await expect.element(cardStats()).toHaveTextContent('1.01 km · ↑ 600 m · ↓ 431 m');
        await new Promise((resolve) => setTimeout(resolve, 100));
        expect(network.requests()).toBe(0);
    });

    // the link keeps the numbers of the router: the card of the receiver shows them
    test('Numbers in a link', async () => {
        const [parsed] = parseNktk(routedLink(numbered));
        expect(parsed.routes?.[0]?.legs).toEqual(numbered.legs);
        await renderApp(tiles, `${VIEW}&nktk=${routedLink(numbered)}`, { fetch: elevations });
        await expect.element(cardStats()).toHaveTextContent('1.01 km · ↑ 600 m · ↓ 431 m');
    });

    test('Numbers after a reload', async () => {
        const db = memoryAutosave();
        await renderApp(tiles, `${VIEW}&nktk=${routedLink(numbered)}`, { fetch: elevations, autosave: db });
        await expect.element(cardStats()).toHaveTextContent('1.01 km · ↑ 600 m · ↓ 431 m');
        await expect.element(page.getByText('Only in this browser')).toBeVisible();
        await cleanup();
        const { map } = await renderApp(tiles, VIEW, { fetch: elevations, autosave: db });
        await click(map, BEND[1]);
        await expect.element(cardStats()).toHaveTextContent('1.01 km · ↑ 600 m · ↓ 431 m');
    });

    test('Track with a straight leg', async () => {
        const mixed: SegmentRoute = { waypoints: [0, 1, 2], legs: [numbered.legs[0], { state: 'straight' }] };
        await renderApp(tiles, `${VIEW}&nktk=${routedLink(mixed)}`, { fetch: elevations });
        await expect.element(cardStats()).toHaveTextContent('1.01 km · ↑ 90 m · ↓ 0 m');
        expect(cardStats().element().textContent).not.toContain('~');
    });

    test('Open profile', async () => {
        const network = countingElevations();
        // two tracks in the link: the page of one track would ask for its profile
        const { map } = await renderApp(tiles, `${VIEW}&nktk=${routedLink(numbered)}/${link('B', [EAST])}`, {
            fetch: network.fetchFn,
        });
        await click(map, BEND[1]);
        await expect.element(cardStats()).toHaveTextContent('1.01 km · ↑ 600 m · ↓ 431 m');
        await trackCard().getByRole('button', { name: 'Profile' }).click();
        // the numbers of the profile, the time of the router; one request for the profile and the card
        await expect.element(cardStats()).toHaveTextContent('1.01 km · ↑ 90 m · ↓ 0 m');
        expect(network.requests()).toBe(1);
    });

    test('Reverse drops the numbers', async () => {
        await renderApp(tiles, `${VIEW}&nktk=${routedLink(numbered)}`, { fetch: elevations });
        await expect.element(cardStats()).toHaveTextContent('1.01 km · ↑ 600 m · ↓ 431 m');
        await trackCard().getByRole('button', { name: 'More' }).click();
        await page.getByRole('menuitem', { name: 'Reverse' }).click();
        // the time uphill is not the time downhill: the numbers of the elevation API, now downhill
        await expect.element(cardStats()).toHaveTextContent('1.01 km · ↑ 0 m · ↓ 90 m');
        expect(cardStats().element().textContent).not.toContain('~');
    });
});
