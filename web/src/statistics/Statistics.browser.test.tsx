import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { cleanup } from 'vitest-browser-react';
import '@/index.css';
import { config } from '@/config';
import mapyczJson from '@/search/fixtures/mapycz-mtatsminda.json';
import { app, bookmark, button, openMapTracks, setupAccount, signedInService, withTrack } from '@/test/account-app';
import { type FakeAccount, fakeAccount } from '@/test/fake-account';
import { heatmapButton } from '@/test/layer-switcher';
import { click, editTrack, newTrack, routePage, trackCard } from '@/test/map-events';
import { memoryAutosave } from '@/test/memory-autosave';
import { press, renderApp } from '@/test/render-app';
import { A, B, C, D, line, VIEW } from '@/test/route-editor';
import { backend, ROUTE, SHOWN } from '@/test/route-page-app';
import { options as found, GPX, json, searchField, searchNetwork } from '@/test/search-app';
import { tiles } from '@/test/setup-app';

// The moment of each counted action in App on a real map. Test names are scenarios of the spec usage-statistics. The
// memory of the day and the requests have their own tests without a browser in statistics.test.ts.

setupAccount();

type Options = Parameters<typeof renderApp>[2];

const HEATMAP_OVERLAY = 'Sa';

// the names of the sums, without the visit that each start sends
const counted = (service: FakeAccount) =>
    service.statistics
        .filter(({ path }) => path === '/statistics')
        .flatMap(({ events }) => events)
        .filter((event) => event !== 'visit');

function start(service: FakeAccount, hash: string, next: typeof fetch = searchNetwork().fetch, options: Options = {}) {
    return renderApp(tiles, hash, {
        fetch: service.fetch(config.accountUrl, next),
        statisticsOrigin: config.siteOrigin,
        writeClipboard: async (text) => void (await text),
        ...options,
    });
}

const done = () => press(page.getByRole('button', { name: 'Done, finish editing' }));

describe('Path of a route', () => {
    test('Path of a new route', async () => {
        const service = fakeAccount();
        const { map } = await start(service, VIEW, backend().fetch);
        await newTrack(map, []);
        expect(counted(service)).toEqual([]);
        await click(map, A);
        expect(counted(service)).toEqual(['route-started']);
        await click(map, C);
        expect(counted(service)).toEqual(['route-started']);
        await done();
        expect(counted(service)).toEqual(['route-started', 'route-finished']);
        await press(trackCard().getByRole('button', { name: 'Share', exact: true }));
        const dialog = page.getByRole('dialog', { name: 'Share route' });
        expect(counted(service)).toHaveLength(2);
        await press(dialog.getByRole('button', { name: 'Copy link', exact: true }));
        await expect.poll(() => counted(service)).toEqual(['route-started', 'route-finished', 'route-shared']);
    });

    test('Ruler and a new route without a line', async () => {
        const service = fakeAccount();
        const { map } = await start(service, VIEW);
        await press(page.getByRole('button', { name: 'Measure distance' }));
        await click(map, A);
        await click(map, C);
        await userEvent.keyboard('{Escape}');
        await userEvent.keyboard('{Escape}');
        expect(counted(service)).toEqual([]);
        await expect.element(page.getByRole('button', { name: 'New track' }).first()).toBeVisible();
        await newTrack(map, [D]);
        await done();
        expect(counted(service)).toEqual(['route-started']);
    });

    test('Edit of an old route', async () => {
        const service = fakeAccount();
        const { map } = await start(service, `${VIEW}&nktk=${line('Walk', [A, B, C])}`);
        await editTrack(map, B);
        await done();
        // the link itself is one action, the edit of its route is none
        expect(counted(service)).toEqual(['link-opened']);
    });

    test('Save of a route', async () => {
        const service = signedInService();
        await app(service, { ...withTrack, signedIn: true, statisticsOrigin: config.siteOrigin });
        await bookmark().click();
        await expect.element(bookmark()).toHaveAttribute('data-saved');
        await expect.poll(() => counted(service)).toContain('route-saved');
        expect(service.statistics.filter(({ path }) => path === '/statistics/account').at(-1)?.events).toEqual([
            'route-saved',
        ]);
    });
});

