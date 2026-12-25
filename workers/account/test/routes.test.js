import {beforeEach, describe, expect, it, vi} from 'vitest';
import {MAX_ACCOUNT_SIZE, MAX_DATABASE_SIZE, MAX_NKTK_LENGTH, MAX_ROUTES} from '../src/routes.js';
import {SITE, startService} from './service.js';

const ROUTE = {name: 'Omalo → Dochu', nktk: 'BASE64_-=/link', length: 12345, ascent: 678, outline: '_p~iF~ps|U_ulLnnqC'};
const MISSING = '00000000-0000-4000-8000-000000000000';
const ISO = expect.stringMatching(/^\d{4}-\d\d-\d\dT[\d:.]+Z$/u);

let service;
let anna;
let boris;

beforeEach(async () => {
    service = await startService();
    anna = await service.signIn('anna@example.com');
    boris = await service.signIn('boris@example.com');
});

async function ask(method, path, cookie, body, options) {
    const response = await service.send(method, path, {cookie, body, ...options});
    return [response.status, await response.json()];
}

async function save(cookie, fields = {}) {
    const [status, {route}] = await ask('POST', '/routes', cookie, {...ROUTE, ...fields});
    expect(status).toBe(201);
    return route;
}

async function names(cookie) {
    const [, {routes}] = await ask('GET', '/routes', cookie);
    return routes.map(({name}) => name);
}

// Fills the account past the API: many saves would be slow.
async function fill(count, size) {
    const [{id}] = await service.rows('user');
    await service.env.DB.prepare(
        `with recursive "n"("i") as (select 1 union all select "i" + 1 from "n" where "i" < ?1)
        insert into "route" ("id", "userId", "name", "size", "createdAt", "savedAt", "nktk")
        select 'filler-' || "i", ?2, 'filler', ?3, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', 'A' from "n"`,
    )
        .bind(count, id, size)
        .run();
}

describe('Own routes of a person', () => {
    it('Save and open', async () => {
        const saved = await save(anna);
        const {nktk, ...row} = ROUTE;
        expect(saved).toEqual({...row, id: expect.any(String), createdAt: ISO, savedAt: saved.createdAt});
        expect(await ask('GET', `/routes/${saved.id}`, anna)).toEqual([200, {route: {...saved, nktk}}]);
    });

    it('The list', async () => {
        expect(await ask('GET', '/routes', anna)).toEqual([200, {routes: []}]);
        vi.useFakeTimers({toFake: ['Date']});
        const first = await save(anna, {name: 'first'});
        vi.setSystemTime(Date.now() + 1000);
        const second = await save(anna, {name: 'second', length: undefined, ascent: null, outline: undefined});
        expect(second).toMatchObject({length: null, ascent: null, outline: null});
        // the newest save is the first, and there is no long string
        expect(await ask('GET', '/routes', anna)).toEqual([200, {routes: [second, first]}]);
        vi.useRealTimers();
    });

    it('Replace', async () => {
        vi.useFakeTimers({toFake: ['Date']});
        const saved = await save(anna);
        vi.setSystemTime(Date.now() + 1000);
        const next = {name: 'Shatili', nktk: 'NEW', length: 1, ascent: null, outline: null};
        const [status, {route}] = await ask('PUT', `/routes/${saved.id}`, anna, next);
        const {nktk, ...row} = next;
        expect([status, route]).toEqual([200, {...row, id: saved.id, createdAt: saved.createdAt, savedAt: ISO}]);
        expect(route.savedAt > saved.savedAt).toBe(true);
        expect((await ask('GET', `/routes/${saved.id}`, anna))[1].route.nktk).toBe(nktk);
        expect(await names(anna)).toEqual(['Shatili']);
        vi.useRealTimers();
    });

    it('Rename', async () => {
        const saved = await save(anna);
        const [status, {route}] = await ask('PATCH', `/routes/${saved.id}`, anna, {name: 'New', nktk: 'IGNORED'});
        expect([status, route]).toEqual([200, {...saved, name: 'New'}]);
        expect((await ask('GET', `/routes/${saved.id}`, anna))[1].route.nktk).toBe(ROUTE.nktk);
    });

    it('Delete', async () => {
        const saved = await save(anna);
        await save(anna, {name: 'other'});
        expect(await ask('DELETE', `/routes/${saved.id}`, anna)).toEqual([200, {ok: true}]);
        expect(await ask('GET', `/routes/${saved.id}`, anna)).toEqual([404, {code: 'ROUTE_NOT_FOUND'}]);
        expect(await ask('DELETE', `/routes/${saved.id}`, anna)).toEqual([404, {code: 'ROUTE_NOT_FOUND'}]);
        expect(await names(anna)).toEqual(['other']);
    });
});

