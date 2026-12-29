import { expect } from 'vitest';
import { page } from 'vitest/browser';
import '@/index.css';
import { config } from '@/config';
import { fakeRouter } from '@/test/fake-router';
import { P } from '@/test/map-events';
import { renderApp } from '@/test/render-app';
import { tiles } from '@/test/setup-app';
import type { LatLng, Waypoint } from '@/tracks/model';
import { saveNktk } from '@/tracks/nktk';

// The start of the browser tests of the elevation profile in App on a real MapLibre map (design
// add-web-elevation-profile, «Тесты»): the tiles are a fixture, the elevation API is a fetch stub (the elevation is a
// function of the latitude), the router is fake.

// Tbilisi, zoom 14 of the old client: a kilometer along the meridian ≈ 330 px. The raster basemap: see `VIEW` in route-editor.ts
export const VIEW = '#m=14/41.695/44.785&l=O';

// segments along the meridian of ≈ 1 km each (0.009° of latitude), the second one ≈ 1.2 km north of the first
export const SOUTH = [P(41.68, 44.78), P(41.689, 44.78)];

// the elevation is (latitude − 41.6) × 10 000: 41.68 → 800 m, 41.689 → 890 m; the climb along the meridian is even
export const height = (lat: number) => Math.round((lat - 41.6) * 10000 * 100) / 100;

export interface Api {
    fetch: typeof fetch;
    // the bodies of the requests to the elevation API
    requests: string[];
}

// An in-memory elevation API; respond gives a custom answer for a request body (error, 429, NULL)
export function elevationApi(respond?: (body: string, attempt: number) => Response | null): Api {
    const requests: string[] = [];
    const api: Api = {
        requests,
        fetch: async (input, init) => {
            if (String(input) !== config.elevationsServer) {
                throw new TypeError(`no network in tests: ${String(input)}`);
            }
            const body = String(init?.body);
            requests.push(body);
            const custom = respond?.(body, requests.length);
            if (custom) {
                return custom;
            }
            const rows = body.split('\n').map((row) => height(Number.parseFloat(row)).toFixed(2));
            return new Response(rows.join('\n'));
        },
    };
    return api;
}

export function trackLink(name: string, segments: LatLng[][], points: Waypoint[] = []) {
    return `${VIEW}&nktk=${saveNktk({ name, segments, points })}`;
}

export async function render(hash: string, api = elevationApi()) {
    localStorage.setItem('nakarte-web:routing-activity', 'hiking');
    const router = fakeRouter({ auto: true });
    const app = await renderApp(tiles, hash, { fetch: api.fetch, router });
    return { ...app, api, router };
}

export const profilePanel = () => page.getByTestId('elevation-profile');
export const stat = (key: string) => profilePanel().element().querySelector(`[data-stat="${key}"]`)?.textContent ?? '';

export async function trackMenu(name: string, item: string) {
    await page.getByRole('button', { name: `Actions for ${name}` }).click();
    await page.getByRole('menuitem', { name: item, exact: true }).click();
}

export async function openTrackProfile(name: string) {
    await trackMenu(name, 'Show elevation profile');
    await expect.poll(() => stat('distance')).not.toBe('');
}

// the first half of SOUTH is flat at 800 m, the second half (≈ 500 m) climbs 100 m: ≈ 20 %
export const flatThenClimb = (lat: number) => (lat <= 41.6845 ? 800 : 800 + ((lat - 41.6845) / 0.0045) * 100);

export function climbApi() {
    return elevationApi((body) => {
        const rows = body.split('\n').map((row) => flatThenClimb(Number.parseFloat(row)).toFixed(2));
        return new Response(rows.join('\n'));
    });
}
