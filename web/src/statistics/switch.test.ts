import { expect, test } from 'vitest';
import { memoryStorage } from '@/test/memory-storage';
import { isSwitchedOff, takeSwitch } from './switch';

// Test names are scenarios of the spec usage-statistics

function page(hash: string, pathname = '/', search = '') {
    const addresses: string[] = [];
    const location = { hash, pathname, search };
    return {
        addresses,
        window: {
            location,
            history: { state: null, replaceState: (_: unknown, __: string, url: string) => addresses.push(url) },
        },
    };
}

test('Switch-off mark', () => {
    const storage = memoryStorage();
    const { window, addresses } = page('#nostats');
    takeSwitch(window, storage);
    expect(isSwitchedOff(storage)).toBe(true);
    expect(addresses).toEqual(['/']);
});

test('Switch back on', () => {
    const storage = memoryStorage();
    takeSwitch(page('#nostats').window, storage);
    const { window, addresses } = page('#stats');
    takeSwitch(window, storage);
    expect(isSwitchedOff(storage)).toBe(false);
    expect(addresses).toEqual(['/']);
});

test('Switch with the parameters of a link', () => {
    const KEY = 'AbCdEfGhIjKlMnOpQrStUv';
    const cases = [
        ['#m=15/41.69/44.785&nostats&l=O', '/', '/#m=15/41.69/44.785&l=O'],
        [`#nktl=${KEY}&nostats`, '/', `/#nktl=${KEY}`],
        ['#nostats&nktk=RAoCEAES_a-b==', '/', '/#nktk=RAoCEAES_a-b=='],
        ['#nktu=https%3A%2F%2Fexample.com%2Fa.gpx&nostats', '/', '/#nktu=https%3A%2F%2Fexample.com%2Fa.gpx'],
        ['#nostats', `/r/${KEY}`, `/r/${KEY}`],
    ];
    for (const [hash, path, expected] of cases) {
        const { window, addresses } = page(hash, path);
        takeSwitch(window, memoryStorage());
        expect(addresses).toEqual([expected]);
    }
});

test('An address without the switch stays as it is', () => {
    const storage = memoryStorage();
    for (const hash of ['', '#m=15/41.69/44.785&l=O', '#nktk=nostats', '#nktj=%7B%22n%22%3A%22stats%22%7D']) {
        const { window, addresses } = page(hash);
        takeSwitch(window, storage);
        expect(addresses).toEqual([]);
    }
    expect(isSwitchedOff(storage)).toBe(false);
});
