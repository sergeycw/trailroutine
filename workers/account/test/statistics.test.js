import {createScheduledController} from 'cloudflare:test';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import worker from '../src/index.js';
import {ACCOUNT_EVENTS, BROWSER_EVENTS} from '../src/usage-events.js';
import {statisticsReport, statisticsSql} from '../statistics-report.js';
import {SITE, startService} from './service.js';

const ANNA = 'anna@example.com';
const DAY = 24 * 60 * 60 * 1000;

let service;

function count(events, options) {
    return service.send('POST', '/statistics', {body: {events}, ...options});
}

function countForAccount(events, options) {
    return service.send('POST', '/statistics/account', {body: {events}, ...options});
}

function at(time) {
    vi.useFakeTimers({toFake: ['Date'], now: Date.parse(time)});
}

beforeEach(async () => {
    service = await startService();
});

afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('Sums for all browsers', () => {
    it('Two browsers on one day', async () => {
        at('2027-01-05T10:00:00Z');
        const response = await count(['visit', 'new-browser']);
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ok: true});
        await count(['visit']);
        vi.setSystemTime(Date.parse('2027-01-06T00:00:01Z'));
        await count(['visit']);
        expect(await service.rows('eventCount')).toEqual([
            {day: '2027-01-05', event: 'new-browser', count: 1},
            {day: '2027-01-05', event: 'visit', count: 2},
            {day: '2027-01-06', event: 'visit', count: 1},
        ]);
    });

    it('parallel requests count each browser', async () => {
        await Promise.all(Array.from({length: 10}, () => count(['visit'])));
        expect(await service.rows('eventCount')).toMatchObject([{event: 'visit', count: 10}]);
    });

    it('A request with a cookie', async () => {
        const cookie = await service.signIn(ANNA);
        await service.env.DB.exec('update "user" set "lastVisitOn" = null');
        const response = await count(['visit'], {cookie});
        expect(response.status).toBe(200);
        expect(response.headers.getSetCookie()).toEqual([]);
        expect(await service.rows('accountEvent')).toEqual([]);
        expect(await service.rows('user')).toMatchObject([{lastVisitOn: null}]);
    });

    it('holds neither the address nor the name of the browser', async () => {
        const log = ['log', 'info', 'warn', 'error'].map((name) => vi.spyOn(console, name).mockReturnValue());
        await count(['visit'], {ip: '198.51.100.7', headers: {'User-Agent': 'Test Browser', 'Referer': SITE}});
        expect(Object.keys((await service.rows('eventCount'))[0])).toEqual(['day', 'event', 'count']);
        expect(log.flatMap((spy) => spy.mock.calls)).toEqual([]);
        expect(await service.rows('rateLimit')).toEqual([]);
    });
});

describe('Closed list of events', () => {
    it.each([
        ['an unknown name', {events: ['visit', 'mount-kazbek']}],
        ['a name of an object', {events: ['constructor']}],
        ['the same name twice', {events: ['visit', 'visit']}],
        ['an empty list', {events: []}],
        ['no list', {}],
        ['a text in place of the list', {events: 'visit'}],
        ['an object in the list', {events: [{visit: 1}]}],
        ['no JSON', 'visit'],
        ['a long body', {events: ['visit'], text: 'x'.repeat(600)}],
    ])('An unknown event: %s', async (_name, body) => {
        const cookie = await service.signIn(ANNA);
        for (const path of ['/statistics', '/statistics/account']) {
            const response = await service.send('POST', path, {body, cookie});
            expect(response.status).toBe(400);
            expect(await response.json()).toEqual({code: 'INVALID_REQUEST'});
        }
        expect(await service.rows('eventCount')).toEqual([]);
        expect(await service.rows('accountEvent')).toEqual([]);
    });

    it('takes the full list in one request', async () => {
        const cookie = await service.signIn(ANNA);
        expect((await count(BROWSER_EVENTS)).status).toBe(200);
        expect((await countForAccount(ACCOUNT_EVENTS, {cookie})).status).toBe(200);
        expect(await service.rows('eventCount')).toHaveLength(BROWSER_EVENTS.length);
        expect(await service.rows('accountEvent')).toHaveLength(ACCOUNT_EVENTS.length);
    });

    it('An event without a meaning for an account', async () => {
        const cookie = await service.signIn(ANNA);
        for (const event of ['new-browser', 'sign-in-opened']) {
            expect((await countForAccount([event], {cookie})).status).toBe(400);
        }
    });
});

