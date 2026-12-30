import type { MapRef } from '@vis.gl/react-maplibre';
import { type ComponentProps, createRef } from 'react';
import { expect } from 'vitest';
import { cdp, type Locator, page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { App } from '@/App';
import { PROFILE_LAYERS } from '@/elevation/style';
import { maplibre, registerTileProtocols } from '@/map/maplibre';
import { type PlanRouteView, PlanRouteViewContext } from '@/route-3d/context';
import { EDIT_LAYERS } from '@/routing/edit-style';
import { TRACK_LAYERS } from '@/tracks/style';
import { fixtureBytes } from './bytes';
import { fakeStreetView } from './fake-street-view';
import { memoryAutosave } from './memory-autosave';
import placesBase64 from './places.pmtiles?bytes';
import type { FixtureTiles } from './tiles';
import trailsBase64 from './trails.pmtiles?bytes';

// The track network in browser tests: without a stub, each request to the storage or the proxy is a network error
// (the tests do not use the network)
const NO_NETWORK: typeof fetch = async (input) => {
    throw new TypeError(`no network in tests: ${String(input)}`);
};

interface RenderOptions {
    fetch?: typeof fetch;
    writeClipboard?: ComponentProps<typeof App>['writeClipboard'];
    router?: ComponentProps<typeof App>['router'];
    // the picture of a shared route; by default a small fake one
    drawCard?: ComponentProps<typeof App>['drawCard'];
    // the autosave storage; by default, a new empty in-memory storage for each render: renders of App on one page
    // do not see the tracks of each other, and the shared IndexedDB of the test page stays clean
    autosave?: ComponentProps<typeof App>['autosave'];
    // Street View: by default, a fake one without panoramas, because the tests do not go to Google
    streetView?: ComponentProps<typeof App>['streetView'];
    notice?: ComponentProps<typeof App>['notice'];
    // the named places for the name of a new track; by default none, and the name is the date NAME_DATE and the
    // length. Without this the name would depend on the tiles that the map has loaded at the time of a click.
    // 'map': the places of the map, as in the app
    places?: ComponentProps<typeof App>['places'] | 'map';
    // the file of places for the far zooms; by default, the small fixture PLACES
    placesFile?: TilesFile;
    // the file of the main trails for the far zooms; by default, the small fixture TRAILS
    trailsFile?: TilesFile;
    // the state of a first visit: no saved routing selection, so the default activity is on. By default the tests
    // start with routing «Off» (straight lines without a router), unless the test saved an activity itself
    firstVisit?: boolean;
    // the track list is open after the load (by default, yes): in the app it is closed until the Tracks button
    // (mock-up 4a, design polish-web-ui), but the tests of the list and the editor need it open
    tracksOpen?: boolean;
    // the return from the sign-in with Google, and the address to which the app goes for it
    signInReturn?: ComponentProps<typeof App>['signInReturn'];
    openPage?: ComponentProps<typeof App>['openPage'];
    // The page of the route of a link stays open. By default renderApp presses its «Add to tracks»: a link with
    // one track is the usual way of a test to put a track on the map
    routePage?: boolean;
    // the path of the address before the app starts, for example /r/<key>
    path?: string;
    // the share sheet of the system; by default none, as on a computer
    shareSheet?: ComponentProps<typeof App>['shareSheet'];
    // the origin of the site turns the usage statistics on; by default they are off, as on each other address
    statisticsOrigin?: string;
    // the 3D view on the page of a route; by default none, as for a flat route
    planRouteView?: PlanRouteView;
    // the date of the app; by default NAME_DATE, out of the New Year season (no snow)
    now?: Date;
}

// The date in the name of a new track without places («Oct 9, 1.57 km»); AUTO_NAME matches such a name
export const NAME_DATE = new Date(2026, 9, 9);
export const AUTO_NAME = /^Oct 9, [\d.]+ km$/;
// the menu button and the color button of the list row of such a track
export const AUTO_ACTIONS = /^Actions for Oct 9, [\d.]+ km$/;
export const AUTO_COLOR = /^Color of Oct 9, [\d.]+ km$/;

// the key of routing/activity.ts: an empty string is «Off»
const ROUTING_ACTIVITY_KEY = 'nakarte-web:routing-activity';

// The track list button of the top bar: «Tracks» and the number of tracks
export const tracksButton = () => page.getByRole('button', { name: /^Tracks( \d+)?$/ });

// A press of a button on the way of a test to its subject. The browser gives it at once. A click of Playwright waits for
// frames of the page, and with the map in software WebGL on a CI runner that was up to 6 s for one click. A click that
// is the subject of a test stays `locator.click()`: only it finds a button under another element.
export async function press(button: Locator) {
    await expect.element(button).toBeEnabled();
    (button.element() as HTMLElement).click();
}

const backButton = () => page.getByRole('button', { name: 'Back to the map' });
const addButton = () => page.getByTestId('route-page').getByRole('button', { name: 'Add to tracks' });

// Go from the page of a route to the map and keep the route: without «Add to tracks» a route of a link is not in the list
export async function leavePage() {
    await press(addButton().query() ? addButton() : backButton());
    await expect.element(backButton()).not.toBeInTheDocument();
}

// Open the track list if it is closed. The page of a route covers the button: the way goes over the map
export async function openTracks() {
    const button = tracksButton();
    await expect.poll(() => button.query() ?? backButton().query()).not.toBeNull();
    if (backButton().query()) {
        await leavePage();
    }
    await expect.element(button).toBeVisible();
    if (button.element().getAttribute('aria-expanded') !== 'true') {
        await press(button);
    }
    await expect.element(page.getByTestId('track-list')).toBeVisible();
}

// Expand the map attribution: in renderApp it is collapsed, as on each visit after the first one (a link of a collapsed
// attribution has no role)
export const openAttribution = () => page.getByTitle('Toggle attribution').click();

// Camera moves and appearances without animation, as in e2e (playwright.config.ts): a test waits for the end of each of
// them, and on a CI runner each frame of the map is slow
export const reduceMotion = (reduce = true) =>
    cdp().send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-motion', value: reduce ? 'reduce' : '' }],
    });

