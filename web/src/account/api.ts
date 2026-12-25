// Client of the account service (workers/account; contract: specs sign-in and saved-routes). The session is a cookie
// of account.trailroutine.com, so each request goes with credentials, and the service answers only to
// https://trailroutine.com: a dev server gets 403 without CORS headers, which fetch reports as a network error.

// The codes of the service that the interface tells apart, and three of the client: OFFLINE is a request without an
// answer, RATE_LIMITED is 429 of the rate limit (plain text without a code), UNAVAILABLE is everything else
const SERVICE_CODES = [
    'INVALID_REQUEST',
    'INVALID_CODE',
    'CODE_EXPIRED',
    'NOT_SIGNED_IN',
    'TOO_MANY_ATTEMPTS',
    'ACCOUNT_CLOSED',
    'SESSION_NOT_FRESH',
    'ROUTE_NOT_FOUND',
    'TOO_MANY_ROUTES',
    'STORAGE_FULL',
    'ROUTE_TOO_LARGE',
    'TOO_MANY_CODES',
    'EMAIL_UNAVAILABLE',
    'GOOGLE_UNAVAILABLE',
] as const;

export type AccountErrorCode = (typeof SERVICE_CODES)[number] | 'OFFLINE' | 'RATE_LIMITED' | 'UNAVAILABLE';

export class AccountError extends Error {
    readonly code: AccountErrorCode;

    constructor(code: AccountErrorCode) {
        super(code);
        this.code = code;
    }
}

export function errorCode(error: unknown): AccountErrorCode {
    return error instanceof AccountError ? error.code : 'UNAVAILABLE';
}

// The limits of the service (workers/account/src/routes.js)
export const MAX_NAME_LENGTH = 255;
export const MAX_NKTK_LENGTH = 1_900_000;
export const MAX_OUTLINE_LENGTH = 1000;

// A save of a large route on a slow phone network needs time; without a limit a dead connection would keep the
// bookmark in the waiting state for minutes
const TIMEOUT = 45_000;

export interface SavedRoute {
    id: string;
    name: string;
    // whole meters
    length: number | null;
    ascent: number | null;
    // picture of the line: saved-route.ts
    outline: string | null;
}

export interface RouteBody {
    name: string;
    nktk: string;
    length: number | null;
    ascent: number | null;
    outline: string | null;
}

export interface AccountApi {
    session(): Promise<string | null>;
    googleUrl(returnUrl: string): Promise<string>;
    sendCode(email: string): Promise<void>;
    signIn(email: string, otp: string): Promise<string>;
    signOut(): Promise<void>;
    closeAccount(): Promise<void>;
    list(): Promise<SavedRoute[]>;
    open(id: string): Promise<{ route: SavedRoute; nktk: string }>;
    create(body: RouteBody): Promise<SavedRoute>;
    replace(id: string, body: RouteBody): Promise<SavedRoute>;
    rename(id: string, name: string): Promise<SavedRoute>;
    // leaving: the page closes, and the request must outlive it
    remove(id: string, leaving?: boolean): Promise<void>;
}

async function readError(response: Response): Promise<AccountErrorCode> {
    const body: unknown = await response.json().catch(() => null);
    const code = (body as { code?: unknown } | null)?.code;
    const known = SERVICE_CODES.find((value) => value === code);
    if (known) {
        return known;
    }
    return response.status === 429 ? 'RATE_LIMITED' : 'UNAVAILABLE';
}

function readRoute(value: unknown): SavedRoute {
    const route = value as Partial<SavedRoute> | null | undefined;
    if (typeof route?.id !== 'string' || typeof route.name !== 'string') {
        throw new AccountError('UNAVAILABLE');
    }
    return {
        id: route.id,
        name: route.name,
        length: typeof route.length === 'number' ? route.length : null,
        ascent: typeof route.ascent === 'number' ? route.ascent : null,
        outline: typeof route.outline === 'string' ? route.outline : null,
    };
}

export function createAccountApi(url: string, fetchFn: typeof fetch): AccountApi {
    const request = async (method: string, path: string, body?: unknown, leaving = false) => {
        let response: Response;
        try {
            response = await fetchFn(`${url}${path}`, {
                method,
                credentials: 'include',
                keepalive: leaving,
                signal: leaving ? undefined : AbortSignal.timeout(TIMEOUT),
                ...(body === undefined
                    ? {}
                    : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
            });
        } catch {
            throw new AccountError('OFFLINE');
        }
        if (!response.ok) {
            throw new AccountError(await readError(response));
        }
        try {
            return (await response.json()) as Record<string, unknown>;
        } catch {
            // the connection broke in the middle of the answer
            throw new AccountError('OFFLINE');
        }
    };
    const readEmail = (answer: Record<string, unknown>) => {
        const email = (answer.user as { email?: unknown } | null | undefined)?.email;
        return typeof email === 'string' ? email : null;
    };
    const routePath = (id: string) => `/routes/${encodeURIComponent(id)}`;

    return {
        session: async () => readEmail(await request('GET', '/auth/get-session')),
        googleUrl: async (returnUrl) => {
            const { url: target } = await request('POST', '/auth/sign-in/social', {
                callbackURL: returnUrl,
                errorCallbackURL: returnUrl,
            });
            // the page goes to this address: nothing except https, javascript: in the first place
            if (typeof target !== 'string' || !target.startsWith('https://')) {
                throw new AccountError('GOOGLE_UNAVAILABLE');
            }
            return target;
        },
        sendCode: async (email) => {
            await request('POST', '/auth/email-otp/send-verification-otp', { email });
        },
        signIn: async (email, otp) =>
            readEmail(await request('POST', '/auth/sign-in/email-otp', { email, otp })) ?? email,
        signOut: async () => {
            await request('POST', '/auth/sign-out', {});
        },
        closeAccount: async () => {
            await request('POST', '/auth/close-account', {});
        },
        list: async () => {
            const { routes } = await request('GET', '/routes');
            if (!Array.isArray(routes)) {
                throw new AccountError('UNAVAILABLE');
            }
            return routes.map(readRoute);
        },
        open: async (id) => {
            const { route } = await request('GET', routePath(id));
            const nktk = (route as { nktk?: unknown } | undefined)?.nktk;
            if (typeof nktk !== 'string') {
                throw new AccountError('UNAVAILABLE');
            }
            return { route: readRoute(route), nktk };
        },
        create: async (body) => readRoute((await request('POST', '/routes', body)).route),
        replace: async (id, body) => readRoute((await request('PUT', routePath(id), body)).route),
        rename: async (id, name) => readRoute((await request('PATCH', routePath(id), { name })).route),
        remove: async (id, leaving) => {
            await request('DELETE', routePath(id), undefined, leaving);
        },
    };
}