describe('Actions of an account', () => {
    it('The order of the actions', async () => {
        at('2027-01-05T10:00:00Z');
        const cookie = await service.signIn(ANNA);
        const [{id}] = await service.rows('user');
        for (const [time, event] of [
            ['10:01', 'visit'],
            ['10:02', 'route-started'],
            ['10:05', 'route-finished'],
            ['10:07', 'route-started'],
        ]) {
            vi.setSystemTime(Date.parse(`2027-01-05T${time}:00Z`));
            // the body cannot name another account
            const response = await countForAccount([event], {cookie, body: {events: [event], userId: 'somebody'}});
            expect(response.status).toBe(200);
        }
        const rows = await service.rows('accountEvent');
        const row = {userId: id, day: '2027-01-05'};
        expect(rows.sort((a, b) => a.firstAt.localeCompare(b.firstAt))).toEqual([
            {...row, event: 'visit', count: 1, firstAt: '2027-01-05T10:01:00.000Z'},
            {...row, event: 'route-started', count: 2, firstAt: '2027-01-05T10:02:00.000Z'},
            {...row, event: 'route-finished', count: 1, firstAt: '2027-01-05T10:05:00.000Z'},
        ]);
        expect(await service.rows('eventCount')).toEqual([]);
    });

    it('Nobody is signed in', async () => {
        const response = await countForAccount(['visit']);
        expect(response.status).toBe(401);
        expect(await response.json()).toEqual({code: 'NOT_SIGNED_IN'});
        expect(await service.rows('accountEvent')).toEqual([]);
    });

    it('A closed account', async () => {
        const cookie = await service.signIn(ANNA);
        await countForAccount(['visit'], {cookie});
        await service.env.DB.exec(`update "user" set "closedAt" = '2027-01-05T10:00:00.000Z'`);
        expect((await countForAccount(['route-started'], {cookie})).status).toBe(401);
        expect(await service.rows('accountEvent')).toMatchObject([{event: 'visit'}]);
    });

    it('An account that closes during the request', async () => {
        const cookie = await service.signIn(ANNA);
        const {DB} = service.env;
        // the account closes right before the write of the events
        const closing = new Proxy(DB, {
            get(target, name) {
                if (name !== 'batch') {
                    return target[name].bind(target);
                }
                return async (statements) => {
                    await target.exec(`update "user" set "closedAt" = '2027-01-05T10:00:00.000Z'`);
                    return target.batch(statements);
                };
            },
        });
        service.env.DB = closing;
        await countForAccount(['visit'], {cookie});
        service.env.DB = DB;
        expect(await service.rows('user')).toMatchObject([{closedAt: '2027-01-05T10:00:00.000Z'}]);
        expect(await service.rows('accountEvent')).toEqual([]);
    });

    it('Old actions', async () => {
        at('2027-01-05T10:00:00Z');
        const cookie = await service.signIn(ANNA);
        await countForAccount(['visit'], {cookie});
        await count(['visit']);
        await service.env.DB.exec(`update "user" set "closedAt" = '2027-01-05T10:00:00.000Z'`);
        vi.setSystemTime(Date.parse('2028-01-05T03:17:00Z'));
        await worker.scheduled(createScheduledController(), service.env);
        expect(await service.rows('accountEvent')).toHaveLength(1);
        vi.setSystemTime(Date.now() + DAY);
        await worker.scheduled(createScheduledController(), service.env);
        expect(await service.rows('accountEvent')).toEqual([]);
        expect(await service.rows('eventCount')).toHaveLength(1);
        expect(await service.rows('user')).toHaveLength(1);
    });
});

