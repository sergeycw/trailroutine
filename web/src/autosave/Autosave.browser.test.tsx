import { describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import '@/index.css';
import {
    database,
    databases,
    lineFeatures,
    MOVED,
    reload,
    rows,
    setupAutosave,
    start,
    trackMenu,
    unrouted,
} from '@/test/autosave-app';
import { bend, fakeRouter } from '@/test/fake-router';
import { drag, editTrack, newTrack, pressEscape, waypoints } from '@/test/map-events';
import { memoryAutosave } from '@/test/memory-autosave';
import { openTracks, renderApp } from '@/test/render-app';
import { A, B, C, VIEW } from '@/test/route-editor';
import { tiles } from '@/test/setup-app';
import { type LatLng, TRACK_COLORS } from '@/tracks/model';
import { ARC_UNIT, saveNktk } from '@/tracks/nktk';
import type { AutosaveStorage } from './autosave';
import { legacySessionSource } from './legacy-session';

// Autosave of the tracks in App (the "reload" is in src/test/autosave-app.ts). The test titles are the scenarios of the
// spec tracks.

setupAutosave();

describe('Треки переживают перезагрузку', () => {
    const track = (name: string, points: LatLng[]) => saveNktk({ name, segments: [points], points: [] });
    const TWO = `${VIEW}&nktk=${track('First', [A, B])}/${track('Second', [B, C])}`;

    test('Список после перезагрузки', async () => {
        const db = database();
        await start(db, TWO);
        await expect.element(rows()).toHaveLength(2);
        const lengths = [...document.querySelectorAll('[data-testid="track-length"]')].map((el) => el.textContent);
        await page.getByRole('button', { name: 'Color of Second' }).click();
        await page.getByRole('button', { name: 'Color 4' }).click();
        await page.getByRole('checkbox', { name: 'Show Second' }).click();
        const { map } = await reload(db);
        await expect.element(rows()).toHaveLength(2);
        expect(
            rows()
                .elements()
                .map((row) => row.querySelector('button[aria-label^="Actions for"]')?.ariaLabel),
        ).toEqual(['Actions for First', 'Actions for Second']);
        expect([...document.querySelectorAll('[data-testid="track-length"]')].map((el) => el.textContent)).toEqual(
            lengths,
        );
        await expect.element(page.getByRole('checkbox', { name: 'Show First' })).toBeChecked();
        await expect.element(page.getByRole('checkbox', { name: 'Show Second' })).not.toBeChecked();
        await page.getByRole('checkbox', { name: 'Show Second' }).click();
        await expect
            .poll(() => lineFeatures(map).map((line) => line.properties?.color))
            .toEqual([TRACK_COLORS[0], TRACK_COLORS[3]]);
    });

    test('Свой цвет после перезагрузки', async () => {
        const db = database();
        await start(db, TWO);
        await expect.element(rows()).toHaveLength(2);
        await page.getByRole('button', { name: 'Color of Second' }).click();
        await page.getByRole('textbox', { name: 'Hex color' }).fill('#14b8a6');
        await userEvent.keyboard('{Enter}');
        const { map } = await reload(db);
        await expect.element(rows()).toHaveLength(2);
        await expect
            .poll(() => lineFeatures(map).map((line) => line.properties?.color))
            .toEqual([TRACK_COLORS[0], '#14b8a6']);
    });

    test('Удалённый трек', async () => {
        const db = database();
        await start(db, TWO);
        await expect.element(rows()).toHaveLength(2);
        await trackMenu('First', 'Delete');
        await expect.element(rows()).toHaveLength(1);
        await reload(db);
        await expect.element(rows()).toHaveLength(1);
        await expect.element(page.getByRole('button', { name: 'Second' })).toBeVisible();
    });

    test('Хранилище недоступно', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const denied: AutosaveStorage = {
            load: () => Promise.reject(new DOMException('denied', 'SecurityError')),
            save: () => Promise.reject(new DOMException('denied', 'SecurityError')),
        };
        const { map } = await renderApp(tiles, VIEW, { router: fakeRouter({ auto: true }), autosave: denied });
        await newTrack(map, [A, C]);
        pressEscape();
        pressEscape();
        await openTracks();
        await expect.element(rows()).toHaveLength(1);
        await cleanup();
        await renderApp(tiles, VIEW, { autosave: denied });
        await expect.element(page.getByRole('list', { name: 'Tracks' })).not.toBeInTheDocument();
        vi.restoreAllMocks();
    });
});

// Spec tracks, «Сохранённые сессии старого клиента не трогаются»: the database sessions in the schema of the old
// client (src/lib/session-state at commit 015be893), the markup uses keys of the nktk grid (routeMarkupKey)
describe('Сохранённые сессии старого клиента не трогаются', () => {
    const markupKey = ({ lat, lng }: LatLng) => `${Math.round(lat * ARC_UNIT)},${Math.round(lng * ARC_UNIT)}`;

    function writeLegacySession(name: string, data: unknown) {
        databases.push(name);
        return new Promise<void>((resolve, reject) => {
            const request = indexedDB.open(name, 1);
            request.onupgradeneeded = () => {
                const store = request.result.createObjectStore('sessionData', { keyPath: 'sessionId' });
                store.createIndex('mtime', 'mtime', { unique: false });
            };
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                const transaction = request.result.transaction('sessionData', 'readwrite');
                transaction.objectStore('sessionData').put({ sessionId: 'old', mtime: Date.now(), data });
                transaction.oncomplete = () => {
                    request.result.close();
                    resolve();
                };
                transaction.onabort = () => reject(transaction.error);
            };
        });
    }

    test('Сессия старого клиента', async () => {
        const name = `sessions-test-${crypto.randomUUID()}`;
        const [corner] = bend(A, C);
        await writeLegacySession(name, {
            hash: '#',
            tracks: saveNktk({ name: 'Old session', segments: [[A, corner, C]], points: [] }),
            trackNames: ['Old session'],
            routeMarkup: { legs: [[markupKey(A), markupKey(C), 'hiking']] },
        });
        const router = fakeRouter({ auto: true });
        localStorage.setItem('nakarte-web:routing-activity', 'mtb');
        const { map } = await renderApp(tiles, VIEW, {
            router,
            autosave: { ...memoryAutosave(), legacy: legacySessionSource(() => indexedDB, name) },
        });
        await expect.element(rows()).toHaveLength(1);
        await expect.element(page.getByRole('button', { name: 'Old session', exact: true })).toBeVisible();
        // the route point is hidden: only the ends are waypoints, and the leg is routed with the activity of the
        // session, not with the selected one
        await editTrack(map, A);
        await expect.poll(() => waypoints(map)).toHaveLength(2);
        expect(unrouted(map)).toEqual([false]);
        await drag(map, C, MOVED);
        await expect.poll(() => router.calls.length).toBe(1);
        expect(router.calls[0].activity.id).toBe('hiking');
    });
});
