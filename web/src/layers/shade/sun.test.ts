import { expect, test } from 'vitest';
import { daylight, intoDaylight, sliderRange, sunPosition } from './sun';
import { momentOf } from './zone';

const RAD = Math.PI / 180;
const midnight = (zone: string, date: string) => momentOf({ zone, date, minutes: 0 });

// The worked example of the Solar Position Algorithm (NREL/TP-560-34302, table A5.1)
test('the position of the sun is the one of the NREL example', () => {
    const { altitude, azimuth } = sunPosition(Date.parse('2003-10-17T12:30:30-07:00'), 39.742476, -105.1786);
    expect(altitude / RAD).toBeCloseTo(39.87, 1);
    expect((azimuth / RAD + 360) % 360).toBeCloseTo(194.34, 1);
});

// Sunrise and sunset of the US Naval Observatory (aa.usno.navy.mil/api/rstt/oneday), 2026-12-26
test.each([
    ['Kazbegi', 'Asia/Tbilisi', '2026-10-01', 42.66, 44.62, 6 * 60 + 58, 18 * 60 + 43],
    ['Zermatt', 'Europe/Zurich', '2026-06-21', 46.02, 7.75, 5 * 60 + 38, 21 * 60 + 23],
    ['Mount Cook', 'Pacific/Auckland', '2026-12-26', -43.6, 170.14, 5 * 60 + 57, 21 * 60 + 23],
])('sunrise and sunset: %s', (_, zone, date, lat, lng, sunrise, sunset) => {
    const parts = daylight(midnight(zone, date), lat, lng);
    expect(parts).toHaveLength(1);
    expect(Math.abs(parts[0][0] - sunrise)).toBeLessThanOrEqual(1);
    expect(Math.abs(parts[0][1] - sunset)).toBeLessThanOrEqual(1);
    expect(sliderRange(parts)).toEqual([parts[0][0] - 60, parts[0][1] + 60]);
});

test('Polar day and polar night', () => {
    const day = daylight(midnight('Europe/Oslo', '2026-06-21'), 69.65, 18.96);
    expect(day).toEqual([[0, 1440]]);
    expect(sliderRange(day)).toEqual([0, 1439]);
    const night = daylight(midnight('Europe/Oslo', '2026-12-21'), 69.65, 18.96);
    expect(night).toEqual([]);
    expect(sliderRange(night)).toEqual([0, 1439]);
    expect(intoDaylight(700, night)).toBe(700);
});

test('at night, the first time moves into the daylight', () => {
    expect(intoDaylight(100, [[400, 1100]])).toBe(460);
    expect(intoDaylight(600, [[400, 1100]])).toBe(600);
    expect(intoDaylight(1300, [[400, 1100]])).toBe(1040);
    // a day of an hour: not past its middle
    expect(intoDaylight(100, [[700, 760]])).toBe(730);
    expect(intoDaylight(1300, [[700, 760]])).toBe(730);
});
