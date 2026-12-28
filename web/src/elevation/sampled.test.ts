import { describe, expect, test } from 'vitest';
import { sampledElevations } from './sampled';

const line = () => [
    [
        { lat: 43, lng: 42 },
        { lat: 43.01, lng: 42 },
    ],
];

function source(status = 200) {
    const bodies: string[] = [];
    const fetch = (async (_url: unknown, init?: RequestInit) => {
        const body = String(init?.body);
        bodies.push(body);
        const answer = body.split('\n').map(() => '100');
        return new Response(answer.join('\n'), { status });
    }) as typeof globalThis.fetch;
    return { source: { fetch, url: 'https://elevation.test/' }, bodies };
}

describe('elevations of a whole track', () => {
    test('the page and the card of the same lines: one request', async () => {
        const { source: api, bodies } = source();
        const lines = line();
        const [page, card] = await Promise.all([sampledElevations(lines, api), sampledElevations(lines, { ...api })]);
        expect(card).toBe(page);
        expect(bodies).toHaveLength(1);
        // an edit gives a new array of segments
        await sampledElevations(line(), api);
        expect(bodies).toHaveLength(2);
    });

    test('a failed request is not kept', async () => {
        const { source: api, bodies } = source(500);
        const lines = line();
        await expect(sampledElevations(lines, api)).rejects.toThrow();
        await expect(sampledElevations(lines, api)).rejects.toThrow();
        expect(bodies).toHaveLength(2);
    });
});
