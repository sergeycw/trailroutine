import { describe, expect, test } from 'vitest';
import { nearestPlace, PEAK_REACH, type Place, pointsName, routeName, SETTLEMENT_REACH } from './auto-name';

// Spec tracks, «Name of a new track»: the pure parts, the place of a point and the form of the name

// one degree of latitude is about 111 km
const OMALO: Place = { name: 'Omalo', lat: 42.37, lng: 45.63, reach: SETTLEMENT_REACH };
const DOCHU: Place = { name: 'Dochu', lat: 42.4, lng: 45.52, reach: SETTLEMENT_REACH };
const PASS: Place = { name: 'Abano Pass', lat: 42.28, lng: 45.52, reach: PEAK_REACH };
const DATE = new Date(2026, 11, 14);

describe('nearestPlace', () => {
    test('the nearest place that reaches the point', () => {
        expect(nearestPlace([OMALO, DOCHU], { lat: 42.375, lng: 45.635 })).toBe('Omalo');
        expect(nearestPlace([OMALO, DOCHU], { lat: 42.401, lng: 45.521 })).toBe('Dochu');
    });

    test('a settlement reaches 3 km, a peak or a pass 500 m', () => {
        // 0.02° of latitude is about 2.2 km, 0.03° about 3.3 km
        expect(nearestPlace([OMALO], { lat: 42.39, lng: 45.63 })).toBe('Omalo');
        expect(nearestPlace([OMALO], { lat: 42.4, lng: 45.63 })).toBeNull();
        expect(nearestPlace([PASS], { lat: 42.283, lng: 45.52 })).toBe('Abano Pass');
        expect(nearestPlace([PASS], { lat: 42.29, lng: 45.52 })).toBeNull();
    });

    test('a near place out of its reach does not hide a far place in its reach', () => {
        const at = { lat: 42.29, lng: 45.52 };
        const village: Place = { name: 'Village', lat: 42.31, lng: 45.52, reach: SETTLEMENT_REACH };
        expect(nearestPlace([PASS, village], at)).toBe('Village');
        expect(nearestPlace([], at)).toBeNull();
    });
});

describe('pointsName', () => {
    test('the place or the date', () => {
        expect(pointsName('Omalo', DATE)).toBe('Omalo, points');
        expect(pointsName(null, DATE)).toBe('Dec 14, points');
    });
});

describe('routeName', () => {
    test('Two places', () => {
        expect(routeName('Omalo', 'Dochu', '8.42 km', DATE)).toBe('Omalo → Dochu');
    });

    test('One place', () => {
        expect(routeName('Omalo', null, '8.42 km', DATE)).toBe('Omalo, 8.42 km');
        expect(routeName(null, 'Dochu', '8.42 km', DATE)).toBe('Dochu, 8.42 km');
        // a loop: the length makes two loops from one village different
        expect(routeName('Omalo', 'Omalo', '12.3 km', DATE)).toBe('Omalo, 12.3 km');
    });

    test('No places', () => {
        expect(routeName(null, null, '8.42 km', DATE)).toBe('Dec 14, 8.42 km');
    });
});