describe('Protection of the statistics', () => {
    it.each([
        ['another site', 'https://evil.example'],
        ['the old address of the site', 'https://nakarte-routing.pages.dev'],
        ['the dev server', 'http://localhost:8769'],
        ['no Origin', null],
    ])('Another site: %s', async (_name, origin) => {
        const cookie = await service.signIn(ANNA);
        expect((await count(['visit'], {origin})).status).toBe(403);
        expect((await countForAccount(['visit'], {origin, cookie})).status).toBe(403);
        expect(await service.rows('eventCount')).toEqual([]);
        expect(await service.rows('accountEvent')).toEqual([]);
    });

    it('Too many events from one client', async () => {
        const ip = '198.51.100.8';
        const statuses = [];
        for (let i = 0; i < 61; i++) {
            statuses.push((await count(['visit'], {ip})).status);
        }
        expect(statuses.slice(0, 60).every((status) => status === 200)).toBe(true);
        expect(statuses[60]).toBe(429);
        // the sign-in of this client has its own counter
        expect((await service.call('GET', '/get-session', {ip})).status).toBe(200);
    });

    it('The statistics cannot be written', async () => {
        const log = vi.spyOn(console, 'error').mockReturnValue();
        const cookie = await service.signIn(ANNA);
        for (const table of ['eventCount', 'accountEvent']) {
            await service.env.DB.exec(
                `create trigger "broken ${table}" before insert on "${table}" begin select raise(abort, 'made by the test'); end`,
            );
        }
        for (const send of [count, countForAccount]) {
            const response = await send(['visit'], {cookie});
            expect(response.status).toBe(503);
            expect(await response.json()).toEqual({code: 'UNAVAILABLE'});
        }
        expect(log.mock.calls).toEqual([
            ['statistics: the events are not counted'],
            ['statistics: the events are not counted'],
        ]);
    });
});

describe('Report for the owner', () => {
    async function report(days) {
        const results = [];
        for (const sql of statisticsSql(days).split(';').filter((text) => text.trim())) {
            results.push((await service.env.DB.prepare(sql).all()).results);
        }
        return statisticsReport(...results);
    }

    it('The owner reads the statistics', async () => {
        const cookie = await service.signIn(ANNA);
        await count(['visit', 'new-browser']);
        await count(['visit']);
        await count(['visit']);
        await count(['route-started', 'search-used']);
        await countForAccount(['visit'], {cookie});
        await countForAccount(['visit'], {cookie});
        const text = await report(1);
        const today = new Date().toISOString().slice(0, 10);
        expect(text).toMatch(new RegExp(`browsers +new +returning\\n${today} +3 +1 +2\\n`, 'u'));
        expect(text).toMatch(new RegExp(`started a route .*\\n${today} +3 +1 +0 +0 +0 +0\\n`, 'u'));
        expect(text).toMatch(new RegExp(`${ANNA} {2}${today} {2}\\d\\d:\\d\\d visit x2\\n`, 'u'));
    });

    it('shows only the days of the question', async () => {
        await service.env.DB.exec(`insert into "eventCount" values ('2020-01-01', 'visit', 5)`);
        expect(await report(30)).not.toContain('2020-01-01');
        expect(await report(30)).toContain('no data');
    });

    it('has a column for every event', async () => {
        await count(BROWSER_EVENTS);
        const today = new Date().toISOString().slice(0, 10);
        const cells = (await report(1)).split('\n').filter((line) => line.startsWith(today));
        // the visit is in two tables, and returning is not an event
        const ones = cells.join(' ').split(/ +/u).filter((cell) => cell === '1');
        expect(ones).toHaveLength(BROWSER_EVENTS.length + 1);
    });

    it.each([0, -1, 401, 1.5, Number.NaN])('refuses %s days', (days) => {
        expect(() => statisticsSql(days)).toThrow('number of days');
    });
});
