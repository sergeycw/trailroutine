import { describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '@/index.css';
import { COMMONS, commonsAnswer } from '@/test/commons';
import { cardOf, routePage, trackCard } from '@/test/map-events';
import { memoryAutosave } from '@/test/memory-autosave';
import { openTracks, press } from '@/test/render-app';
import { backend, LINE, type Options, openOwn, PLAIN, ROUTE, setupRoutePage } from '@/test/route-page-app';
import { TILE_FIXTURE_URL } from '@/test/tiles';
import { parseNktk } from '@/tracks/nktk';
import type { RoutePhoto } from '@/tracks/photos';

// The dialog «Share route» in App on a real map (spec route-page, «Share dialog»). Test names are scenarios of the
// spec. The links without a map are in controller.test.ts.

// An <img> goes past the stubs of the network, so each photo is the tile of the fixture
vi.mock('@/tracks/photos', async (original) => ({
    ...(await original<typeof import('@/tracks/photos')>()),
    photoUrl: () => TILE_FIXTURE_URL,
}));

setupRoutePage();

const NAMES = ['Omalo', 'Bridge', 'Tower', 'Dartlo'];
const PHOTOS: RoutePhoto[] = LINE.map(({ lat, lng }, index) => ({
    file: `a/ab/${NAMES[index]}.jpg`,
    lat,
    lng,
    author: `Author ${index + 1}`,
    licence: 'CC BY-SA 4.0',
}));

const dialog = () => page.getByRole('dialog', { name: 'Share route' });
const inDialog = (name: string) => dialog().getByRole('button', { name, exact: true });
const text = () => dialog().getByRole('textbox', { name: 'Description' });
const photos = () => dialog().getByRole('list', { name: 'Photos nearby' });

// the storage with Commons beside it; `commons` answers when the test wants
function setup(commons: () => Promise<unknown> | unknown = () => commonsAnswer([])) {
    const service = backend();
    const copied: string[] = [];
    const searches: string[] = [];
    const uploads = () => service.requests.filter((url) => url.includes('/track/'));
    const options: Options = {
        fetch: async (input, init) => {
            const url = String(input);
            if (!url.startsWith(COMMONS)) {
                return service.fetch(input, init);
            }
            searches.push(url);
            const answer = await commons();
            return answer === null ? new Response(null, { status: 503 }) : Response.json(answer);
        },
        writeClipboard: async (link) => void copied.push(await link),
    };
    const sent = () => parseNktk(service.stored.get(copied.at(-1)?.split('/r/')[1] ?? '') ?? '')[0];
    return { ...service, options, copied, searches, uploads, sent };
}

const share = () => press(trackCard().getByRole('button', { name: 'Share', exact: true }));

describe('Share dialog', () => {
    test('Share from the card', async () => {
        const { options, uploads, copied, sent } = setup();
        await openOwn(PLAIN, options);
        await share();
        await expect.element(text()).toBeVisible();
        await expect.element(dialog().getByText('No photos')).toBeVisible();
        // nothing goes to the server before the press
        expect(uploads()).toEqual([]);
        await text().fill('Steep at the start.\nTake water.');
        await inDialog('Copy link').click();
        await expect.element(dialog()).not.toBeInTheDocument();
        await expect.element(page.getByText('Link copied')).toBeVisible();
        expect(copied).toHaveLength(1);
        expect(copied[0]).toMatch(/\/r\/[\w-]{22}$/u);
        expect(sent()).toMatchObject({ name: ROUTE.name, description: ROUTE.description });
        // the map, the card and the address stay
        await expect.element(cardOf(ROUTE.name)).toBeVisible();
        expect(routePage().query()).toBeNull();
        expect(location.pathname).toBe('/');
        // the text stays with the route
        await share();
        await expect.element(text()).toHaveValue(ROUTE.description);
    });

    test('Share from the list', async () => {
        const { options } = setup();
        await openOwn(PLAIN, options);
        await openTracks();
        await press(page.getByRole('button', { name: `Actions for ${ROUTE.name}` }));
        await page.getByRole('menuitem', { name: 'Share…' }).click();
        await expect.element(text()).toBeVisible();
    });

    test('Close without a link', async () => {
        const { options, uploads } = setup();
        await openOwn(PLAIN, options);
        for (const leave of [() => inDialog('Cancel').click(), () => userEvent.keyboard('{Escape}')]) {
            await share();
            await text().fill('Other text');
            await leave();
            await expect.element(dialog()).not.toBeInTheDocument();
        }
        // Escape closes the dialog, not the card behind it
        await expect.element(cardOf(ROUTE.name)).toBeVisible();
        expect(uploads()).toEqual([]);
        await share();
        await expect.element(text()).toHaveValue('');
    });

    test('Share sheet', async () => {
        const { options, stored } = setup();
        const shareSheet = vi.fn(async () => {});
        await openOwn(PLAIN, { ...options, shareSheet });
        await share();
        expect(inDialog('Copy link').query()).toBeNull();
        await inDialog('Share').click();
        await expect.element(dialog()).not.toBeInTheDocument();
        expect(shareSheet.mock.calls).toEqual([
            [{ title: ROUTE.name, url: `${location.origin}/r/${[...stored.keys()].at(-1)}` }],
        ]);
        expect(page.getByText('Link copied').query()).toBeNull();
    });

    test('Storage error', async () => {
        const { options, down, copied, sent } = setup();
        down.storage = true;
        await openOwn(PLAIN, options);
        await share();
        await text().fill('Take water');
        await inDialog('Copy link').click();
        await expect.element(page.getByText(/^Error making link/u)).toBeVisible();
        // the dialog stays with the text: the same button tries again
        await expect.element(text()).toHaveValue('Take water');
        down.storage = false;
        await inDialog('Copy link').click();
        await expect.poll(() => copied).toHaveLength(1);
        expect(sent().description).toBe('Take water');
    });

    test('Description stays after a reload', async () => {
        const { options } = setup();
        const autosave = memoryAutosave();
        await openOwn(PLAIN, { ...options, autosave });
        await share();
        await text().fill('Take water');
        await inDialog('Copy link').click();
        await expect.poll(async () => JSON.stringify(await autosave.load())).toContain('Take water');
    });
});

describe('Choice of photos', () => {
    test('Photos are on the way', async () => {
        let answer = (_: unknown) => {};
        const wait = new Promise((resolve) => {
            answer = resolve;
        });
        const { options, copied, sent } = setup(() => wait);
        await openOwn(PLAIN, options);
        await share();
        await expect.element(dialog().getByRole('status')).toHaveTextContent('Looking for photos…');
        // the link does not wait for the photos
        await inDialog('Copy link').click();
        await expect.poll(() => copied).toHaveLength(1);
        expect(sent().photos).toBeUndefined();
        await share();
        answer(commonsAnswer(PHOTOS));
        await expect.element(photos()).toBeVisible();
        await expect.element(dialog().getByRole('status')).not.toBeInTheDocument();
    });

    test('More photos are on the way', async () => {
        // more files than one request takes: the first request gives the photos, the next one waits
        const many = Array.from({ length: 60 }, (_, index) => ({ ...PHOTOS[index % 4], file: `a/ab/${index}.jpg` }));
        let answer = (_: unknown) => {};
        const wait = new Promise((resolve) => {
            answer = resolve;
        });
        const { options, searches } = setup(() => {
            const { geosearch } = commonsAnswer(many).query;
            const { pages } = commonsAnswer(PHOTOS).query;
            return searches.length > 2 ? wait : { query: { geosearch, pages } };
        });
        await openOwn(PLAIN, options);
        await share();
        await expect.element(photos()).toBeVisible();
        await expect.element(dialog().getByRole('status')).toHaveTextContent('Looking for more…');
        await expect.poll(() => searches.length, { timeout: 5000 }).toBe(3);
        await expect.element(dialog().getByRole('status')).toBeVisible();
        answer(commonsAnswer([]));
        await expect.element(dialog().getByRole('status')).not.toBeInTheDocument();
        await expect.element(photos()).toBeVisible();
    });

    test('Link before the end of the search', async () => {
        const many = Array.from({ length: 60 }, (_, index) => ({ ...PHOTOS[index % 4], file: `a/ab/${index}.jpg` }));
        const { options, searches, copied, sent } = setup(() => {
            const { geosearch } = commonsAnswer(many).query;
            const { pages } = commonsAnswer(PHOTOS).query;
            return searches.length > 2 ? new Promise(() => {}) : { query: { geosearch, pages } };
        });
        await openOwn(PLAIN, options);
        await share();
        await expect.element(photos()).toBeVisible();
        await expect.element(dialog().getByRole('status')).toHaveTextContent('Looking for more…');
        await inDialog('Copy link').click();
        await expect.poll(() => copied).toHaveLength(1);
        // a part of the photos is not the choice of the author: the page of this link looks for all of them
        expect(sent().photos).toBeUndefined();
    });

    test('Photos of the dialog are in the link', async () => {
        const { options, copied, sent } = setup(() => commonsAnswer(PHOTOS));
        await openOwn(PLAIN, options);
        await share();
        await expect.element(photos()).toBeVisible();
        await expect.element(dialog().getByRole('status')).not.toBeInTheDocument();
        await inDialog('Copy link').click();
        await expect.poll(() => copied).toHaveLength(1);
        expect(sent().photos?.map(({ file }) => file)).toEqual(PHOTOS.map(({ file }) => file));
    });

    test('Author removes a photo', async () => {
        const { options, copied, searches, sent } = setup(() => commonsAnswer(PHOTOS));
        await openOwn(PLAIN, options);
        await share();
        await expect.element(photos()).toBeVisible();
        expect(photos().getByRole('listitem').elements()).toHaveLength(4);
        await inDialog('Remove Bridge').click();
        expect(photos().getByRole('listitem').elements()).toHaveLength(3);
        await inDialog('Copy link').click();
        await expect.poll(() => copied).toHaveLength(1);
        expect(sent().photos?.map(({ file }) => file)).toEqual(
            PHOTOS.filter((_, index) => index !== 1).map(({ file }) => file),
        );
        // the choice stays with the route: no new search
        const before = searches.length;
        await share();
        await expect.poll(() => photos().getByRole('listitem').elements()).toHaveLength(3);
        expect(searches).toHaveLength(before);
    });

    test('Author removes all photos', async () => {
        const { options, copied, sent } = setup(() => commonsAnswer(PHOTOS.slice(0, 3)));
        await openOwn(PLAIN, options);
        await share();
        for (const name of ['Omalo', 'Bridge', 'Tower']) {
            await inDialog(`Remove ${name}`).click();
        }
        await expect.element(dialog().getByText('No photos')).toBeVisible();
        await inDialog('Copy link').click();
        await expect.poll(() => copied).toHaveLength(1);
        expect(sent().photos).toEqual([]);
    });

    test('Commons does not answer', async () => {
        const { options, copied } = setup(() => null);
        await openOwn(PLAIN, options);
        await share();
        await expect.element(dialog().getByText('No photos')).toBeVisible();
        expect(page.getByRole('alert').query()).toBeNull();
        await inDialog('Copy link').click();
        await expect.poll(() => copied).toHaveLength(1);
    });
});

test('Dialog on a phone', async () => {
    const { options } = setup(() => commonsAnswer(PHOTOS));
    await openOwn(PLAIN, options);
    await page.viewport(390, 700);
    await share();
    await expect.element(photos()).toBeVisible();
    const box = dialog().element().getBoundingClientRect();
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(390);
    expect(dialog().element().scrollWidth).toBeLessThanOrEqual(dialog().element().clientWidth);
    await expect.element(inDialog('Copy link')).toBeInViewport();
});