// The mouse of the browser stays where the last click of the test before left it: an element of the next App that comes
// under it is in the state :hover
const parkMouse = () => cdp().send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 0, y: 0 });

type TilesFile = Parameters<typeof registerTileProtocols>[2];

function fileInMemory(base64: string): TilesFile {
    const bytes = fixtureBytes(base64);
    return {
        getKey: () => 'fixture',
        getBytes: async (offset, length) => ({ data: bytes.slice(offset, offset + length).buffer as ArrayBuffer }),
    };
}

// The files for the far zooms. Near Kazbegi, the places are two huts, a campsite and water (scripts/places/fixture.mjs
// makes the file), the trails are a long one and a short one (scripts/trails/fixture.mjs)
const PLACES = fileInMemory(placesBase64);
const TRAILS = fileInMemory(trailsBase64);

// The terrain in browser tests: the production protocol handlers load it from a Blob worker past transformRequest, that
// is, from the network. The test handlers load it on the main thread through the fixture. The protocols are global: set them before each render of App
export async function fixtureTerrain(tiles: FixtureTiles, places: TilesFile = PLACES, trails: TilesFile = TRAILS) {
    registerTileProtocols(await maplibre, tiles.transformRequest, places, trails);
}

// The app changes the path to /r/<key>, and the next render of the same file starts from the path of the test page
const TEST_PATH = location.pathname;

// App with replaced tiles and a ready map. hash is the page address before the app starts (m=, l= …).
export async function renderApp(tiles: FixtureTiles, hash = '', options: RenderOptions = {}) {
    history.replaceState(null, '', `${options.path ?? TEST_PATH}${location.search}${hash}`);
    if (!options.firstVisit && localStorage.getItem(ROUTING_ACTIVITY_KEY) === null) {
        localStorage.setItem(ROUTING_ACTIVITY_KEY, '');
    }
    await fixtureTerrain(tiles, options.placesFile, options.trailsFile);
    await reduceMotion();
    await parkMouse();
    const mapRef = createRef<MapRef>();
    const screen = await render(
        <PlanRouteViewContext value={options.planRouteView ?? (async () => null)}>
            <App
                transformRequest={tiles.transformRequest}
                mapRef={mapRef}
                fetch={options.fetch ?? NO_NETWORK}
                writeClipboard={options.writeClipboard}
                router={options.router}
                drawCard={options.drawCard ?? (async () => new Blob(['card'], { type: 'image/jpeg' }))}
                autosave={options.autosave === undefined ? memoryAutosave() : options.autosave}
                streetView={options.streetView ?? fakeStreetView([]).api}
                notice={options.notice}
                signInReturn={options.signInReturn}
                openPage={options.openPage}
                shareSheet={options.shareSheet ?? null}
                statisticsOrigin={options.statisticsOrigin}
                places={options.places === 'map' ? undefined : (options.places ?? (() => []))}
                now={() => options.now ?? NAME_DATE}
            />
        </PlanRouteViewContext>,
    );
    await expect.poll(() => mapRef.current).not.toBeNull();
    // `idle` of the map comes only after the fade of the tiles and the labels (300 ms): the prop `fadeDuration` of
    // MapLibre is not a prop of App, so the test sets the field behind it
    if (mapRef.current) {
        mapRef.current.getMap()._fadeDuration = 0;
    }
    await expect.poll(() => mapRef.current?.getMap().loaded(), { timeout: 10_000 }).toBe(true);
    if (!options.routePage && backButton().query()) {
        await leavePage();
    }
    if (options.tracksOpen !== false) {
        await openTracks();
    }
    // biome-ignore lint/style/noNonNullAssertion: the line above waits until the map loads
    return { screen, map: mapRef.current!.getMap() };
}

const ALWAYS_THERE = new Set([
    'background',
    ...[...PROFILE_LAYERS, ...TRACK_LAYERS, ...EDIT_LAYERS].map((layer) => layer.id),
]);

// a style layer of the vector basemap or of the contours is `<code>-<name>` (Of-water, Ct-labels; layers/outdoor.ts,
// style.ts): the layer tests check which catalog layers are on the map, not how their style is made. A catalog code
// starts with a capital letter: the rule does not touch the custom layers (-cs…) and the service layers
// (street-view-coverage)
const STYLE_LAYER_OF_CODE = /^([A-Z][A-Za-z0-9]*)-[a-z]/;

// the codes of the map layers from bottom to top, without the gray background and the layers of the elevation
// profile, the tracks and the editor (they are always there, layers/style.ts); the style layers of one code give one
// code at the place of its first layer
export function mapLayerIds(map: { getStyle(): { layers: { id: string }[] } }) {
    const codes = map
        .getStyle()
        .layers.map((layer) => layer.id)
        .filter((id) => !ALWAYS_THERE.has(id))
        .map((id) => STYLE_LAYER_OF_CODE.exec(id)?.[1] ?? id);
    return codes.filter((code, index) => codes.indexOf(code) === index);
}
