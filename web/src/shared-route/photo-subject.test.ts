import { describe, expect, test } from 'vitest';
import { isOffSubject, photoSubject } from './photo-subject';

describe('the subject of a photo', () => {
    test.each([
        ['Mestia 2019', 'Mountains of Svaneti', 'scenery'],
        ['Wetterhorn', '', 'scenery'],
        ['Озеро Алаколь', '', 'scenery'],
        ['სოფელი დართლო და კოშკი', '', 'landmark'],
        ['Gergeti', 'Gergeti Trinity Church', 'landmark'],
        ['Church above the valley', '', 'scenery'],
        // the categories about the file do not count: «monuments», «Forest Service», the name of the author
        ['IMG 1', 'Cultural heritage monuments in Georgia with known IDs|Photographs by Forest Service', null],
        ['IMG 2', 'Cars by John Hill', null],
        ['IMG 3', 'Villages by John Hill', null],
        ['Old map of the valley', '', null],
        ['Document scan, trail', '', null],
        ['Butterfly on the ridge', '', null],
        ['Summit', 'Portraits of women', null],
        // people in the name of a place
        ['Old Man of Storr from the trail', 'Hills of the Isle of Skye', 'scenery'],
        ['Great ridge', "Mountains of the People's Republic of China", 'scenery'],
    ])('%s | %s → %s', (name, categories, subject) => {
        expect(photoSubject(name, categories.split('|'))).toBe(subject);
    });

    test('the name alone can exclude a photo', () => {
        expect(isOffSubject('Alpacas (33621932182)')).toBe(true);
        expect(isOffSubject('DSC 0042')).toBe(false);
    });
});
