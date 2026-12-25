import { describe, expect, test, vi } from 'vitest';
import { createAccountApi, errorCode } from './api';

const URL = 'https://account.example';

function api(answer: () => Response | Promise<Response>) {
    const fetchFn = vi.fn<typeof fetch>(async () => answer());
    return { fetchFn, api: createAccountApi(URL, fetchFn) };
}
const failure = (promise: Promise<unknown>) => promise.then(() => 'no error', errorCode);

test('every request has the cookies and JSON', async () => {
    const { fetchFn, api: account } = api(() => Response.json({ ok: true }));
    await account.sendCode('a@example.com');
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe(`${URL}/auth/email-otp/send-verification-otp`);
    expect(init).toMatchObject({ method: 'POST', credentials: 'include', body: '{"email":"a@example.com"}' });
    expect(init?.headers).toEqual({ 'Content-Type': 'application/json' });
});

test('a deletion outlives the page', async () => {
    const { fetchFn, api: account } = api(() => Response.json({ ok: true }));
    await account.remove('a/b', true);
    expect(fetchFn.mock.calls[0]).toMatchObject([`${URL}/routes/a%2Fb`, { method: 'DELETE', keepalive: true }]);
});

describe('errors', () => {
    test('the code of the service', async () => {
        const { api: account } = api(() => Response.json({ code: 'ACCOUNT_CLOSED' }, { status: 403 }));
        expect(await failure(account.signIn('a@example.com', '123456'))).toBe('ACCOUNT_CLOSED');
    });

    test('no answer is OFFLINE, plain 429 is RATE_LIMITED, an unknown answer is UNAVAILABLE', async () => {
        expect(await failure(api(() => Promise.reject(new TypeError('Failed to fetch'))).api.list())).toBe('OFFLINE');
        expect(await failure(api(() => new Response('slow down', { status: 429 })).api.list())).toBe('RATE_LIMITED');
        expect(await failure(api(() => new Response('<html>', { status: 502 })).api.list())).toBe('UNAVAILABLE');
        expect(await failure(api(() => Response.json({ code: 'NEW' }, { status: 400 })).api.list())).toBe(
            'UNAVAILABLE',
        );
        expect(await failure(api(() => Response.json({ routes: [{}] })).api.list())).toBe('UNAVAILABLE');
    });

    test('the page goes only to an https address', async () => {
        const { api: account } = api(() => Response.json({ url: 'javascript:alert(1)' }));
        expect(await failure(account.googleUrl('https://trailroutine.com/'))).toBe('GOOGLE_UNAVAILABLE');
    });
});
