import { describe, expect, test } from 'vitest';
import { buildCatalog } from '@/layers/catalog';
import { EMPTY_SETTINGS } from '@/layers/settings';
import { createAppStore } from '@/state/store';
import { fixtureBytes } from '@/test/bytes';
import { createTrackActions, type NoticeAction, nextPointName, pointCoordinates } from './actions';
import type { ExportedFile } from './export';
import archive from './fixtures/files/archive.zip?bytes';
import { geoData, type Waypoint } from './model';

// Track points through the list actions without a map (spec tracks, «Добавление точек трека», «Меню точки трека»)

function setup(
    writeClipboard: (text: Promise<string>) => Promise<void> = async () => {},
    fetch: typeof globalThis.fetch = globalThis.fetch,
) {
    const store = createAppStore({
        catalog: buildCatalog({ pixelRatio: 1, language: 'en', corsProxyUrl: 'https://proxy.test/' }),
        corsProxyUrl: 'https://proxy.test/',
        settings: EMPTY_SETTINGS,
        selection: { base: 'O', overlays: [] },
        view: { lat: 0, lng: 0, zoom: 1 },
    });
    const messages: string[] = [];
    const received: string[] = [];
    const actions = createTrackActions({
        store,
        sources: { fetch, corsProxyUrl: '', tracksStorageServer: '', elevationsServer: '' },
        notify: (title) => messages.push(title),
        location: () => ({ origin: '', pathname: '', hash: '' }),
        writeClipboard,
        openReceived: (route) => received.push(route.name),
    });
    const [track] = store.getState().addTracks([geoData('Walk', { hidden: true })]);
    const points = () => store.getState().tracks[0].points;
    return { store, actions, track, points, messages, received };
}

const named = (...names: string[]): Waypoint[] => names.map((name) => ({ lat: 0, lng: 0, name }));

describe('nextPointName', () => {
    test('Номер после наибольшего', () => {
        expect(nextPointName(named('003', 'Spring'))).toBe('004');
        expect(nextPointName(named('005', '002'))).toBe('006');
    });

    test('первый номер, номер с суффиксом, не номер', () => {
        expect(nextPointName([])).toBe('001');
        expect(nextPointName(named('007 camp'))).toBe('008');
        expect(nextPointName(named('1234', '12.5', '42'))).toBe('001');
    });

    test('после 999 — пустое', () => {
        expect(nextPointName(named('999'))).toBe('');
    });
});

describe('Добавление точек трека', () => {
    test('Поставить две точки: номера по порядку, трек становится видимым, окно названия открыто', () => {
        const { store, actions, track, points } = setup();
        actions.startAddPoint(track);
        expect(store.getState().tracks[0].visible).toBe(true);
        expect(store.getState().pointTool).toEqual({ kind: 'add', trackId: track.id });
        const first = actions.addPoint(track.id, { lat: 41.69, lng: 44.78 });
        expect(store.getState().pointDialog).toEqual({ trackId: track.id, point: first });
        actions.addPoint(track.id, { lat: 41.7, lng: 404.79 });
        // the longitude goes into ±180, as latlng.wrap() of the old client
        expect(points()).toEqual([
            { lat: 41.69, lng: 44.78, name: '001' },
            { lat: 41.7, lng: expect.closeTo(44.79), name: '002' },
        ]);
        actions.stopPointTool();
        expect(store.getState().pointTool).toBeNull();
    });
});

