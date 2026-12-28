// Short address of one shared route: /r/<key>, the key of the track storage. A messenger does not send the part after
// `#` to the server, so only a path can give the server a page with a card (change add-messenger-card, the server part
// is functions/r/). In the app the address becomes the usual nktl= link before anything reads it.

const SHORT_LINK = /^\/r\/([A-Za-z0-9_-]{22})\/?$/u;

export function shortLink(origin: string, key: string): string {
    return `${origin}/r/${key}`;
}

export function shortLinkKey(pathname: string): string | null {
    return SHORT_LINK.exec(pathname)?.[1] ?? null;
}

// Runs first at the start of the app: the move from the old address, the sign-in and the reading of tracks then see
// a usual address. Parameters after `#` stay, a messenger can add a search (`?fbclid=…`), it stays too
export function openShortLink(
    location: { pathname: string; search: string; hash: string },
    history: Pick<History, 'replaceState'>,
): void {
    const key = shortLinkKey(location.pathname);
    if (!key) {
        return;
    }
    const rest = location.hash.replace(/^#/u, '');
    history.replaceState(null, '', `/${location.search}#${rest ? `${rest}&` : ''}nktl=${key}`);
}
