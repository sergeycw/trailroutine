// Short address of one shared route: /r/<key>, the key of the track storage. A messenger does not send the part after
// `#` to the server, so only a path can give the server a page with a card (change add-messenger-card, the server part
// is functions/r/). In the app it is the address of the page of the route (route-page/address.ts).

const LINK_KEY = /^[A-Za-z0-9_-]{22}$/u;
const SHORT_LINK = /^\/r\/([A-Za-z0-9_-]{22})\/?$/u;

export function isLinkKey(value: string): boolean {
    return LINK_KEY.test(value);
}

export function shortLink(origin: string, key: string): string {
    return `${origin}/r/${key}`;
}

export function shortLinkKey(pathname: string): string | null {
    return SHORT_LINK.exec(pathname)?.[1] ?? null;
}

// Only on the old address of the site: the move to trailroutine.com takes the part after `#`, so the key goes there
// (move/move-out.ts). Parameters after `#` stay, a messenger can add a search (`?fbclid=…`), it stays too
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