describe('Меню точки трека', () => {
    test('Переименовать точку, пустое название допустимо', () => {
        const { actions, track, points } = setup();
        const point = actions.addPoint(track.id, { lat: 41.69, lng: 44.78 }) as Waypoint;
        actions.renamePoint(track.id, point, 'Pass');
        expect(points()[0].name).toBe('Pass');
        actions.renamePoint(track.id, points()[0], '');
        expect(points()[0].name).toBe('');
    });

    test('Переместить точку: режим заканчивается', () => {
        const { store, actions, track, points } = setup();
        const point = actions.addPoint(track.id, { lat: 41.69, lng: 44.78 }) as Waypoint;
        actions.startMovePoint(track.id, point);
        actions.movePoint(track.id, point, { lat: 41.7, lng: 44.8 });
        expect(points()).toEqual([{ lat: 41.7, lng: 44.8, name: '001' }]);
        expect(store.getState().pointTool).toBeNull();
    });

    test('Удалить точку; пропавшая точка — ничего', () => {
        const { actions, track, points } = setup();
        const first = actions.addPoint(track.id, { lat: 41.69, lng: 44.78 }) as Waypoint;
        actions.addPoint(track.id, { lat: 41.7, lng: 44.79 });
        actions.removePoint(track.id, first);
        expect(points().map((point) => point.name)).toEqual(['002']);
        actions.removePoint(track.id, first);
        actions.renamePoint(track.id, first, 'Gone');
        expect(points().map((point) => point.name)).toEqual(['002']);
    });

    test('Скопировать координаты: пять знаков, долгота в ±180', async () => {
        const copied: string[] = [];
        const { actions, messages } = setup(async (text) => {
            copied.push(await text);
        });
        expect(pointCoordinates({ lat: 41.6912345, lng: 44.7812345 })).toBe('41.69123 44.78123');
        await actions.copyPointCoordinates({ lat: 41.6912345, lng: 404.7812345 });
        expect(copied).toEqual(['41.69123 44.78123']);
        expect(messages).toEqual(['Coordinates copied']);
    });

    test('буфер не дался — окно с координатами', async () => {
        const { store, actions } = setup(() => Promise.reject(new Error('denied')));
        await actions.copyPointCoordinates({ lat: -1.5, lng: -70.25 });
        expect(store.getState().copyFallback).toEqual({ title: 'Point coordinates', text: '-1.50000 -70.25000' });
    });
});

