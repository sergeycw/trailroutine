import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { ACCOUNT_EVENTS, BROWSER_EVENTS } from './events';

// The names in single quotes of a list of the Worker: its file is JavaScript of another package without types
function workerList(source: string, name: string): string[] {
    const body = new RegExp(`${name} = \\[([^\\]]*)\\]`, 'u').exec(source)?.[1] ?? '';
    return [...body.matchAll(/'([a-z-]+)'/gu)].map((match) => match[1]);
}

test('The app and the service have one list', () => {
    const source = readFileSync(new URL('../../../workers/account/src/usage-events.js', import.meta.url), 'utf8');
    expect(workerList(source, 'ACCOUNT_EVENTS')).toEqual([...ACCOUNT_EVENTS]);
    expect([...ACCOUNT_EVENTS, ...workerList(source, 'BROWSER_EVENTS')]).toEqual([...BROWSER_EVENTS]);
});

test('Each event is in the report of the owner', () => {
    const report = readFileSync(new URL('../../../workers/account/statistics-report.js', import.meta.url), 'utf8');
    expect(BROWSER_EVENTS.filter((event) => !report.includes(event))).toEqual([]);
});
