// The questions of statistics.js to the database and the text that it prints. The sums say how many browsers did a thing
// on one day. Do not add the days up to get people: a browser that comes on two days is there twice.

const MAX_DAYS = 400;

const PATH = {
    visit: 'opened',
    'route-started': 'started a route',
    'route-finished': 'finished it',
    'route-shared': 'shared a link',
    'route-saved': 'saved in the account',
    'file-saved': 'saved a file',
};
const FEATURES = {
    'link-opened': 'opened a shared route',
    'file-opened': 'opened a file',
    'search-used': 'search',
    'profile-opened': 'profile',
    'heatmap-on': 'heatmap',
    'sign-in-opened': 'sign-in window',
};

// Today and the days before it, in UTC.
export function statisticsSql(days) {
    if (!Number.isInteger(days) || days < 1 || days > MAX_DAYS) {
        throw new Error(`the number of days is a whole number from 1 to ${MAX_DAYS}`);
    }
    const from = `date('now', '-${days - 1} days')`;
    return [
        `select "day", "event", "count" from "eventCount" where "day" >= ${from} order by "day" desc;`,
        `select "email", "day", "event", "count", "firstAt" from "accountEvent"
        join "user" on "user"."id" = "accountEvent"."userId"
        where "day" >= ${from} order by "email", "day" desc, "firstAt";`,
    ].join('\n');
}

function table(rows) {
    const widths = rows[0].map((_, column) => Math.max(...rows.map((row) => String(row[column]).length)));
    return rows.map((row) =>
        row.map((cell, column) => (column ? String(cell).padStart(widths[column]) : String(cell).padEnd(widths[0]))).join('  '),
    );
}

function dayTable(days, columns) {
    const rows = [...days].map(([day, counts]) => [day, ...Object.keys(columns).map((event) => counts[event] ?? 0)]);
    return table([['day', ...Object.values(columns)], ...rows]);
}

function people(days) {
    const rows = [...days].map(([day, counts]) => {
        const all = counts.visit ?? 0;
        const fresh = counts['new-browser'] ?? 0;
        return [day, all, fresh, all - fresh];
    });
    return table([['day', 'browsers', 'new', 'returning'], ...rows]);
}

// One line for an account and a day: the actions in the order of their first time.
function accountLines(rows) {
    const lines = new Map();
    for (const {email, day, event, count, firstAt} of rows) {
        const key = `${email}  ${day}`;
        const action = `${firstAt.slice(11, 16)} ${event}${count > 1 ? ` x${count}` : ''}`;
        lines.set(key, [...(lines.get(key) ?? []), action]);
    }
    return [...lines].map(([key, actions]) => `${key}  ${actions.join(', ')}`);
}

export function statisticsReport(counts, actions) {
    const days = new Map();
    for (const {day, event, count} of counts) {
        days.set(day, {...days.get(day), [event]: count});
    }
    const sections = [
        ['People: browsers per day', people(days)],
        ['Path: browsers per day', dayTable(days, PATH)],
        ['Features: browsers per day', dayTable(days, FEATURES)],
        ['Accounts: actions with the time (UTC) of the first one that day', accountLines(actions)],
    ];
    return sections
        .map(([title, lines], index) => {
            const empty = index < 3 ? !counts.length : !actions.length;
            return [title, ...(empty ? ['no data'] : lines), ''].join('\n');
        })
        .join('\n');
}