describe('Features', () => {
    test('Route from a link', async () => {
        const service = fakeAccount();
        const storage = backend(ROUTE);
        await start(service, '#l=O', storage.fetch, { path: `/r/${storage.key}`, ...SHOWN });
        await expect.element(routePage()).toBeVisible();
        // the page shows the profile itself: that is not a press of the person
        await expect.element(page.getByTestId('profile-graph').first()).toBeInTheDocument();
        expect(counted(service)).toEqual(['link-opened']);
    });

    test('Track file', async () => {
        const service = fakeAccount();
        await start(service, VIEW);
        await userEvent.upload(page.getByTestId('track-file-input'), new File(['hello'], 'x.bin'));
        await expect.element(page.getByText(/x\.bin/)).toBeVisible();
        expect(counted(service)).toEqual([]);
        await userEvent.upload(page.getByTestId('track-file-input'), new File([GPX], 'walk.gpx'));
        await expect.poll(() => counted(service)).toEqual(['file-opened']);
        await press(trackCard().getByRole('button', { name: 'Profile', exact: true }));
        expect(counted(service)).toEqual(['file-opened', 'profile-opened']);
    });

    test('Search of a place', async () => {
        const service = fakeAccount();
        await start(service, VIEW, searchNetwork({ mapy: () => json(mapyczJson) }).fetch);
        await searchField().fill('mtatsminda');
        await expect.element(found().first()).toBeVisible();
        expect(counted(service)).toEqual([]);
        await found().first().click();
        await expect.poll(() => counted(service)).toEqual(['search-used']);
        const sent = JSON.stringify(service.statistics);
        expect(sent).not.toMatch(/mtatsminda|41\.|44\./iu);
    });

    test('Strava heatmap', async () => {
        const service = fakeAccount();
        await start(service, VIEW);
        (heatmapButton() as HTMLElement).click();
        await expect.poll(() => counted(service)).toEqual(['heatmap-on']);
        await cleanup();
        localStorage.removeItem('nakarte-web:statistics');
        service.statistics.length = 0;
        await start(service, `${VIEW}/${HEATMAP_OVERLAY}`);
        await expect.element(page.getByTestId('layers-button')).toBeVisible();
        expect(heatmapButton()?.getAttribute('aria-pressed')).toBe('true');
        expect(counted(service)).toEqual([]);
    });

    test('Sign-in window', async () => {
        const service = fakeAccount();
        await app(service, { statisticsOrigin: config.siteOrigin });
        await openMapTracks();
        await page.getByTestId('account-row').getByRole('button', { name: 'Sign in' }).click();
        await expect.poll(() => counted(service)).toEqual(['sign-in-opened']);
        expect(service.statistics.every(({ path }) => path === '/statistics')).toBe(true);
    });
});

describe('Start of the app', () => {
    test('First visit', async () => {
        const service = fakeAccount();
        await start(service, VIEW, undefined, { firstVisit: true });
        expect(service.statistics).toEqual([{ path: '/statistics', events: ['visit', 'new-browser'] }]);
        await cleanup();
        await start(service, VIEW);
        expect(service.statistics).toHaveLength(1);
    });

    test('Autosaved routes', async () => {
        const service = fakeAccount();
        const autosave = memoryAutosave();
        const { map } = await start(service, VIEW, undefined, { autosave });
        await newTrack(map, [A, C]);
        await done();
        await cleanup();
        localStorage.removeItem('nakarte-web:statistics');
        service.statistics.length = 0;
        await start(service, VIEW, undefined, { autosave });
        await expect.element(page.getByRole('list', { name: 'Tracks' }).getByRole('listitem')).toBeVisible();
        expect(service.statistics).toEqual([{ path: '/statistics', events: ['visit'] }]);
    });

    test('Not the site', async () => {
        const service = fakeAccount();
        const { map } = await start(service, VIEW, undefined, { statisticsOrigin: undefined });
        await newTrack(map, [A, C]);
        await done();
        expect(service.statistics).toEqual([]);
        expect(localStorage.getItem('nakarte-web:statistics')).toBeNull();
    });

    test('Service does not answer', async () => {
        const service = fakeAccount();
        service.failures.set('POST /statistics', 'offline');
        const { map } = await start(service, VIEW);
        await newTrack(map, [A, C]);
        await done();
        await expect.element(trackCard()).toBeVisible();
        expect(counted(service)).toEqual(['route-started', 'route-finished']);
        expect(page.getByRole('region', { name: /notifications/i }).query()?.textContent ?? '').toBe('');
    });
});

describe('Switch in the address', () => {
    test('Switch-off mark', async () => {
        const service = signedInService();
        localStorage.setItem('nakarte-web:account', '1');
        const { map } = await start(service, `${VIEW}&nostats`);
        expect(location.hash).not.toContain('nostats');
        expect(location.hash).toContain('l=O');
        await newTrack(map, [A, C]);
        await done();
        expect(service.statistics).toEqual([]);
    });

    test('Switch in an open tab', async () => {
        const service = fakeAccount();
        const { map } = await start(service, VIEW);
        expect(service.statistics).toHaveLength(1);
        location.hash = 'nostats';
        await expect.poll(() => localStorage.getItem('nakarte-web:no-statistics')).toBe('1');
        await expect.poll(() => location.hash).not.toContain('nostats');
        await newTrack(map, [A, C]);
        await done();
        expect(service.statistics).toHaveLength(1);
        expect(location.hash).not.toContain('nostats');
        location.hash = 'stats';
        await expect.poll(() => localStorage.getItem('nakarte-web:no-statistics')).toBeNull();
        await expect.element(button('New track')).toBeVisible();
    });
});