// Spec track-files, «GPX с высотами» («Save as GPX»): API requests go to a fake fetch, the file goes to a fake write
describe('GPX с высотами', () => {
    function withElevation(fetch: typeof globalThis.fetch, elevationTimeout?: number) {
        const store = createAppStore({
            catalog: buildCatalog({ pixelRatio: 1, language: 'en', corsProxyUrl: 'https://proxy.test/' }),
            corsProxyUrl: 'https://proxy.test/',
            settings: EMPTY_SETTINGS,
            selection: { base: 'O', overlays: [] },
            view: { lat: 0, lng: 0, zoom: 1 },
        });
        const messages: string[] = [];
        const saved: ExportedFile[] = [];
        const actions = createTrackActions({
            store,
            sources: { fetch, corsProxyUrl: '', tracksStorageServer: '', elevationsServer: 'https://elevation.test/' },
            notify: (title) => messages.push(title),
            location: () => ({ origin: '', pathname: '', hash: '' }),
            save: (file) => saved.push(file),
            elevationTimeout,
        });
        return { store, actions, messages, saved };
    }
    const walk = geoData('Walk', {
        segments: [
            [
                { lat: 41.7, lng: 44.78 },
                { lat: 41.71, lng: 44.79 },
            ],
        ],
        points: [{ lat: 41.69, lng: 44.77, name: 'Camp' }],
    });

    test('Сохранить с высотами: запрос — точки трека и отрезков, индикатор загрузки на время запроса', async () => {
        const bodies: string[] = [];
        let loadingDuringRequest = 0;
        const { store, actions, saved, messages } = withElevation(async (url, init) => {
            expect(url).toBe('https://elevation.test/');
            loadingDuringRequest = store.getState().loadingTracks;
            bodies.push(String(init?.body));
            return new Response('100.00\n200.00\nNULL');
        });
        const [track] = store.getState().addTracks([walk]);
        await actions.saveGpx(track);
        expect(bodies).toEqual(['41.690000 44.770000\n41.700000 44.780000\n41.710000 44.790000']);
        expect(loadingDuringRequest).toBe(1);
        expect(store.getState().loadingTracks).toBe(0);
        expect(messages).toEqual([]);
        expect(saved[0].filename).toBe('Walk.gpx');
        expect(saved[0].content).toContain('<ele>100.0</ele>');
        expect(saved[0].content).toContain('<ele>200.0</ele><time>');
        expect(saved[0].content.match(/<ele>/gu)).toHaveLength(2);
    });

    test('Сервис недоступен', async () => {
        const { store, actions, saved, messages } = withElevation(async () => {
            throw new TypeError('Failed to fetch');
        });
        const [track] = store.getState().addTracks([walk]);
        await actions.saveGpx(track);
        // the user needs the file without the network too: the same GPX without <ele>, no message
        // (design trim-track-menus)
        expect(messages).toEqual([]);
        expect(saved.map((file) => file.filename)).toEqual(['Walk.gpx']);
        expect(saved[0].content).not.toContain('<ele>');
        expect(saved[0].content).toContain('<trkpt lat="41.700000" lon="44.780000">');
        expect(store.getState().loadingTracks).toBe(0);
    });

    test('ответ не 200 — тот же GPX без высот', async () => {
        const { store, actions, saved, messages } = withElevation(async () => new Response('', { status: 503 }));
        const [track] = store.getState().addTracks([walk]);
        await actions.saveGpx(track);
        expect(messages).toEqual([]);
        expect(saved.map((file) => file.filename)).toEqual(['Walk.gpx']);
        expect(saved[0].content).not.toContain('<ele>');
    });

    test('API высот завис — по таймауту GPX без высот', async () => {
        const hanging: typeof fetch = (_url, init) =>
            new Promise((_resolve, reject) => {
                init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
            });
        const { store, actions, saved, messages } = withElevation(hanging, 20);
        const [track] = store.getState().addTracks([walk]);
        await actions.saveGpx(track);
        expect(messages).toEqual([]);
        expect(saved.map((file) => file.filename)).toEqual(['Walk.gpx']);
        expect(saved[0].content).not.toContain('<ele>');
        expect(store.getState().loadingTracks).toBe(0);
    });

    test('повторное нажатие, пока GPX собирается, второго файла не даёт', async () => {
        let answer!: () => void;
        const { store, actions, saved } = withElevation(
            () => new Promise((resolve) => (answer = () => resolve(new Response('1\n2\n3')))),
        );
        const [track] = store.getState().addTracks([walk]);
        const first = actions.saveGpx(track);
        await actions.saveGpx(track);
        answer();
        await first;
        expect(saved).toHaveLength(1);
    });

    test('KML — без высот и без запросов', async () => {
        let requests = 0;
        const { store, actions, saved } = withElevation(async () => {
            requests++;
            return new Response('');
        });
        const [track] = store.getState().addTracks([walk]);
        actions.saveKml(track);
        expect(requests).toBe(0);
        expect(saved.map((file) => file.filename)).toEqual(['Walk.kml']);
    });

    test('пустой трек — сообщение без запроса', async () => {
        let requests = 0;
        const { store, actions, saved, messages } = withElevation(async () => {
            requests++;
            return new Response('');
        });
        const [track] = store.getState().addTracks([geoData('Empty')]);
        await actions.saveGpx(track);
        expect(messages).toEqual(['Track is empty, nothing to save']);
        expect(requests).toBe(0);
        expect(saved).toEqual([]);
    });
});

