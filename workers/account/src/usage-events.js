// The closed list of usage statistics: a request with any other name is refused. The app has the same list in
// web/src/statistics/events.ts, and a test there compares the two. When each event happens: spec usage-statistics.

// what a signed-in person did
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
];

// what any browser did; these two make no sense for an account
export const BROWSER_EVENTS = [...ACCOUNT_EVENTS, 'new-browser', 'sign-in-opened'];
