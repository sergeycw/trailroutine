// Photos of a route from Wikimedia Commons (design add-route-photos). A track keeps the name of the file, not
// addresses: a foreign link cannot put its own address into the page, because every address is built here from fixed
// hosts.

export interface RoutePhoto {
    // the file as in the addresses of Commons, not encoded: «0/01/Knut_Voles_hytte.jpg»
    file: string;
    lat: number;
    lng: number;
    author: string;
    // the short name of the licence as Commons gives it: «CC BY-SA 4.0»
    licence: string;
}

// The search gives fewer (PHOTOS_SHOWN in shared-route/photo-search.ts); more in a foreign link are not read
export const PHOTOS_LIMIT = 12;
const AUTHOR_LIMIT = 100;
const LICENCE_LIMIT = 40;

// Sizes of thumbnails that Commons keeps ready: other widths are slower and can be refused
export type PhotoWidth = 500 | 1280;

const FILES = 'https://upload.wikimedia.org/wikipedia/commons';
// two directories of the hash and the name, without parts that change the address; \p{Cc} are control characters
const FILE = /^[0-9a-f]\/[0-9a-f]{2}\/[^/?#\\\p{Cc}]+$/u;

const inRange = (value: unknown, limit: number): value is number =>
    typeof value === 'number' && Math.abs(value) <= limit;

// A photo of a foreign link or of the autosave: null if it cannot be shown
export function checkedPhoto(value: unknown): RoutePhoto | null {
    const photo = value as Partial<RoutePhoto> | null | undefined;
    if (typeof photo?.file !== 'string' || photo.file.length > 300 || !FILE.test(photo.file)) {
        return null;
    }
    if (!inRange(photo.lat, 90) || !inRange(photo.lng, 180)) {
        return null;
    }
    if (typeof photo.author !== 'string' || typeof photo.licence !== 'string') {
        return null;
    }
    return {
        file: photo.file,
        lat: photo.lat,
        lng: photo.lng,
        author: photo.author.slice(0, AUTHOR_LIMIT),
        licence: photo.licence.slice(0, LICENCE_LIMIT),
    };
}

export function checkedPhotos(values: readonly unknown[]): RoutePhoto[] {
    return values
        .map(checkedPhoto)
        .filter((photo) => photo !== null)
        .slice(0, PHOTOS_LIMIT);
}

const nameOf = (file: string) => file.slice(file.lastIndexOf('/') + 1);

// The name that the photographer gave to the file is the only text about the picture
export const photoTitle = ({ file }: RoutePhoto) =>
    nameOf(file)
        .replace(/\.[^.]*$/, '')
        .replaceAll('_', ' ');

export function photoUrl({ file }: RoutePhoto, width: PhotoWidth): string {
    const name = encodeURIComponent(nameOf(file));
    return `${FILES}/thumb/${file.slice(0, 5)}${name}/${width}px-${name}`;
}

// The page of the file: the full description of the author and the licence
export function photoPage({ file }: RoutePhoto): string {
    return `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(nameOf(file))}`;
}

// The text of the licence by its short name; null for a name that is not Creative Commons — it stays plain text
export function licenceUrl({ licence }: RoutePhoto): string | null {
    if (/^CC0\b/i.test(licence)) {
        return 'https://creativecommons.org/publicdomain/zero/1.0/';
    }
    const match = /^CC (BY(?:-SA)?) (\d\.\d)(?: ([a-z]{2}))?$/i.exec(licence);
    if (!match) {
        return null;
    }
    // «CC BY-SA 3.0 de» is the text for one country
    const [, kind, version, country] = match;
    const path = [kind, version, country].filter(Boolean).join('/').toLowerCase();
    return `https://creativecommons.org/licenses/${path}/`;
}
