import type { AccountErrorCode } from './api';

// The texts of the failures. Each code that a person can meet has its own text: «try again» does not help with a full
// account

const SAVE_ERRORS: Partial<Record<AccountErrorCode, string>> = {
    OFFLINE: 'Not saved, no connection',
    RATE_LIMITED: 'Not saved, wait a minute',
    TOO_MANY_ROUTES: 'Not saved, the account has 500 routes',
    STORAGE_FULL: 'Not saved, the account is full',
    ROUTE_TOO_LARGE: 'Not saved, the track is too large',
};

export const saveError = (code: AccountErrorCode) => SAVE_ERRORS[code] ?? 'Not saved, try again later';

const LOAD_ERRORS: Partial<Record<AccountErrorCode, string>> = {
    OFFLINE: 'No connection',
    RATE_LIMITED: 'Too many requests, wait a minute',
};

export const loadError = (code: AccountErrorCode) => LOAD_ERRORS[code] ?? 'The list did not load';
