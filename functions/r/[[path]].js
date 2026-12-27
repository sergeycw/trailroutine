// Address of a shared route: trailroutine.com/r/<key> (capability shared-link-card, change add-messenger-card).
// The link of the app was /#nktl=<key>, but a messenger does not send the fragment: it cannot know the route. This
// function gives the start page with the Open Graph tags of the route; the app reads the key from the path itself
// (web/src/main.tsx). /r/<key>.jpg is the picture of the card. The Worker nakarte-tracks writes the cards.

const SITE = 'https://trailroutine.com';
// The same key as in workers/tracks and in the app: 16 bytes of MD5 in base64url.
const PATH = /^\/r\/([A-Za-z0-9_-]{22})(\.jpg)?$/u;

async function picture(env, key) {
    const object = await env.TRACKS.get(`cards/${key}.jpg`);
    if (!object) {
        return new Response('Not found', {status: 404, headers: {'Cache-Control': 'no-store'}});
    }
    // The first picture of a key stays (workers/tracks/src/card.js), so the cache can keep it.
    return new Response(object.body, {
        headers: {
            'Content-Type': 'image/jpeg',
            'Content-Length': String(object.size),
            'Cache-Control': 'public, max-age=31536000, immutable',
            'X-Content-Type-Options': 'nosniff',
        },
    });
}

async function readCard(env, key) {
    const [texts, image] = await Promise.all([
        env.TRACKS.get(`cards/${key}.json`),
        env.TRACKS.head(`cards/${key}.jpg`),
    ]);
    if (!texts) {
        return null;
    }
    return {...(await texts.json()), hasPicture: Boolean(image)};
}

// The page opens without the card too: the tags are only for messengers.
async function readCardSafely(env, key) {
    try {
        return await readCard(env, key);
    } catch (error) {
        console.error(`card not read: ${error}`);
        return null;
    }
}

function withCard(page, card, key) {
    const values = {
        'og:title': card.title,
        'og:description': card.description,
        'og:url': `${SITE}/r/${key}`,
        'twitter:title': card.title,
        'twitter:description': card.description,
        description: card.description,
    };
    if (card.hasPicture) {
        values['og:image'] = `${SITE}/r/${key}.jpg`;
        values['twitter:image'] = values['og:image'];
        values['og:image:alt'] = card.title;
    }
    // HTMLRewriter escapes the attribute values and the text: the author of a card cannot add HTML to the page.
    return new HTMLRewriter()
        .on('title', {
            element(element) {
                element.setInnerContent(card.title);
            },
        })
        .on('meta', {
            element(element) {
                const value = values[element.getAttribute('property') ?? element.getAttribute('name')];
                if (value) {
                    element.setAttribute('content', value);
                }
            },
        })
        .transform(page);
}

export async function onRequest({request, env}) {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response('Method not allowed', {status: 405, headers: {Allow: 'GET, HEAD'}});
    }
    const url = new URL(request.url);
    const match = PATH.exec(url.pathname);
    if (!match) {
        return Response.redirect(new URL('/', url).href, 302);
    }
    const [, key, extension] = match;
    if (extension) {
        return picture(env, key);
    }
    const [page, card] = await Promise.all([env.ASSETS.fetch(new URL('/', url)), readCardSafely(env, key)]);
    const headers = new Headers(page.headers);
    // The page is not the static file any more: its ETag would hide a card that came later.
    headers.delete('ETag');
    headers.set('Cache-Control', 'no-cache');
    // Anyone with the link reads the route, but search engines must not list it.
    headers.set('X-Robots-Tag', 'noindex');
    const response = new Response(page.body, {status: page.status, headers});
    return card ? withCard(response, card, key) : response;
}
