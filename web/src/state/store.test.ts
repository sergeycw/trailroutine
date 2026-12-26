import { describe, expect, test } from 'vitest';
import { buildCatalog } from '@/layers/catalog';
import type { CustomLayerFields } from '@/layers/custom';
import { QUICK_OVERLAY_GROUPS } from '@/layers/quick-layers';
import { EMPTY_SETTINGS } from '@/layers/settings';
import { geoData } from '@/tracks/model';
import { createAppStore, savedSelection } from './store';

const catalog = buildCatalog({ pixelRatio: 1, language: 'en', corsProxyUrl: 'https://proxy.test/' });

function store(base = 'O') {
    return createAppStore({
        catalog,
        corsProxyUrl: 'https://proxy.test/',
        settings: EMPTY_SETTINGS,
        selection: { base, overlays: [] },
        view: { lat: 0, lng: 0, zoom: 1 },
    });
}

const OVERLAY: CustomLayerFields = {
    name: 'Custom',
    url: 'https://tiles.example.test/{z}/{x}/{y}.png',
    tms: false,
    scaleDependent: false,
    maxZoom: 18,
    isOverlay: true,
    isTop: true,
};

describe('выбор слоёв', () => {
    test('Сменить подложку: только подложки, оверлей подложкой не становится', () => {
        const s = store();
        s.getState().selectBase('Otm');
        expect(s.getState().selection.base).toBe('Otm');
        s.getState().selectBase('Wh');
        expect(s.getState().selection.base).toBe('Otm');
    });

    test('оверлей включается и выключается, подложка оверлеем не включается', () => {
        const s = store();
        s.getState().toggleOverlay('Wh');
        s.getState().toggleOverlay('L');
        expect(s.getState().selection.overlays).toEqual(['Wh']);
        s.getState().toggleOverlay('Wh');
        expect(s.getState().selection.overlays).toEqual([]);
    });
});

