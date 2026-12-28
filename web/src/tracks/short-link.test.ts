import { describe, expect, test, vi } from 'vitest';
import { openShortLink, shortLink, shortLinkKey } from './short-link';

const KEY = 'abcdefghij_KLMNOP-1234';

function open(address: string) {
    const replaceState = vi.fn();
    openShortLink(new URL(address), { replaceState });
    return replaceState.mock.calls.map((call) => call[2]);
}

describe('short link of a route', () => {
    test('the link has only the key', () => {
        const link = shortLink('https://trailroutine.com', KEY);
        expect(link).toBe(`https://trailroutine.com/r/${KEY}`);
        expect(shortLinkKey(new URL(link).pathname)).toBe(KEY);
    });

    // the old address of the site turns it into the link that its move takes along (spec clone-hosting)
    test('Short link on the old address', () => {
        expect(open(`https://nakarte-routing.pages.dev/r/${KEY}`)).toEqual([`/#nktl=${KEY}`]);
        expect(open(`https://trailroutine.com/r/${KEY}/?fbclid=1#m=10/41/44`)).toEqual([
            `/?fbclid=1#m=10/41/44&nktl=${KEY}`,
        ]);
    });

    test('Malformed key', () => {
        expect(open('https://trailroutine.com/r/short')).toEqual([]);
        expect(open(`https://trailroutine.com/r/${KEY}/more`)).toEqual([]);
        expect(open('https://trailroutine.com/')).toEqual([]);
    });
});