// Spec tracks, «Undo of a track removal»: the list actions without a map and without the toast
describe('Undo of a track removal', () => {
    const A = { lat: 41.69, lng: 44.78 };
    const B = { lat: 41.7, lng: 44.79 };

    function list(...names: string[]) {
        const store = createAppStore({
            catalog: buildCatalog({ pixelRatio: 1, language: 'en', corsProxyUrl: 'https://proxy.test/' }),
            corsProxyUrl: 'https://proxy.test/',
            settings: EMPTY_SETTINGS,
            selection: { base: 'O', overlays: [] },
            view: { lat: 0, lng: 0, zoom: 1 },
        });
        const notices: { title: string; action?: NoticeAction }[] = [];
        const actions = createTrackActions({
            store,
            sources: { fetch: globalThis.fetch, corsProxyUrl: '', tracksStorageServer: '', elevationsServer: '' },
            notify: (title, _type, action) => notices.push({ title, action }),
            location: () => ({ origin: '', pathname: '', hash: '' }),
        });
        store.getState().addTracks(names.map((name) => geoData(name, { segments: [[A, B]] })));
        const tracks = () => store.getState().tracks;
        return { store, actions, notices, tracks, names: () => tracks().map((track) => track.name) };
    }

    test('Undo of one track', () => {
        const ctx = list('A', 'B', 'C');
        const removed = ctx.tracks()[1];
        ctx.actions.remove(removed);
        expect(ctx.names()).toEqual(['A', 'C']);
        expect(ctx.notices.map((notice) => notice.title)).toEqual(['Track deleted']);
        expect(ctx.notices[0].action?.label).toBe('Undo');
        ctx.notices[0].action?.run();
        // the same track at its old place: the id, the color and the segment arrays are the same
        expect(ctx.names()).toEqual(['A', 'B', 'C']);
        expect(ctx.tracks()[1]).toBe(removed);
    });

    test('Undo of all tracks', () => {
        const ctx = list('A', 'B', 'C');
        ctx.actions.removeAll();
        expect(ctx.names()).toEqual([]);
        expect(ctx.notices.map((notice) => notice.title)).toEqual(['3 tracks deleted']);
        ctx.notices[0].action?.run();
        expect(ctx.names()).toEqual(['A', 'B', 'C']);
    });

    test('Undo of hidden tracks', () => {
        const ctx = list('A', 'B', 'C');
        ctx.store.getState().updateTrack(ctx.tracks()[0].id, { visible: false });
        ctx.store.getState().updateTrack(ctx.tracks()[2].id, { visible: false });
        ctx.actions.removeHidden();
        expect(ctx.names()).toEqual(['B']);
        expect(ctx.notices.map((notice) => notice.title)).toEqual(['2 tracks deleted']);
        ctx.notices[0].action?.run();
        expect(ctx.names()).toEqual(['A', 'B', 'C']);
        expect(ctx.tracks().map((track) => track.visible)).toEqual([false, true, false]);
    });

    test('Undo after the list changed', () => {
        const ctx = list('A', 'B', 'C');
        ctx.actions.remove(ctx.tracks()[2]);
        ctx.actions.remove(ctx.tracks()[0]);
        ctx.store.getState().addTracks([geoData('D')]);
        // the older removal first: C goes to the end of the shorter list, then A goes to the start
        ctx.notices[0].action?.run();
        expect(ctx.names()).toEqual(['B', 'D', 'C']);
        ctx.notices[1].action?.run();
        expect(ctx.names()).toEqual(['A', 'B', 'D', 'C']);
        // a second press of the same «Undo» adds nothing
        ctx.notices[1].action?.run();
        expect(ctx.names()).toEqual(['A', 'B', 'D', 'C']);
    });

    test('Nothing to delete', () => {
        const ctx = list();
        ctx.actions.removeAll();
        ctx.actions.removeHidden();
        expect(ctx.notices).toEqual([]);
    });

    test('a pending leg of a restored track becomes unrouted', () => {
        const ctx = list('A');
        const [track] = ctx.tracks();
        ctx.store.getState().updateTrack(track.id, {
            segments: track.segments,
            routes: [{ waypoints: [0, 1], legs: [{ state: 'pending', activity: 'hiking' }] }],
        });
        ctx.actions.remove(ctx.tracks()[0]);
        ctx.notices[0].action?.run();
        expect(ctx.tracks()[0].routes?.[0]?.legs).toEqual([{ state: 'failed', activity: 'hiking' }]);
    });
});

