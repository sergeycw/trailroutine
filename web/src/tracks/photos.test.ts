import { describe, expect, test } from 'vitest';
import { checkedPhotos, licenceUrl, PHOTOS_LIMIT, photoPage, photoTitle, photoUrl, type RoutePhoto } from './photos';

const PHOTO: RoutePhoto = {
    file: 'a/ab/Lac_Blanc,_côté_sud.jpg',
    lat: 45.98,
    lng: 6.89,
    author: 'Ann',
    licence: 'CC BY-SA 4.0',
};

describe('addresses of a photo', () => {
    test('the picture and the page are on the hosts of Wikimedia, the name is escaped', () => {
        const name = 'Lac_Blanc%2C_c%C3%B4t%C3%A9_sud.jpg';
        expect(photoUrl(PHOTO, 500)).toBe(
            `https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/${name}/500px-${name}`,
        );
        expect(photoPage(PHOTO)).toBe(`https://commons.wikimedia.org/wiki/File:${name}`);
        expect(photoTitle(PHOTO)).toBe('Lac Blanc, côté sud');
    });

    test('a licence that has a page gets its address', () => {
        const url = (licence: string) => licenceUrl({ ...PHOTO, licence });
        expect(url('CC BY-SA 4.0')).toBe('https://creativecommons.org/licenses/by-sa/4.0/');
        expect(url('CC BY 3.0 de')).toBe('https://creativecommons.org/licenses/by/3.0/de/');
        expect(url('CC0')).toBe('https://creativecommons.org/publicdomain/zero/1.0/');
        expect(url('Public domain')).toBeNull();
        expect(url('javascript:alert(1)')).toBeNull();
    });
});

describe('Wrong photo data in a link', () => {
    test.each([
        ['a file of another host', { file: 'https://example.com/a.jpg' }],
        ['a way out of the directory', { file: 'a/ab/../../x.jpg' }],
        ['a query in the name', { file: 'a/ab/x.jpg?y=1' }],
        ['a long name', { file: `a/ab/${'x'.repeat(300)}.jpg` }],
        ['a latitude out of range', { lat: 91 }],
        ['a longitude that is not a number', { lng: Number.NaN }],
        ['no author', { author: undefined }],
    ])('%s: the photo is dropped, the others stay', (_, fields) => {
        expect(checkedPhotos([{ ...PHOTO, ...fields }, PHOTO])).toEqual([PHOTO]);
    });

    test('a long list and long texts are cut', () => {
        const long = { ...PHOTO, author: 'a'.repeat(500), licence: 'l'.repeat(500) };
        const photos = checkedPhotos(new Array(PHOTOS_LIMIT + 5).fill(long));
        expect(photos).toHaveLength(PHOTOS_LIMIT);
        expect(photos[0].author).toHaveLength(100);
        expect(photos[0].licence).toHaveLength(40);
    });
});
