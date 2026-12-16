import { describe, expect, test } from 'vitest';
import { fixtureBytes } from '@/test/bytes';
import placesBase64 from '@/test/places.pmtiles?bytes';
import { PLACES_PROTOCOL, placesProtocol } from './far-places';

const bytes = fixtureBytes(placesBase64);
const read = async (offset: number, length: number) => ({
    data: bytes.slice(offset, offset + length).buffer as ArrayBuffer,
});

const load = (handler: ReturnType<typeof placesProtocol>, tile: string) =>
    handler({ url: `${PLACES_PROTOCOL}://${tile}` }, new AbortController());

describe('placesProtocol', () => {
    // the huts of the fixture, 44.5/42.69, at zoom 8
    const TILE = '8/159/94';

    test('a tile with places, and an empty answer without places', async () => {
        const handler = placesProtocol({ getKey: () => 'file', getBytes: read });
        expect(((await load(handler, TILE)).data as ArrayBuffer).byteLength).toBeGreaterThan(0);
        expect(((await load(handler, '8/0/0')).data as ArrayBuffer).byteLength).toBe(0);
    });

    test('a failed request does not hide the places for the whole session', async () => {
        let online = false;
        const handler = placesProtocol({
            getKey: () => 'file',
            getBytes: (offset, length) => (online ? read(offset, length) : Promise.reject(new Error('offline'))),
        });
        await expect(load(handler, TILE)).rejects.toThrow('offline');
        online = true;
        expect(((await load(handler, TILE)).data as ArrayBuffer).byteLength).toBeGreaterThan(0);
    });
});