describe('Routes are private', () => {
    it('A route of another person', async () => {
        const {id} = await save(anna);
        const requests = [
            ['GET', undefined],
            ['PUT', ROUTE],
            ['PATCH', {name: 'x'}],
            ['DELETE', undefined],
        ];
        for (const [method, body] of requests) {
            const foreign = await ask(method, `/routes/${id}`, boris, body);
            expect(foreign).toEqual([404, {code: 'ROUTE_NOT_FOUND'}]);
            expect(await ask(method, `/routes/${MISSING}`, boris, body)).toEqual(foreign);
        }
        expect(await names(boris)).toEqual([]);
        expect((await ask('GET', `/routes/${id}`, anna))[1].route).toMatchObject(ROUTE);
    });

    it('Nobody is signed in', async () => {
        const {id} = await save(anna);
        for (const [method, path] of [
            ['GET', '/routes'],
            ['POST', '/routes'],
            ['GET', `/routes/${id}`],
            ['PUT', `/routes/${id}`],
            ['PATCH', `/routes/${id}`],
            ['DELETE', `/routes/${id}`],
        ]) {
            const body = ['GET', 'DELETE'].includes(method) ? undefined : ROUTE;
            expect(await ask(method, path, undefined, body)).toEqual([401, {code: 'NOT_SIGNED_IN'}]);
        }
        expect(await service.rows('route')).toHaveLength(1);
    });

    it.each(['https://evil.example', null])('Another site: %s', async (origin) => {
        const {id} = await save(anna);
        for (const [method, path] of [
            ['GET', '/routes'],
            ['OPTIONS', '/routes'],
            ['POST', '/routes'],
            ['DELETE', `/routes/${id}`],
        ]) {
            const response = await service.send(method, path, {cookie: anna, body: ROUTE, origin});
            expect(response.status).toBe(403);
            expect(response.headers.get('Access-Control-Allow-Origin')).toBeNull();
        }
        expect(await service.rows('route')).toHaveLength(1);
    });

    it('lets the app send every method', async () => {
        const response = await service.send('OPTIONS', `/routes/${MISSING}`);
        expect(response.status).toBe(204);
        expect(response.headers.get('Access-Control-Allow-Origin')).toBe(SITE);
        expect(response.headers.get('Access-Control-Allow-Methods')).toBe('GET, POST, PUT, PATCH, DELETE');
    });

    it.each([
        ['DELETE', '/routes'],
        ['PUT', '/routes'],
        ['POST', `/routes/${MISSING}`],
        ['GET', '/routes/'],
        ['GET', '/routes/1'],
        ['GET', '/routes/{id}'],
        ['GET', '/routes/:id'],
        ['GET', `/routes/${MISSING}/`],
        ['GET', `/routes/${MISSING.replace('4', 'A')}`],
        ['GET', '/routes-of-others'],
    ])('answers 404 to an unknown operation: %s %s', async (method, path) => {
        expect(await ask(method, path, anna, method === 'GET' ? undefined : ROUTE)).toEqual([404, {code: 'NOT_FOUND'}]);
    });
});

