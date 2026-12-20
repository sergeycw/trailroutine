import { describe, expect, test } from 'vitest';
import { isSnowSeason } from './season';

describe('New Year snow', () => {
    test('Snow only in the season', () => {
        expect(isSnowSeason(new Date(2026, 11, 19, 23, 59))).toBe(false);
        expect(isSnowSeason(new Date(2026, 11, 20, 0, 0))).toBe(true);
        expect(isSnowSeason(new Date(2026, 11, 31))).toBe(true);
        expect(isSnowSeason(new Date(2027, 0, 1))).toBe(true);
        expect(isSnowSeason(new Date(2027, 0, 7, 23, 59))).toBe(true);
        expect(isSnowSeason(new Date(2027, 0, 8))).toBe(false);
        expect(isSnowSeason(new Date(2027, 6, 1))).toBe(false);
    });
});
