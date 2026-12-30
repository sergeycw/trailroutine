import { HINT_KEY } from '@/account/controller';
import { type BrowserEvent, type Count, isAccountEvent } from './events';
import { isSwitchedOff } from './switch';

// Usage statistics (spec usage-statistics, design add-usage-statistics). Two separate requests:
// - the sums of all browsers: each event at most once a day, without cookies and without an identifier. The browser
//   itself remembers what it sent today, so the server needs no name for it;
// - the actions of a signed-in person: each action, with the session cookie, only after a sign-in in this browser.
// Both send only names of the list in events.ts. Never add a place, a text, a name of a track or a link to them.

const MEMORY_KEY = 'nakarte-web:statistics';

export interface StatisticsDeps {
    // the account service; null: this page is not the site (dev, preview, tests, the old address), nothing is sent
    url: string | null;
    fetch: typeof fetch;
    storage: Storage | null;
    // no key of the app was in the storage before this start (first-visit.ts)
    newBrowser: boolean;
    // the browser asks sites not to track (Global Privacy Control)
    privacyControl: boolean;
    now?: () => Date;
}

export interface Statistics {
    count: Count;
    // one start of the app
    visit: () => void;
}

// UTC, as the days of the service
const dayOf = (date: Date) => date.toISOString().slice(0, 10);

function sentToday(storage: Storage, day: string): string[] {
    try {
        const memory = JSON.parse(storage.getItem(MEMORY_KEY) ?? 'null');
        return memory?.day === day && Array.isArray(memory.sent) ? memory.sent : [];
    } catch {
        return [];
    }
}

export function createStatistics({
    url,
    fetch,
    storage,
    newBrowser,
    privacyControl,
    now = () => new Date(),
}: StatisticsDeps): Statistics {
    // A lost event is only a smaller number: no message, no retry and no report to the error tracker. The body is a
    // string, so the request has the type text/plain and needs no preflight; keepalive: it outlives the page
    function send(path: string, events: readonly BrowserEvent[], credentials: RequestCredentials) {
        try {
            fetch(`${url}${path}`, {
                method: 'POST',
                credentials,
                keepalive: true,
                body: JSON.stringify({ events }),
            }).catch(() => {});
        } catch {
            // a blocker replaced fetch
        }
    }

    function countForBrowsers(memory: Storage, events: readonly BrowserEvent[]) {
        const day = dayOf(now());
        const sent = sentToday(memory, day);
        const fresh = events.filter((event) => !sent.includes(event));
        if (!fresh.length) {
            return;
        }
        // before the request: a browser that cannot remember (a full storage) must not count again at each start, and
        // an answer that did not come must not give a second count
        memory.setItem(MEMORY_KEY, JSON.stringify({ day, sent: [...sent, ...fresh] }));
        send('/statistics', fresh, 'omit');
    }

    function record(event: BrowserEvent, first = false) {
        if (url === null || privacyControl || !storage) {
            return;
        }
        try {
            if (isSwitchedOff(storage)) {
                return;
            }
            // a tab that stays open for days starts the app once: its first action of a day is also a visit, so that
            // no step of the path is larger than the visits
            const events: BrowserEvent[] = event === 'visit' ? ['visit'] : ['visit', event];
            countForBrowsers(storage, first ? [...events, 'new-browser'] : events);
            if (isAccountEvent(event) && storage.getItem(HINT_KEY) === '1') {
                send('/statistics/account', [event], 'include');
            }
        } catch {
            // the storage does not answer: without its memory nothing is counted
        }
    }

    return {
        count: (event) => record(event),
        visit: () => record('visit', newBrowser),
    };
}
