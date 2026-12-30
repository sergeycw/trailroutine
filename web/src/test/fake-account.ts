// The account service in memory, after the contract of workers/account (spec account). No imports: the browser tests
// and the e2e tests (another module system) use the same file

export interface FakeRoute {
    id: string;
    name: string;
    nktk: string;
    length: number | null;
    ascent: number | null;
    outline: string | null;
    createdAt: string;
    savedAt: string;
}

export interface FakeRequest {
    method: string;
    path: string;
    body?: Record<string, unknown>;
}

export interface FakeAnswer {
    status: number;
    body: unknown;
}

export const FAKE_CODE = '123456';

export function fakeAccount(options: { email?: string; routes?: { name: string; nktk: string }[] } = {}) {
    let email = options.email ?? null;
    let lastId = 0;
    let attempts = 3;
    const routes: FakeRoute[] = [];
    const requests: string[] = [];
    // the requests of the usage statistics, apart from the requests of the account: they need no sign-in
    const statistics: { path: string; events: string[] }[] = [];
    // the answers that a test sets: «METHOD /path» → an error code with its status, 'offline' for no answer, or
    // 'lost' for a request that the service did, but whose answer did not come
    const failures = new Map<string, { status: number; code: string } | 'offline' | 'lost'>();
    const closed = new Set<string>();

    const addRoute = (body: Record<string, unknown>): FakeRoute => {
        lastId += 1;
        const now = new Date(Date.UTC(2026, 11, 25, 12, 0, lastId)).toISOString();
        const route: FakeRoute = {
            id: `route-${lastId}`,
            name: String(body.name),
            nktk: String(body.nktk),
            length: (body.length as number) ?? null,
            ascent: (body.ascent as number) ?? null,
            outline: (body.outline as string) ?? null,
            createdAt: now,
            savedAt: now,
        };
        routes.unshift(route);
        return route;
    };
    for (const route of (options.routes ?? []).toReversed()) {
        addRoute(route);
    }

    const withoutLine = ({ nktk: _nktk, ...route }: FakeRoute) => route;
    const ok = (body: unknown = { ok: true }, status = 200): FakeAnswer => ({ status, body });
    const fail = (status: number, code: string): FakeAnswer => ({ status, body: { code } });

    function signIn(address: string): FakeAnswer {
        if (closed.has(address)) {
            return fail(403, 'ACCOUNT_CLOSED');
        }
        email = address;
        return ok({ user: { email } });
    }

    function answer({ method, path, body = {} }: FakeRequest): FakeAnswer {
        const operation = `${method} ${path}`;
        if (operation === 'GET /auth/get-session') {
            return ok({ user: email === null ? null : { email } });
        }
        if (operation === 'POST /auth/sign-in/social') {
            return ok({ url: 'https://accounts.google.com/o/oauth2/v2/auth?state=fake' });
        }
        if (operation === 'POST /auth/email-otp/send-verification-otp') {
            attempts = 3;
            return ok();
        }
        if (operation === 'POST /auth/sign-in/email-otp') {
            if (attempts === 0) {
                return fail(403, 'TOO_MANY_ATTEMPTS');
            }
            if (body.otp !== FAKE_CODE) {
                attempts -= 1;
                return fail(400, 'INVALID_CODE');
            }
            return signIn(String(body.email));
        }
        if (email === null) {
            return fail(401, 'NOT_SIGNED_IN');
        }
        if (operation === 'POST /auth/sign-out') {
            email = null;
            return ok();
        }
        if (operation === 'POST /auth/close-account') {
            closed.add(email);
            email = null;
            return ok();
        }
        if (operation === 'GET /routes') {
            return ok({ routes: routes.map(withoutLine) });
        }
        if (operation === 'POST /routes') {
            return ok({ route: withoutLine(addRoute(body)) }, 201);
        }
        const route = routes.find(({ id }) => path === `/routes/${id}`);
        if (!route) {
            return fail(404, 'ROUTE_NOT_FOUND');
        }
        if (method === 'GET') {
            return ok({ route });
        }
        if (method === 'DELETE') {
            routes.splice(routes.indexOf(route), 1);
            return ok();
        }
        // PATCH has only the name; PUT is a new save, and it goes to the top of the list
        Object.assign(route, body);
        if (method === 'PUT') {
            routes.splice(routes.indexOf(route), 1);
            routes.unshift(route);
        }
        return ok({ route: withoutLine(route) });
    }

    // null: the request does not get an answer
    function handle(request: FakeRequest): FakeAnswer | null {
        const operation = `${request.method} ${request.path}`;
        if (request.path === '/statistics' || request.path === '/statistics/account') {
            statistics.push({ path: request.path, events: request.body?.events as string[] });
            return failures.get(operation) === 'offline' ? null : ok();
        }
        requests.push(operation);
        const failure = failures.get(operation);
        if (failure === 'offline') {
            return null;
        }
        if (failure === 'lost') {
            answer(request);
            return null;
        }
        return failure ? fail(failure.status, failure.code) : answer(request);
    }

    return {
        routes,
        requests,
        statistics,
        failures,
        closed,
        handle,
        addRoute,
        signInAs: (address: string | null) => {
            email = address;
        },
        // the fetch of App: other addresses go to the next one
        fetch: (url: string, next: typeof fetch): typeof fetch => {
            return async (input, init) => {
                const target = String(input);
                if (!target.startsWith(`${url}/`)) {
                    return next(input, init);
                }
                const result = handle({
                    method: init?.method ?? 'GET',
                    path: target.slice(url.length),
                    body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
                });
                if (!result) {
                    throw new TypeError('Failed to fetch');
                }
                return Response.json(result.body, { status: result.status });
            };
        },
    };
}

export type FakeAccount = ReturnType<typeof fakeAccount>;