// Spec tracks, «Карточка выбранного трека», and track-files, «Импорт файлов треков»
describe('Loaded tracks', () => {
    const gpx = (lat: number) =>
        new File(
            [`<gpx><trk><trkseg><trkpt lat="${lat}" lon="2"/><trkpt lat="${lat + 1}" lon="3"/></trkseg></trk></gpx>`],
            `route-${lat}.gpx`,
        );

    test('Файл с одним треком', async () => {
        const { store, actions, received } = setup();
        await actions.openFiles([gpx(10)]);
        const state = store.getState();
        // the track of setup is hidden and first in the list
        expect(state.tracks.map((track) => track.name)).toEqual(['Walk', 'route-10']);
        expect(state.selected?.trackId).toBe(state.tracks[1].id);
        // the page is only for a route from a link
        expect(received).toEqual([]);
        expect(state.routePage).toBeNull();
    });

    test('Several files', async () => {
        const { store, actions } = setup();
        await actions.openFiles([gpx(10), gpx(20)]);
        expect(store.getState().tracks.map((track) => track.name)).toEqual(['Walk', 'route-10', 'route-20']);
        expect(store.getState().selected).toBeNull();
    });

    // Spec track-files, «Name of an imported track»
    const named = (name: string) =>
        `<gpx><trk>${name}<trkseg><trkpt lat="1" lon="2"/><trkpt lat="2" lon="3"/></trkseg></trk></gpx>`;
    const answers = (body: string) => async () => new Response(body);
    const FILE_NAME = '2025-10-10_2625872891_National Park Sabaduri - komoot.gpx';

    test('Name inside the file', async () => {
        const { store, actions } = setup();
        await actions.openFiles([new File([named('<name>Omalo to Dochu</name>')], FILE_NAME)]);
        expect(store.getState().tracks[1].name).toBe('Omalo to Dochu');
    });

    test('File name without a name inside', async () => {
        const { store, actions } = setup();
        await actions.openFiles([new File([named('')], FILE_NAME)]);
        const [, track] = store.getState().tracks;
        expect(track.name).toBe('National Park Sabaduri');
        // the fields of the import do not go into the list and into the saved tracks
        expect(track).not.toHaveProperty('fileName');
        expect(track).not.toHaveProperty('nameInFile');
    });

    test('Files in an archive', async () => {
        const { store, actions } = setup();
        await actions.openFiles([new File([fixtureBytes(archive) as BlobPart], 'archive.zip')]);
        expect(store.getState().tracks.map((track) => track.name)).toEqual(['Walk', 'трек', 'track', 'юникод']);
    });

    test('Файл по ссылке', async () => {
        const url = `https://example.test/${encodeURIComponent(FILE_NAME)}`;
        const { store, actions } = setup(undefined, answers(named('')));
        await actions.openUrl(url);
        expect(store.getState().tracks[1].name).toBe('National Park Sabaduri');
    });

    test('Links of the old client keep the file name', async () => {
        const url = `https://example.test/${encodeURIComponent(FILE_NAME)}`;
        const { store, received, actions } = setup(undefined, answers(named('<name>Omalo</name>')));
        const nktu = encodeURIComponent(url);
        await actions.openTrackParams([['nktu', [nktu]]], false);
        await actions.openUrl(`https://nakarte.me/#nktu=${nktu}`);
        // the address opens the page of the route, the search adds the route to the list
        expect(received).toEqual([FILE_NAME]);
        expect(store.getState().tracks.map((track) => track.name)).toEqual(['Walk', FILE_NAME]);
    });

    test('Карта показывает трек из файла', async () => {
        const { store, actions } = setup();
        await actions.openFiles([gpx(10), gpx(20)]);
        // the bounds of the tracks of both files
        expect(store.getState().boundsRequest?.bounds).toEqual({ south: 10, west: 2, north: 21, east: 3 });
    });

    test('a file opened while a line is in editing does not move the map', async () => {
        const { store, actions, track } = setup();
        store.getState().setRouteEdit({ trackId: track.id, segment: 0 } as never);
        await actions.openFiles([gpx(10)]);
        expect(store.getState().selected).toBeNull();
        expect(store.getState().tracks).toHaveLength(2);
        expect(store.getState().boundsRequest).toBeNull();
    });
});
