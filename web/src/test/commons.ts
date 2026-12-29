import { TILE_FIXTURE_URL } from '@/test/tiles';
import type { RoutePhoto } from '@/tracks/photos';

export const COMMONS = 'https://commons.wikimedia.org/w/api.php';

const pageOf = ({ file, lat, lng, author, licence }: RoutePhoto) => ({
    coordinates: [{ lat, lon: lng }],
    imageinfo: [
        {
            width: 4000,
            height: 3000,
            mime: 'image/jpeg',
            url: `https://upload.wikimedia.org/wikipedia/commons/${file}`,
            thumburl: TILE_FIXTURE_URL,
            extmetadata: {
                Artist: { value: author },
                LicenseShortName: { value: licence },
                Categories: { value: 'Views of the valley' },
            },
        },
    ],
});

// One answer of Wikimedia Commons for both requests of the photo search (tracks/photo-search.ts): the search takes
// `geosearch`, the request for the images takes `pages`
export const commonsAnswer = (photos: RoutePhoto[]) => ({
    query: {
        pages: photos.map(pageOf),
        geosearch: photos.map(({ file, lat, lng }, pageid) => ({
            pageid,
            title: `File:${file.slice(5)}`,
            lat,
            lon: lng,
            dist: 0,
        })),
    },
});
