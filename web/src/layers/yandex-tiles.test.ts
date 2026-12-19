import { describe, expect, test } from 'vitest';
import { yandexRows } from './yandex-tiles';

// The rows of the Yandex satellite (EPSG:3395) under a Web Mercator tile (design add-yandex-layers)
describe('yandexRows', () => {
    test('the equator is the same row in both projections', () => {
        const rows = yandexRows(1, 1, 2);
        expect(rows[0]).toBeCloseTo(1, 9);
    });

    test('in the north, the Yandex rows are to the south: z 11, Tbilisi', () => {
        // the Web Mercator tile y 762 at z 11 starts at 41.77°N; the difference of the projections there is
        // R·e²·sin φ ≈ 28 km, about 1.46 tiles of 19.6 km
        const rows = yandexRows(11, 762, 4);
        expect(rows[0] - 762).toBeGreaterThan(1.4);
        expect(rows[0] - 762).toBeLessThan(1.5);
        expect(rows[4] - rows[0]).toBeGreaterThan(0.99);
        expect(rows[4] - rows[0]).toBeLessThan(1.01);
    });

    test('the rows go down without gaps', () => {
        const rows = yandexRows(5, 9);
        for (let index = 1; index < rows.length; index++) {
            expect(rows[index]).toBeGreaterThan(rows[index - 1]);
        }
    });
});
