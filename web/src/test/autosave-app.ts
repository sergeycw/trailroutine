import type { Map as MaplibreMap } from 'maplibre-gl';
import { afterEach } from 'vitest';
import { page } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import '@/index.css';
import type { AutosaveStorage } from '@/autosave/autosave';
import { indexedDbStorage } from '@/autosave/idb';
import { type FakeRouter, fakeRouter } from '@/test/fake-router';
import { features, legs, P } from '@/test/map-events';
import { renderApp } from '@/test/render-app';
import { VIEW } from '@/test/route-editor';
import { setupApp, tiles } from '@/test/setup-app';
import { TRACK_LINES } from '@/tracks/style';

// The start of the browser tests of autosave in App on the real IndexedDB of Chromium. A "reload" is: unmount App (it
// writes the unsaved changes, as on pagehide) and render it again with a new connection to the same database. The real
// page reload is in e2e (e2e/autosave.spec.ts).

export const databases: string[] = [];

export function setupAutosave() {
    // before `setupApp`: the databases go away after the unmount of App, which writes to them
    afterEach(async () => {
        await Promise.all(
            databases.splice(0).map(
                (name) =>
                    new Promise<void>((resolve) => {
                        const request = indexedDB.deleteDatabase(name);
                        request.onsuccess = request.onerror = request.onblocked = () => resolve();
                    }),
            ),
        );
    });
    setupApp();
}

export const MOVED = P(41.6915, 44.783);

// IndexedDB with a unique name; the code counts the writes, so that the "reload" reads the database after them
export function database() {
    const name = `nakarte-web-test-${crypto.randomUUID()}`;
    databases.push(name);
    const pending = new Set<Promise<void>>();
    const open = (): AutosaveStorage => {
        const inner = indexedDbStorage(name);
        return {
            load: () => inner.load(),
            save: (record) => {
                const saved = inner.save(record);
                const settled = saved.catch(() => {});
                pending.add(settled);
                settled.finally(() => pending.delete(settled));
                return saved;
            },
        };
    };
    return { open, settled: () => Promise.all([...pending]) };
}

export type Db = ReturnType<typeof database>;

export async function start(db: Db, hash = VIEW, router: FakeRouter = fakeRouter({ auto: true }), activity = 'hiking') {
    localStorage.setItem('nakarte-web:routing-activity', activity);
    const app = await renderApp(tiles, hash, { router, autosave: db.open() });
    return { ...app, router };
}

// Reload: the old App goes away, its writes reach the database, and the new App reads it. The activity in the menu
// is different, to show that a leg is routed again with its own activity.
export async function reload(db: Db, hash = VIEW, router: FakeRouter = fakeRouter({ auto: true })) {
    await cleanup();
    await db.settled();
    return start(db, hash, router, 'mtb');
}

export function rows() {
    return page.getByRole('list', { name: 'Tracks' }).getByRole('listitem');
}

export async function trackMenu(name: string | RegExp, item: string) {
    await page.getByRole('button', { name: typeof name === 'string' ? `Actions for ${name}` : name }).click();
    await page.getByRole('menuitem', { name: item }).click();
}

export const lineFeatures = (map: MaplibreMap) => features<GeoJSON.LineString>(map, TRACK_LINES);
export const unrouted = (map: MaplibreMap) => legs(map).map((leg) => leg.properties?.unrouted);
