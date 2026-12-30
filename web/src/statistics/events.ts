// The closed list of the counted actions (spec usage-statistics). workers/account/src/usage-events.js has the same
// lists and refuses each other name; events.test.ts compares them. A new event needs both lists, a column in
// workers/account/statistics-report.js and a line in privacy.html.

// also kept with the account of a signed-in person
export const ACCOUNT_EVENTS = [
    'visit',
    'route-started',
    'route-finished',
    'route-shared',
    'route-saved',
    'file-saved',
    'file-opened',
    'link-opened',
    'search-used',
    'profile-opened',
    'heatmap-on',
] as const;

export const BROWSER_EVENTS = [...ACCOUNT_EVENTS, 'new-browser', 'sign-in-opened'] as const;

export type AccountEvent = (typeof ACCOUNT_EVENTS)[number];
export type BrowserEvent = (typeof BROWSER_EVENTS)[number];

export type Count = (event: BrowserEvent) => void;

export function isAccountEvent(event: BrowserEvent): event is AccountEvent {
    return (ACCOUNT_EVENTS as readonly BrowserEvent[]).includes(event);
}
