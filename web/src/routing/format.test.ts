import { describe, expect, test } from 'vitest';
import { formatDuration } from './format';

// Spec route-editing, «Route numbers in the editor row»: the time is an estimate, rounded to 5 minutes under an hour
// and to 10 minutes from an hour
describe('formatDuration', () => {
    test('under an hour: to 5 minutes, not below 5', () => {
        expect(formatDuration(20)).toBe('~5 min');
        expect(formatDuration(12 * 60)).toBe('~10 min');
        expect(formatDuration(44 * 60)).toBe('~45 min');
        expect(formatDuration(57 * 60)).toBe('~55 min');
    });

    test('from an hour: to 10 minutes', () => {
        expect(formatDuration(58 * 60)).toBe('~1 h');
        expect(formatDuration(3600)).toBe('~1 h');
        expect(formatDuration(8504)).toBe('~2 h 20 min');
        expect(formatDuration(12104)).toBe('~3 h 20 min');
        expect(formatDuration(6 * 3600 + 56 * 60)).toBe('~7 h');
        expect(formatDuration(26 * 3600)).toBe('~26 h');
    });
});
