import { readFileSync } from 'node:fs';
import { describe, expect, test, vi } from 'vitest';
import { type CardTrack, cardTexts, createRouteCards, type DrawCard } from './route-card';

const STORAGE = 'https://tracks.test';
const ELEVATIONS = 'https://elevation.test/';
const LIMITS = { elevations: 100, picture: 120, total: 200, drawing: 1000 };
const PICTURE = new Blob(['picture'], { type: 'image/jpeg' });

const TRACK: CardTrack = {
    name: 'Kazbegi → Gergeti',
    color: 0,
    description: 'Up to the church,\n\nthen  back.',
    segments: [
        [
            { lat: 42.65, lng: 44.64 },
            { lat: 42.66, lng: 44.62 },
        ],
    ],
};

// the elevation API returns one height per line of the request
const climb = async (body: unknown) => {
    const lines = String(body).trim().split('\n').length;
    return new Response(Array.from({ length: lines }, (_, index) => 1000 + (500 * index) / (lines - 1)).join('\n'));
};

function setup({
    draw = async () => PICTURE,
    elevations = climb,
    card = async () => new Response(''),
}: {
    draw?: DrawCard;
    elevations?: (body: unknown) => Promise<Response>;
    card?: () => Promise<Response>;
} = {}) {
    const forms: FormData[] = [];
    const drawing = vi.fn(draw);
    const cards = createRouteCards({
        sources: {
            tracksStorageServer: STORAGE,
            elevationsServer: ELEVATIONS,
            fetch: async (input, init) => {
                if (String(input) === `${STORAGE}/card/KEY`) {
                    forms.push(init?.body as FormData);
                    return card();
                }
                return elevations(init?.body);
            },
        },
        draw: drawing,
        limits: LIMITS,
    });
    return { cards, forms, drawing };
}

describe('texts of a card', () => {
    test('name, length, ascent and the start of the description', () => {
        const { title, description } = cardTexts(TRACK, 499.6);
        expect(title).toBe('Kazbegi → Gergeti');
        expect(description).toMatch(/^[\d.]+ km · 500 m ascent\. Up to the church, then back\.$/u);
    });

    test('a long description is cut, an empty name is «Route»', () => {
        const { title, description } = cardTexts({ ...TRACK, name: ' ', description: 'я'.repeat(500) }, null);
        expect(title).toBe('Route');
        expect(description).not.toContain('ascent');
        expect(description).toMatch(/я{200}…$/u);
    });
});

describe('card of a link', () => {
    test('Route with elevations', async () => {
        const { cards, forms, drawing } = setup();
        await cards.attach('KEY', TRACK);
        expect(forms).toHaveLength(1);
        expect(forms[0].get('title')).toBe('Kazbegi → Gergeti');
        expect(forms[0].get('description')).toContain('500 m ascent');
        expect((forms[0].get('picture') as File).size).toBe(PICTURE.size);
        expect(drawing.mock.calls[0][1]?.values[0]).toBe(1000);
    });

    test('Elevations are not available', async () => {
        const { cards, forms, drawing } = setup({ elevations: async () => new Response('', { status: 500 }) });
        await cards.attach('KEY', TRACK);
        expect(drawing.mock.calls[0][1]).toBeNull();
        expect(forms[0].get('description')).toMatch(/^[\d.]+ km\. Up/u);
        expect(forms[0].has('picture')).toBe(true);
    });

    test('Card fails', async () => {
        const { cards, forms } = setup({
            draw: () => Promise.reject(new Error('no WebGL')),
            card: () => Promise.reject(new TypeError('network')),
        });
        await expect(cards.attach('KEY', TRACK)).resolves.toBeUndefined();
        expect(forms[0].has('picture')).toBe(false);
    });

    test('Slow drawing', async () => {
        let finish = (_: Blob) => {};
        const { cards, forms } = setup({
            draw: () =>
                new Promise((resolve) => {
                    finish = resolve;
                }),
        });
        await cards.attach('KEY', TRACK);
        expect(forms.map((form) => form.has('picture'))).toEqual([false]);
        finish(PICTURE);
        await vi.waitFor(() => expect(forms.map((form) => form.has('picture'))).toEqual([false, true]));
    });

    test('a storage without an answer does not hold the link', async () => {
        const { cards } = setup({ card: () => new Promise(() => {}) });
        await expect(cards.attach('KEY', TRACK)).resolves.toBeUndefined();
    });

    test('a new text of the same line takes the ready picture, a failed one is drawn again', async () => {
        const { cards, drawing } = setup();
        await cards.attach('OLD KEY', TRACK);
        await cards.attach('KEY', { ...TRACK, description: 'another text' });
        expect(drawing).toHaveBeenCalledTimes(1);

        const failing = setup({ draw: () => Promise.reject(new Error('no WebGL')) });
        await failing.cards.attach('KEY', TRACK);
        await failing.cards.attach('KEY', TRACK);
        expect(failing.drawing).toHaveBeenCalledTimes(2);
    });

    test('a track without a line has no card', async () => {
        const { cards, forms } = setup();
        await cards.attach('KEY', { ...TRACK, segments: [] });
        expect(forms).toEqual([]);
    });
});

test('Link to the site', () => {
    const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
    for (const property of ['og:title', 'og:description', 'og:image', 'og:type']) {
        expect(html).toMatch(new RegExp(`<meta[^>]*property="${property}"[^>]*content="[^"]+"`, 'u'));
    }
    const picture = readFileSync(new URL('../../public/card.jpg', import.meta.url));
    expect([...picture.subarray(0, 3)]).toEqual([0xff, 0xd8, 0xff]);
    expect(picture.length).toBeLessThan(400 * 1024);
});
