import { describe, expect, test, vi } from 'vitest';
import { memoryStorage } from '@/test/memory-storage';
import { createStatistics, type StatisticsDeps } from './statistics';

// Test names are scenarios of the spec usage-statistics

const URL_OF_SERVICE = 'https://account.example';

interface Sent {
    path: string;
    events: string[];
    credentials?: RequestCredentials;
}

function setup(deps: Partial<StatisticsDeps> = {}) {
    const sent: Sent[] = [];
    const clock = { time: '2026-12-30T10:00:00Z' };
    const all: StatisticsDeps = {
        url: URL_OF_SERVICE,
        fetch: async (input, init) => {
            sent.push({
                path: String(input).slice(URL_OF_SERVICE.length),
                events: JSON.parse(String(init?.body)).events,
                credentials: init?.credentials,
            });
            return Response.json({ ok: true });
        },
        storage: memoryStorage(),
        newBrowser: false,
        privacyControl: false,
        now: () => new Date(clock.time),
        ...deps,
    };
    const start = (more: Partial<StatisticsDeps> = {}) => createStatistics({ ...all, ...more });
    return { sent, clock, start, storage: all.storage as Storage };
}

const anonymous = (events: string[]): Sent => ({ path: '/statistics', events, credentials: 'omit' });
const ofAccount = (event: string): Sent => ({ path: '/statistics/account', events: [event], credentials: 'include' });

describe('Sums of browsers', () => {
    test('First visit', () => {
        const { sent, start } = setup();
        start({ newBrowser: true }).visit();
        expect(sent).toEqual([anonymous(['visit', 'new-browser'])]);
    });

    test('Second start on one day', () => {
        const { sent, clock, start } = setup();
        start().visit();
        clock.time = '2026-12-30T23:59:59Z';
        const again = start();
        again.visit();
        again.count('search-used');
        again.count('search-used');
        expect(sent).toEqual([anonymous(['visit']), anonymous(['search-used'])]);
    });

    test('Next day', () => {
        const { sent, clock, start } = setup();
        start({ newBrowser: true }).visit();
        clock.time = '2026-12-31T00:00:01Z';
        start().visit();
        expect(sent).toEqual([anonymous(['visit', 'new-browser']), anonymous(['visit'])]);
    });

    test('Open tab on the next day', () => {
        const { sent, clock, start } = setup();
        const tab = start();
        tab.visit();
        clock.time = '2026-12-31T09:00:00Z';
        tab.count('route-started');
        expect(sent).toEqual([anonymous(['visit']), anonymous(['visit', 'route-started'])]);
    });

    test('Browser without storage', () => {
        const full = memoryStorage();
        full.setItem = () => {
            throw new DOMException('full', 'QuotaExceededError');
        };
        for (const storage of [null, full]) {
            const { sent, start } = setup({ storage, newBrowser: true });
            start().visit();
            start().count('route-started');
            expect(sent).toEqual([]);
        }
    });

    test('A broken memory of the day counts as an empty one', () => {
        for (const memory of ['{', 'null', '5', '{"day":"2026-12-30"}']) {
            const { sent, start, storage } = setup();
            storage.setItem('nakarte-web:statistics', memory);
            start().visit();
            expect(sent).toEqual([anonymous(['visit'])]);
        }
    });
});

describe('Actions of an account', () => {
    test('Action of a signed-in person', () => {
        const { sent, start, storage } = setup();
        storage.setItem('nakarte-web:account', '1');
        const statistics = start();
        statistics.visit();
        statistics.count('file-saved');
        statistics.count('file-saved');
        expect(sent).toEqual([
            anonymous(['visit']),
            ofAccount('visit'),
            anonymous(['file-saved']),
            ofAccount('file-saved'),
            ofAccount('file-saved'),
        ]);
    });

    test('No sign-in in this browser', () => {
        const { sent, start } = setup();
        const statistics = start();
        statistics.visit();
        statistics.count('sign-in-opened');
        statistics.count('route-shared');
        expect(sent.map(({ path }) => path)).toEqual(['/statistics', '/statistics', '/statistics']);
        expect(sent.every(({ credentials }) => credentials === 'omit')).toBe(true);
    });
});

describe('Switch and failures', () => {
    test('Switch-off mark', () => {
        const { sent, start, storage } = setup();
        storage.setItem('nakarte-web:account', '1');
        const statistics = start();
        storage.setItem('nakarte-web:no-statistics', '1');
        statistics.visit();
        statistics.count('route-started');
        expect(sent).toEqual([]);
        expect(storage.getItem('nakarte-web:statistics')).toBeNull();
        storage.removeItem('nakarte-web:no-statistics');
        statistics.count('route-started');
        expect(sent).toHaveLength(2);
    });

    test('Global Privacy Control', () => {
        const { sent, start, storage } = setup({ privacyControl: true });
        storage.setItem('nakarte-web:account', '1');
        start().visit();
        expect(sent).toEqual([]);
        expect(storage.getItem('nakarte-web:statistics')).toBeNull();
    });

    test('Not the site', () => {
        const { sent, start } = setup({ url: null });
        start().visit();
        expect(sent).toEqual([]);
    });

    test('Service does not answer', async () => {
        const rejected = vi.fn();
        process.on('unhandledRejection', rejected);
        let calls = 0;
        const { start } = setup({
            fetch: () => {
                calls += 1;
                return Promise.reject(new TypeError('Failed to fetch'));
            },
        });
        const statistics = start();
        expect(() => statistics.visit()).not.toThrow();
        await new Promise((resolve) => setTimeout(resolve, 0));
        // no second try: the browser counted this visit
        statistics.visit();
        expect(calls).toBe(1);
        expect(rejected).not.toHaveBeenCalled();
        process.off('unhandledRejection', rejected);
        const broken = setup({
            fetch: () => {
                throw new Error('blocked');
            },
        });
        expect(() => broken.start().visit()).not.toThrow();
    });
});
