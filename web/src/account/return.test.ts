import { expect, test, vi } from 'vitest';
import { memoryStorage } from '@/test/memory-storage';
import { type ReturnPurpose, returnUrl, takeSignInReturn, writeMarker } from './return';

const SAVE: ReturnPurpose = { kind: 'save', nktk: 'abc', asNew: false };
const HASH = '#m=14/42.6500/44.6200&l=Of';

function take(url: string, storage: Storage | null, now = 1000) {
    const { pathname, search, hash } = new URL(url, 'https://trailroutine.com');
    const replaceState = vi.fn();
    const result = takeSignInReturn({ pathname, search, hash }, { replaceState }, storage, now);
    return { result, address: replaceState.mock.calls[0]?.[2] };
}

test('an ordinary start does not touch the address', () => {
    expect(take('/#m=1/2/3', memoryStorage())).toEqual({ result: null, address: undefined });
    expect(take('/?x=1', null).result).toBeNull();
});

test('after Google the map position and the purpose come back once', () => {
    const storage = memoryStorage();
    writeMarker(storage, HASH, SAVE, 1000);
    expect(take('/', storage)).toEqual({ result: { error: null, purpose: SAVE }, address: `/${HASH}` });
    expect(take('/', storage).result).toBeNull();
});

test('the error leaves the address, other parameters stay', () => {
    const storage = memoryStorage();
    writeMarker(storage, HASH, { kind: 'list' }, 1000);
    expect(take('/?a=1&error=access_denied&error_description=no', storage)).toEqual({
        result: { error: 'access_denied', purpose: { kind: 'list' } },
        address: `/?a=1${HASH}`,
    });
    expect(take('/?error=ACCOUNT_CLOSED', memoryStorage()).result).toEqual({ error: 'ACCOUNT_CLOSED', purpose: null });
});

test('an old or broken marker is not a sign-in', () => {
    const storage = memoryStorage();
    writeMarker(storage, HASH, SAVE, 0);
    expect(take('/', storage, 2 * 60 * 60 * 1000).result).toBeNull();
    expect(take('/', memoryStorage({ 'nakarte-web:sign-in': '{"at":' })).result).toBeNull();
    expect(
        take('/', memoryStorage({ 'nakarte-web:sign-in': '{"at":1000,"hash":"","purpose":{"kind":"x"}}' })).result,
    ).toBeNull();
});

test('a track that does not fit in the storage keeps the sign-in without the save', () => {
    const storage = memoryStorage();
    const small: Storage = {
        ...storage,
        setItem: (key, value) => {
            if (value.length > 200) {
                throw new DOMException('quota', 'QuotaExceededError');
            }
            storage.setItem(key, value);
        },
    };
    writeMarker(small, HASH, { ...SAVE, nktk: 'a'.repeat(500) } as ReturnPurpose, 1000);
    expect(take('/', storage).result?.purpose).toEqual({ kind: 'list' });
});

test('Google returns to the start page without the position of the map', () => {
    expect(returnUrl).toBe('https://trailroutine.com/');
});
