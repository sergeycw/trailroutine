import md5 from 'blueimp-md5';
import {env} from 'cloudflare:test';
import {exports as workerExports} from 'cloudflare:workers';
import {describe, expect, it} from 'vitest';

import {MAX_CARD_BYTES, MAX_PICTURE_BYTES} from '../src/card';

const ORIGIN = 'https://trailroutine.com';
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
const TEXTS = {title: 'Omalo → Dartlo', description: '12.4 km · 850 m ascent'};

async function storedTrack(body) {
    const key = btoa(md5(body, null, true)).replace(/\//gu, '_').replace(/\+/gu, '-').replace(/=/gu, '');
    await env.TRACKS.put(`tracks/${key}`, body);
    return key;
}

function cardForm({picture, ...texts}) {
    const form = new FormData();
    for (const [name, value] of Object.entries(texts)) {
        form.append(name, value);
    }
    if (picture) {
        form.append('picture', new Blob([picture], {type: 'image/jpeg'}), 'card.jpg');
    }
    return form;
}

function postCard(key, body, {method = 'POST', headers = {}} = {}) {
    return workerExports.default.fetch(`https://tracks.test/card/${key}`, {
        method,
        body,
        headers: {Origin: ORIGIN, ...headers},
    });
}

const texts = async (key) => (await env.TRACKS.get(`cards/${key}.json`))?.json();
const picture = async (key) => {
    const object = await env.TRACKS.get(`cards/${key}.jpg`);
    return object && new Uint8Array(await object.arrayBuffer());
};

describe('POST /card/{key}', () => {
    it('Store a card', async () => {
        const key = await storedTrack('cardStored');
        const response = await postCard(key, cardForm({...TEXTS, picture: JPEG}));
        expect(response.status).toBe(200);
        expect(response.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
        expect(await texts(key)).toEqual(TEXTS);
        expect(await picture(key)).toEqual(JPEG);
    });

    it('Card of an unknown track', async () => {
        const key = 'A'.repeat(22);
        expect((await postCard(key, cardForm(TEXTS))).status).toBe(404);
        expect(await env.TRACKS.head(`cards/${key}.json`)).toBeNull();
    });

    it('Second card', async () => {
        const key = await storedTrack('cardTwice');
        await postCard(key, cardForm({...TEXTS, picture: JPEG}));
        const other = new Uint8Array([0xff, 0xd8, 0xff, 9]);
        expect((await postCard(key, cardForm({title: 'Other', picture: other}))).status).toBe(200);
        expect(await texts(key)).toEqual(TEXTS);
        expect(await picture(key)).toEqual(JPEG);
    });

    it('a card without a picture gets it later', async () => {
        const key = await storedTrack('cardLater');
        await postCard(key, cardForm(TEXTS));
        expect(await picture(key)).toBeNull();
        await postCard(key, cardForm({...TEXTS, picture: JPEG}));
        expect(await picture(key)).toEqual(JPEG);
    });

    it('Picture is not a JPEG', async () => {
        const key = await storedTrack('cardHtml');
        const html = new TextEncoder().encode('<script>alert(1)</script>');
        expect((await postCard(key, cardForm({...TEXTS, picture: html}))).status).toBe(400);
        expect(await texts(key)).toBeUndefined();
    });

    it('Card is too big', async () => {
        const key = await storedTrack('cardBig');
        const tooBig = new Uint8Array(MAX_CARD_BYTES + 1);
        expect((await postCard(key, cardForm({...TEXTS, picture: tooBig}))).status).toBe(413);
        const picture = new Uint8Array(MAX_PICTURE_BYTES + 1);
        picture.set(JPEG);
        expect((await postCard(key, cardForm({...TEXTS, picture}))).status).toBe(400);
        expect(await texts(key)).toBeUndefined();
    });

    it('rejects a body that is not a card', async () => {
        const key = await storedTrack('cardBroken');
        expect((await postCard(key, 'text')).status).toBe(400);
        expect((await postCard(key, cardForm({description: 'no title'}))).status).toBe(400);
        expect((await postCard(key, cardForm({...TEXTS, title: '  '}))).status).toBe(400);
    });

    it('cuts long texts', async () => {
        const key = await storedTrack('cardLong');
        await postCard(key, cardForm({title: '⛰'.repeat(300), description: 'd'.repeat(900)}));
        expect(await texts(key)).toEqual({title: '⛰'.repeat(200), description: 'd'.repeat(500)});
    });

    it('answers 405 to other methods and 400 to a malformed key', async () => {
        const key = await storedTrack('cardGet');
        expect((await postCard(key, undefined, {method: 'GET'})).status).toBe(405);
        expect((await postCard('short', cardForm(TEXTS))).status).toBe(400);
    });

    it('has its own rate limit', async () => {
        const key = await storedTrack('cardRate');
        const headers = {'CF-Connecting-IP': '203.0.113.77'};
        const statuses = [];
        for (let i = 0; i < 3; i += 1) {
            statuses.push((await postCard(key, cardForm(TEXTS), {headers})).status);
        }
        expect(statuses).toEqual([200, 200, 429]);
    });
});
