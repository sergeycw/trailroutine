// The card of a link to one route: what a messenger shows under trailroutine.com/r/<key> (change add-messenger-card).
// The browser of the author draws it, functions/r of the site reads it from the same bucket.
export const MAX_PICTURE_BYTES = 400 * 1024;
// The picture, the texts and the multipart frame around them.
export const MAX_CARD_BYTES = MAX_PICTURE_BYTES + 16 * 1024;
const TITLE_LIMIT = 200;
const DESCRIPTION_LIMIT = 500;

const cardTexts = (key) => `cards/${key}.json`;
const cardPicture = (key) => `cards/${key}.jpg`;

function isJpeg(bytes) {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

function text(form, name, limit) {
    const value = form.get(name);
    return typeof value === 'string' ? [...value.trim()].slice(0, limit).join('') : '';
}

// The card in the body of the request, undefined if the body is not a card.
export async function parseCard(bytes, contentType) {
    let form;
    try {
        form = await new Response(bytes, {headers: {'Content-Type': contentType ?? ''}}).formData();
    } catch {
        return undefined;
    }
    const title = text(form, 'title', TITLE_LIMIT);
    if (!title) {
        return undefined;
    }
    const card = {title, description: text(form, 'description', DESCRIPTION_LIMIT)};
    const file = form.get('picture');
    if (file === null) {
        return card;
    }
    if (typeof file === 'string') {
        return undefined;
    }
    const picture = new Uint8Array(await file.arrayBuffer());
    if (picture.byteLength > MAX_PICTURE_BYTES || !isJpeg(picture)) {
        return undefined;
    }
    return {...card, picture};
}

// The first card wins: anyone who has the link knows the key, and must not change the card of the author. A card
// that came without a picture can get one later.
export async function putCard(bucket, key, {title, description, picture}) {
    if (!(await bucket.head(cardTexts(key)))) {
        await bucket.put(cardTexts(key), JSON.stringify({title, description}), {
            httpMetadata: {contentType: 'application/json'},
        });
    }
    if (picture && !(await bucket.head(cardPicture(key)))) {
        await bucket.put(cardPicture(key), picture, {httpMetadata: {contentType: 'image/jpeg'}});
    }
}
