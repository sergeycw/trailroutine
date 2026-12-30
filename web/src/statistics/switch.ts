import { formatHash, parseHash, withParam } from '@/state/hash';

// The switch of the statistics in the address: `#nostats` turns them off in this browser, `#stats` turns them on again.
// The owner marks the own browsers with it, and any visitor can do the same (privacy.html).
const OFF_PARAM = 'nostats';
const ON_PARAM = 'stats';

// The prefix makes the browser not new for first-visit.ts, so App reads isNewBrowser before it calls takeSwitch
const OFF_KEY = 'nakarte-web:no-statistics';

export interface SwitchWindow {
    location: { hash: string; pathname: string; search: string };
    history: { readonly state?: unknown; replaceState(data: unknown, unused: string, url: string): void };
}

// Reads the switch and removes it from the address; the other parameters stay in their places
export function takeSwitch(win: SwitchWindow, storage: Storage | null): void {
    const params = parseHash(win.location.hash);
    const off = params.has(OFF_PARAM);
    if (!off && !params.has(ON_PARAM)) {
        return;
    }
    const { pathname, search } = win.location;
    const hash = formatHash(withParam(withParam(params, OFF_PARAM, null), ON_PARAM, null));
    win.history.replaceState(win.history.state ?? null, '', `${pathname}${search}${hash && `#${hash}`}`);
    try {
        if (off) {
            storage?.setItem(OFF_KEY, '1');
        } else {
            storage?.removeItem(OFF_KEY);
        }
    } catch {
        // a browser that cannot keep the switch cannot keep the memory of the day, and then it sends nothing
    }
}

export function isSwitchedOff(storage: Storage): boolean {
    return storage.getItem(OFF_KEY) !== null;
}