describe('Limits of the routes', () => {
    it('The largest route', async () => {
        const nktk = 'x'.repeat(MAX_NKTK_LENGTH);
        // the longest other fields: the row still fits into D1
        const fields = {name: '\u{1F3D4}'.repeat(127), outline: '"'.repeat(1000)};
        const {id} = await save(anna, {nktk, ...fields});
        const [, {route}] = await ask('GET', `/routes/${id}`, anna);
        expect(route.nktk.length).toBe(MAX_NKTK_LENGTH);
        expect(route).toMatchObject(fields);
    });

    it.each([
        ['one letter', MAX_NKTK_LENGTH + 1],
        ['the whole body', MAX_NKTK_LENGTH + 100_000],
    ])('A route that is too large: %s', async (_name, length) => {
        const {id} = await save(anna);
        const body = {...ROUTE, nktk: 'x'.repeat(length)};
        expect(await ask('POST', '/routes', anna, body)).toEqual([413, {code: 'ROUTE_TOO_LARGE'}]);
        expect(await ask('PUT', `/routes/${id}`, anna, body)).toEqual([413, {code: 'ROUTE_TOO_LARGE'}]);
        expect((await ask('GET', `/routes/${id}`, anna))[1].route.nktk).toBe(ROUTE.nktk);
    });

    it('Too many routes', async () => {
        await fill(MAX_ROUTES - 2, 1);
        const saves = await Promise.all(Array.from({length: 5}, () => ask('POST', '/routes', anna, ROUTE)));
        expect(saves.filter(([status]) => status === 201)).toHaveLength(2);
        expect(saves.filter(([status]) => status !== 201)).toEqual(Array(3).fill([409, {code: 'TOO_MANY_ROUTES'}]));
        // replace still works, and the limit is not common for all
        const {id} = saves.find(([status]) => status === 201)[1].route;
        expect((await ask('PUT', `/routes/${id}`, anna, ROUTE))[0]).toBe(200);
        await save(boris);
    });

    it('The storage of the account is full', async () => {
        const {id} = await save(anna, {nktk: 'x'.repeat(100)});
        await fill(1, MAX_ACCOUNT_SIZE - 200);
        const larger = {...ROUTE, nktk: 'x'.repeat(201)};
        expect(await ask('POST', '/routes', anna, larger)).toEqual([409, {code: 'STORAGE_FULL'}]);
        expect(await ask('PUT', `/routes/${id}`, anna, larger)).toEqual([409, {code: 'STORAGE_FULL'}]);
        expect((await ask('PUT', `/routes/${id}`, anna, {...ROUTE, nktk: 'x'.repeat(200)}))[0]).toBe(200);
        await save(boris);
    });

    it('The database is almost full', async () => {
        const {id} = await save(anna);
        const {DB} = service.env;
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        const prepare = DB.prepare.bind(DB);
        const spy = vi
            .spyOn(DB, 'prepare')
            .mockImplementation((sql) =>
                sql === 'select 1' ? {run: async () => ({meta: {size_after: MAX_DATABASE_SIZE + 1}})} : prepare(sql),
            );
        expect(await ask('POST', '/routes', anna, ROUTE)).toEqual([503, {code: 'UNAVAILABLE'}]);
        expect(await ask('PUT', `/routes/${id}`, anna, {...ROUTE, name: 'x'})).toEqual([503, {code: 'UNAVAILABLE'}]);
        expect(String(log.mock.calls[0][0])).toContain('almost full');
        // the rest works: a new sign-in, reading and deletion
        await service.signIn('vera@example.com');
        expect(await names(anna)).toEqual([ROUTE.name]);
        expect((await ask('DELETE', `/routes/${id}`, anna))[0]).toBe(200);
        spy.mockRestore();
        log.mockRestore();
        // the size that D1 reports is a number
        expect((await DB.prepare('select 1').run()).meta.size_after).toBeGreaterThan(0);
    });

    it.each([
        ['not JSON', '{'],
        ['a list', '[]'],
        ['no name', {...ROUTE, name: undefined}],
        ['a blank name', {...ROUTE, name: ' '}],
        ['a long name', {...ROUTE, name: 'x'.repeat(256)}],
        ['a name with half a letter', '{"name": "\\ud83c", "nktk": "A"}'],
        ['no nktk', {...ROUTE, nktk: undefined}],
        ['an empty nktk', {...ROUTE, nktk: ''}],
        ['a foreign letter in nktk', {...ROUTE, nktk: 'AA<script>'}],
        ['a line break after nktk', {...ROUTE, nktk: 'AA\n'}],
        ['a negative length', {...ROUTE, length: -1}],
        ['a length with a fraction', {...ROUTE, length: 1.5}],
        ['an ascent in a string', {...ROUTE, ascent: '1'}],
        ['a long outline', {...ROUTE, outline: 'x'.repeat(1001)}],
        ['an outline outside ASCII', {...ROUTE, outline: 'ы'}],
    ])('refuses a wrong body: %s', async (_name, body) => {
        const {id} = await save(anna);
        expect(await ask('POST', '/routes', anna, body)).toEqual([400, {code: 'INVALID_REQUEST'}]);
        expect(await ask('PUT', `/routes/${id}`, anna, body)).toEqual([400, {code: 'INVALID_REQUEST'}]);
        expect(await ask('PATCH', `/routes/${id}`, anna, {name: ''})).toEqual([400, {code: 'INVALID_REQUEST'}]);
        expect((await ask('GET', `/routes/${id}`, anna))[1].route).toMatchObject(ROUTE);
    });

    it('takes no owner, id or date from the body', async () => {
        const users = await service.rows('user');
        const foreign = {userId: users[1].id, id: MISSING, createdAt: 'x', savedAt: 'x', size: 0};
        const saved = await save(anna, foreign);
        expect(saved.id).not.toBe(MISSING);
        expect((await service.rows('route'))[0]).toMatchObject({userId: users[0].id, size: ROUTE.nktk.length});
    });

    it('Request rate', async () => {
        const ip = '198.51.100.7';
        const statuses = [];
        for (let i = 0; i < 61; i++) {
            statuses.push((await service.send('GET', '/routes', {ip})).status);
        }
        expect(statuses.slice(0, 60).every((status) => status === 401)).toBe(true);
        expect(statuses[60]).toBe(429);
        // the counter of the sign-in is another one
        expect((await service.call('GET', '/get-session', {ip})).status).toBe(200);
    });
});

