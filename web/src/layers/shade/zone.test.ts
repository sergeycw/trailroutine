import { expect, test } from 'vitest';
import { formatMinutes, localTime, momentOf, zoneAt } from './zone';

test('the time zone of a place', async () => {
    expect(await zoneAt(42.66, 44.62)).toBe('Asia/Tbilisi');
    // the map can be on another copy of the world
    expect(await zoneAt(42.66, 44.62 + 360)).toBe('Asia/Tbilisi');
    expect(await zoneAt(46.02, 7.75)).toBe('Europe/Zurich');
});

test('the time zone near a border of zones and on the sea', async () => {
    // Shatili and Omalo are 5–10 km from the border of Georgia
    expect(await zoneAt(42.657, 45.158)).toBe('Asia/Tbilisi');
    expect(await zoneAt(42.37, 45.64)).toBe('Asia/Tbilisi');
    expect(await zoneAt(43.35, 42.44)).toBe('Europe/Moscow');
    // the south base camp of Everest, 5 km from the border of Nepal
    expect(await zoneAt(28.004, 86.857)).toBe('Asia/Kathmandu');
    expect(await zoneAt(-33.45, -70.65)).toBe('America/Santiago');
    expect(await zoneAt(0, -30)).toBe('Etc/GMT+2');
});

test('the local time of a moment and the moment of the local time', () => {
    const moment = Date.parse('2026-10-01T20:30:00Z');
    expect(localTime('Asia/Tbilisi', moment)).toEqual({ zone: 'Asia/Tbilisi', date: '2026-10-02', minutes: 30 });
    expect(momentOf({ zone: 'Asia/Tbilisi', date: '2026-10-02', minutes: 30 })).toBe(moment);
    expect(localTime('Asia/Kathmandu', moment).minutes).toBe(2 * 60 + 15);
});

test('the summer time of the place', () => {
    const noon = (date: string) => new Date(momentOf({ zone: 'Europe/Zurich', date, minutes: 720 })).toISOString();
    expect(noon('2026-07-01')).toBe('2026-07-01T10:00:00.000Z');
    expect(noon('2026-12-01')).toBe('2026-12-01T11:00:00.000Z');
    // the days of the clock change, before and after it
    const at = (date: string, minutes: number) =>
        new Date(momentOf({ zone: 'Europe/Zurich', date, minutes })).toISOString();
    expect(at('2026-03-29', 60)).toBe('2026-03-29T00:00:00.000Z');
    expect(at('2026-03-29', 240)).toBe('2026-03-29T02:00:00.000Z');
    expect(at('2026-10-25', 60)).toBe('2026-10-24T23:00:00.000Z');
    expect(at('2026-10-25', 240)).toBe('2026-10-25T03:00:00.000Z');
});

test('the text of the time', () => {
    expect(formatMinutes(0)).toBe('00:00');
    expect(formatMinutes(9 * 60 + 5)).toBe('09:05');
    expect(formatMinutes(1439)).toBe('23:59');
});
