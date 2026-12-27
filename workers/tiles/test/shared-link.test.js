// The address of a shared route, functions/r (capability shared-link-card). The page and the cards are stubs: the real
// page is web/index.html, the real cards are written by workers/tracks.
import {describe, expect, it} from 'vitest';

import {onRequest} from '../../../functions/r/[[path]].js';

const KEY = 'AAAAAAAAAAAAAAAAAAAAAA';
const PAGE = `<!doctype html><html><head><title>trailroutine</title>
<meta name="description" content="site text"><meta property="og:title" content="trailroutine">
<meta property="og:description" content="site text"><meta property="og:url" content="https://trailroutine.com/">
<meta property="og:image" content="https://trailroutine.com/card.jpg"><meta property="og:image:alt" content="site">
<meta name="twitter:title" content="trailroutine"><meta name="twitter:description" content="site text">
<meta name="twitter:image" content="https://trailroutine.com/card.jpg"></head><body><div id="root"></div></body></html>`;
const PICTURE = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]);
const TEXTS = {title: 'Omalo → Dartlo', description: '12.4 km · 850 m ascent'};

function storage({texts, picture, broken = false} = {}) {
    const objects = {
        [`cards/${KEY}.json`]: texts && new Response(JSON.stringify(texts)),
        [`cards/${KEY}.jpg`]: picture && {body: picture, size: picture.length},
    };
    const read = (name) => (broken ? Promise.reject(new Error('R2 down')) : Promise.resolve(objects[name] ?? null));
    return {get: read, head: read};
}

async function call(path, {method = 'GET', TRACKS = storage()} = {}) {
    const asked = [];
    const ASSETS = {
        fetch(url) {
            asked.push(new URL(url).pathname);
            return Promise.resolve(new Response(PAGE, {headers: {'Content-Type': 'text/html', 'ETag': '"page"'}}));
        },
    };
    const response = await onRequest({
        request: new Request(`https://trailroutine.com${path}`, {method}),
        env: {ASSETS, TRACKS},
    });
    return {response, asked};
}

async function tags(response) {
    const html = await response.text();
    const found = {title: /<title>(.*?)<\/title>/u.exec(html)?.[1]};
    for (const [, name, content] of html.matchAll(/<meta (?:name|property)="([^"]+)" content="([^"]*)"/gu)) {
        found[name] = content;
    }
    return found;
}

describe('functions/r', () => {
    it('Route with a card', async () => {
        const {response, asked} = await call(`/r/${KEY}`, {TRACKS: storage({texts: TEXTS, picture: PICTURE})});
        expect(response.status).toBe(200);
        expect(asked).toEqual(['/']);
        expect(response.headers.get('ETag')).toBeNull();
        expect(response.headers.get('Cache-Control')).toBe('no-cache');
        expect(response.headers.get('X-Robots-Tag')).toBe('noindex');
        expect(await tags(response)).toEqual({
            'title': TEXTS.title,
            'description': TEXTS.description,
            'og:title': TEXTS.title,
            'og:description': TEXTS.description,
            'og:url': `https://trailroutine.com/r/${KEY}`,
            'og:image': `https://trailroutine.com/r/${KEY}.jpg`,
            'og:image:alt': TEXTS.title,
            'twitter:title': TEXTS.title,
            'twitter:description': TEXTS.description,
            'twitter:image': `https://trailroutine.com/r/${KEY}.jpg`,
        });
    });

    it('Card without a picture', async () => {
        const {response} = await call(`/r/${KEY}`, {TRACKS: storage({texts: TEXTS})});
        const found = await tags(response);
        expect(found['og:title']).toBe(TEXTS.title);
        expect(found['og:image']).toBe('https://trailroutine.com/card.jpg');
    });

    it('Route without a card', async () => {
        for (const TRACKS of [storage(), storage({broken: true})]) {
            const {response} = await call(`/r/${KEY}`, {TRACKS});
            expect(response.status).toBe(200);
            expect(await response.text()).toBe(PAGE);
        }
    });

    it('HTML in the name', async () => {
        const title = '"><script>alert(1)</script>';
        const {response} = await call(`/r/${KEY}`, {TRACKS: storage({texts: {title, description: title}})});
        // the text stays inside the attribute or the title, so the parser finds no new element
        const scripts = [];
        const contents = [];
        await new HTMLRewriter()
            .on('script', {element: (element) => void scripts.push(element.tagName)})
            .on('meta[property="og:title"]', {
                element: (element) => void contents.push(element.getAttribute('content')),
            })
            .transform(response)
            .text();
        expect(scripts).toEqual([]);
        expect(contents[0]).toContain('<script>alert(1)</script>');
    });

    it('Picture of a card', async () => {
        const {response} = await call(`/r/${KEY}.jpg`, {TRACKS: storage({picture: PICTURE})});
        expect(response.headers.get('Content-Type')).toBe('image/jpeg');
        expect(response.headers.get('Cache-Control')).toContain('immutable');
        expect(new Uint8Array(await response.arrayBuffer())).toEqual(PICTURE);

        const {response: missing} = await call(`/r/${KEY}.jpg`);
        expect(missing.status).toBe(404);
        expect(missing.headers.get('Cache-Control')).toBe('no-store');
    });

    it('Malformed key', async () => {
        for (const path of ['/r/', '/r/short', `/r/${KEY}/more`, `/r/${KEY}.png`]) {
            const {response} = await call(path);
            expect([path, response.status, response.headers.get('Location')]).toEqual([
                path,
                302,
                'https://trailroutine.com/',
            ]);
        }
    });

    it('answers 405 to a write', async () => {
        const {response} = await call(`/r/${KEY}`, {method: 'POST'});
        expect(response.status).toBe(405);
    });
});