describe('Closed account and routes', () => {
    it('An account that closes during a request', async () => {
        const {id} = await save(anna);
        const db = service.env.DB;
        // the account closes between the session check and the statement of the route
        async function duringClosing(method, path, body) {
            await db.exec(`update "user" set "closedAt" = null, "lastVisitOn" = '2026-01-01'`);
            await db.exec(
                `create trigger close_now after update of "lastVisitOn" on "user" begin update "user" set "closedAt" = 'now' where "id" = new."id"; end`,
            );
            const answer = await ask(method, path, anna, body);
            await db.exec('drop trigger close_now');
            return answer;
        }
        expect(await duringClosing('GET', '/routes')).toEqual([200, {routes: []}]);
        expect(await duringClosing('POST', '/routes', ROUTE)).toEqual([401, {code: 'NOT_SIGNED_IN'}]);
        for (const [method, body] of [
            ['GET', undefined],
            ['PUT', {...ROUTE, name: 'x'}],
            ['PATCH', {name: 'x'}],
            ['DELETE', undefined],
        ]) {
            expect((await duringClosing(method, `/routes/${id}`, body))[0]).toBe(404);
        }
        expect(await service.rows('route')).toEqual([expect.objectContaining({name: ROUTE.name})]);
    });
});

describe('Logs', () => {
    it('hold nothing of a route when the database fails', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        await service.env.DB.exec(
            `create trigger broken before insert on "route" begin select raise(abort, 'made by the test'); end`,
        );
        expect(await ask('POST', '/routes', anna, ROUTE)).toEqual([503, {code: 'UNAVAILABLE'}]);
        const lines = log.mock.calls.flat().map((value) => `${value?.stack ?? value} ${value?.cause}`);
        expect(lines).not.toEqual([]);
        for (const value of [ROUTE.name, ROUTE.nktk, 'anna']) {
            expect(lines.join()).not.toContain(value);
        }
        log.mockRestore();
    });
});