describe('свои слои', () => {
    test('Добавить свой слой: в списке, включён, с переводом шаблона', () => {
        const s = store();
        const code = s.getState().addCustomLayer(OVERLAY);
        expect(s.getState().settings.custom).toEqual([code]);
        expect(s.getState().selection.overlays).toEqual([code]);
        expect(s.getState().layers.get(code)?.source.tiles).toEqual(['https://tiles.example.test/{z}/{x}/{y}.png']);
    });

    test('новая подложка заменяет текущую', () => {
        const s = store();
        const code = s.getState().addCustomLayer({ ...OVERLAY, isOverlay: false });
        expect(s.getState().selection).toEqual({ base: code, overlays: [] });
    });

    test('изменение: новый код, включённый слой остаётся включённым, видимость в списке переезжает', () => {
        const s = store();
        const code = s.getState().addCustomLayer(OVERLAY);
        const next = s.getState().replaceCustomLayer(code, { ...OVERLAY, corsProxy: true });
        expect(next).not.toBe(code);
        expect(s.getState().settings.custom).toEqual([next]);
        expect(s.getState().settings.listed).toEqual({ [next]: true });
        expect(s.getState().selection.overlays).toEqual([next]);
        expect(s.getState().layers.get(next)?.source.tiles?.[0]).toMatch(/^https:\/\/proxy\.test\/https\//);
    });

    test('оверлей, ставший подложкой, выключается, как у старого клиента', () => {
        const s = store();
        const code = s.getState().addCustomLayer(OVERLAY);
        s.getState().replaceCustomLayer(code, { ...OVERLAY, isOverlay: false });
        expect(s.getState().selection).toEqual({ base: 'O', overlays: [] });
    });

    test('удалённая подложка — выбор возвращается к умолчанию', () => {
        const s = store();
        const code = s.getState().addCustomLayer({ ...OVERLAY, isOverlay: false });
        s.getState().removeCustomLayer(code);
        expect(s.getState().selection).toEqual({ base: 'Of', overlays: [] });
        expect(s.getState().layers.has(code)).toBe(false);
    });
});

describe('откат подложки', () => {
    test('OpenFreeMap недоступен: подложка OpenFreeMap уступает Tracestrack, оверлеи остаются', () => {
        const s = store('Of');
        s.getState().toggleOverlay('Sh');
        expect(s.getState().fallBackBase('Of')).toBe(true);
        expect(s.getState().selection).toEqual({ base: 'Tt', overlays: ['Sh'] });
        expect(s.getState().basemapFallback).toBe('Of');
        expect(savedSelection(s.getState())).toEqual({ base: 'Of', overlays: ['Sh'] });
    });

    test('Недоступны обе: дальше OpenStreetMap, сохраняется подложка, с которой начался откат', () => {
        const s = store('Of');
        s.getState().fallBackBase('Of');
        expect(s.getState().fallBackBase('Tt')).toBe(true);
        expect(s.getState().selection.base).toBe('O');
        expect(s.getState().basemapFallback).toBe('Of');
        expect(savedSelection(s.getState())).toEqual({ base: 'Of', overlays: [] });
        // OpenStreetMap has no fallback: its errors give a normal toast
        expect(s.getState().fallBackBase('O')).toBe(false);
        expect(s.getState().selection.base).toBe('O');
    });

    test('Нет ключа или квоты: подложка Tracestrack уступает OpenStreetMap, оверлеи остаются', () => {
        const s = store('Tt');
        s.getState().toggleOverlay('Sh');
        expect(s.getState().fallBackBase('Tt')).toBe(true);
        expect(s.getState().selection).toEqual({ base: 'O', overlays: ['Sh'] });
        expect(s.getState().basemapFallback).toBe('Tt');
        // the basemap that the fallback started from is saved
        expect(savedSelection(s.getState())).toEqual({ base: 'Tt', overlays: ['Sh'] });
    });

    test('ошибка тайлов прежней подложки после её смены не откатывает', () => {
        const s = store('L');
        expect(s.getState().fallBackBase('Tt')).toBe(false);
        expect(s.getState().selection.base).toBe('L');
        expect(s.getState().basemapFallback).toBeNull();
    });

    test('Выбор после отката: явная подложка и l= сбрасывают откат', () => {
        const s = store('Tt');
        s.getState().fallBackBase('Tt');
        s.getState().selectBase('L');
        expect(s.getState().basemapFallback).toBeNull();
        expect(savedSelection(s.getState())).toEqual({ base: 'L', overlays: [] });

        const o = store('Tt');
        o.getState().fallBackBase('Tt');
        o.getState().selectBase('O');
        expect(o.getState().basemapFallback).toBeNull();
        expect(savedSelection(o.getState())).toEqual({ base: 'O', overlays: [] });

        const t = store('Tt');
        t.getState().fallBackBase('Tt');
        t.getState().applyLayersParam({ selection: { base: 'O', overlays: [] }, custom: [] });
        expect(t.getState().basemapFallback).toBeNull();
        expect(savedSelection(t.getState())).toEqual({ base: 'O', overlays: [] });
    });

    test('после отката на другой подложке откат больше не при чём', () => {
        const s = store('Tt');
        s.getState().fallBackBase('Tt');
        const code = s.getState().addCustomLayer({ ...OVERLAY, isOverlay: false });
        expect(savedSelection(s.getState())).toEqual({ base: code, overlays: [] });
    });
});

describe('треки', () => {
    const tracksStore = store;
    const data = (name: string, fields = {}) => ({ name, segments: [], points: [], ...fields });

    test('цвет из ссылки сохраняется, без цвета — следующий по кругу', () => {
        const store = tracksStore();
        const added = store
            .getState()
            .addTracks([data('a'), data('b', { color: 4 }), data('c'), data('d', { color: 9 })]);
        expect(added.map((track) => track.color)).toEqual([0, 4, 1, 2]);
        expect(store.getState().addTracks([data('e')])[0].color).toBe(3);
    });

    test('видимость из ссылки, уникальные id', () => {
        const store = tracksStore();
        const [a, b] = store.getState().addTracks([data('a', { hidden: true }), data('b')]);
        expect([a.visible, b.visible]).toEqual([false, true]);
        expect(a.id).not.toBe(b.id);
    });

    test('правка и удаление', () => {
        const store = tracksStore();
        const [a, b] = store.getState().addTracks([data('a'), data('b')]);
        store.getState().updateTrack(a.id, { name: 'renamed', visible: false });
        expect(store.getState().tracks.map((t) => [t.name, t.visible])).toEqual([
            ['renamed', false],
            ['b', true],
        ]);
        store.getState().removeTracks([b.id]);
        expect(store.getState().tracks.map((t) => t.name)).toEqual(['renamed']);
    });
});

describe('Pinned basemaps', () => {
    test('a selection, a fallback and a link do not change the pins; a pin does', () => {
        const s = store('Tt');
        s.getState().fallBackBase('Tt');
        s.getState().selectBase('S2');
        s.getState().applyLayersParam({ selection: { base: 'P', overlays: ['Sr', 'Sh'] }, custom: [] });
        expect(s.getState().settings.pinned).toEqual(['Of', 'G', 'L']);
        // the heatmap of the link is the kind of the heatmap button; no basemap memory
        expect(s.getState().settings.quickLayers).toEqual({ Sa: 'Sr' });
        s.getState().togglePin('Otm');
        expect(s.getState().settings.pinned).toEqual(['Of', 'Otm', 'G', 'L']);
        const settings = s.getState().settings;
        // at the limit nothing changes, the settings are not written again
        s.getState().togglePin('Y');
        expect(s.getState().settings).toBe(settings);
        s.getState().togglePin('G');
        expect(s.getState().settings.pinned).toEqual(['Of', 'Otm', 'L']);
    });
});

describe('Pinned overlays', () => {
    test('a pin changes neither the map nor the pinned basemaps', () => {
        const s = store('Tt');
        s.getState().togglePin('Ct');
        s.getState().togglePin('Sh');
        expect(s.getState().settings.pinnedOverlays).toEqual(['Sh', 'Ct']);
        expect(s.getState().settings.pinned).toEqual(['Of', 'G', 'L']);
        expect(s.getState().selection.overlays).toEqual([]);
        const settings = s.getState().settings;
        // at the limit nothing changes, the settings are not written again
        s.getState().togglePin('Wh');
        expect(s.getState().settings).toBe(settings);
        s.getState().toggleOverlay('Sh');
        s.getState().togglePin('Sh');
        expect(s.getState().settings.pinnedOverlays).toEqual(['Ct']);
        expect(s.getState().selection.overlays).toEqual(['Sh']);
    });
});

describe('Heatmap in All layers', () => {
    const heatmaps = QUICK_OVERLAY_GROUPS[0];

    test('оверлей группы столбца встаёт вместо остальных её оверлеев, null выключает группу', () => {
        const s = store('Tt');
        s.getState().toggleOverlay('Sh');
        s.getState().toggleOverlay('Sa');
        s.getState().toggleOverlay('Sw');
        s.getState().setQuickOverlay(heatmaps, 'Sr');
        expect(s.getState().selection.overlays).toEqual(['Sh', 'Sr']);
        expect(s.getState().settings.quickLayers).toEqual({ Sa: 'Sr' });
        s.getState().setQuickOverlay(heatmaps, null);
        expect(s.getState().selection.overlays).toEqual(['Sh']);
        expect(s.getState().settings.quickLayers).toEqual({ Sa: 'Sr' });
        // a layer not from the group: nothing changes
        s.getState().setQuickOverlay(heatmaps, 'Sh');
        expect(s.getState().selection.overlays).toEqual(['Sh']);
    });
});

describe('Selected track', () => {
    const LINE = [
        { lat: 41.69, lng: 44.78 },
        { lat: 41.7, lng: 44.79 },
    ];

    test('a visible track of the list is selected with its segment; an unknown or hidden track is not', () => {
        const s = store();
        const [shown, hidden] = s
            .getState()
            .addTracks([geoData('Shown', { segments: [LINE] }), geoData('Hidden', { segments: [LINE], hidden: true })]);
        s.getState().selectTrack(shown.id, 0);
        expect(s.getState().selected).toEqual({ trackId: shown.id, segment: 0 });
        s.getState().selectTrack(hidden.id);
        expect(s.getState().selected).toBeNull();
        s.getState().selectTrack(shown.id);
        expect(s.getState().selected).toEqual({ trackId: shown.id, segment: null });
        s.getState().selectTrack('no such track');
        expect(s.getState().selected).toBeNull();
    });

    test('Hidden track', () => {
        const s = store();
        const [track] = s.getState().addTracks([geoData('Walk', { segments: [LINE] })]);
        s.getState().selectTrack(track.id);
        s.getState().updateTrack(track.id, { name: 'Renamed' });
        expect(s.getState().selected?.trackId).toBe(track.id);
        s.getState().updateTrack(track.id, { visible: false });
        expect(s.getState().selected).toBeNull();
    });

    test('a removed track is not selected, the removal of another track keeps the selection', () => {
        const s = store();
        const [a, b] = s.getState().addTracks([geoData('A', { segments: [LINE] }), geoData('B', { segments: [LINE] })]);
        s.getState().selectTrack(a.id);
        s.getState().removeTracks([b.id]);
        expect(s.getState().selected?.trackId).toBe(a.id);
        s.getState().removeTracks([a.id]);
        expect(s.getState().selected).toBeNull();
    });
});
