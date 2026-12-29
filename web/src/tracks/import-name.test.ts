import { describe, expect, test } from 'vitest';
import { exportTrack, fileBaseName } from './export';
import { cleanFileName, nameInFile, withReadableName } from './import-name';
import { prepareImport } from './import-result';
import { geoData } from './model';

// Spec track-files, «Name of an imported track»

describe('File name without a name inside', () => {
    test.each([
        // the report of the user
        ['2025-10-10_2625872891_National Park Sabaduri - komoot.gpx', 'National Park Sabaduri'],
        // extension
        ['Omalo.gpx', 'Omalo'],
        ['Omalo.KML', 'Omalo'],
        ['Omalo.kmz', 'Omalo'],
        ['Omalo.geojson', 'Omalo'],
        ['Omalo.json', 'Omalo'],
        ['Omalo.plt', 'Omalo'],
        ['Omalo.rte', 'Omalo'],
        ['Omalo.wpt', 'Omalo'],
        ['Omalo.zip', 'Omalo'],
        ['Omalo.txt', 'Omalo.txt'],
        ['Mt. Shkhara 5.193.gpx', 'Mt. Shkhara 5.193'],
        // date and id
        ['2025-10-10 Omalo.gpx', 'Omalo'],
        ['2025-10-10-Omalo.gpx', 'Omalo'],
        ['2625872891_Omalo.gpx', 'Omalo'],
        ['12345_Omalo.gpx', '12345 Omalo'],
        ['2625872891 Omalo.gpx', '2625872891 Omalo'],
        ['Omalo 2025-10-10.gpx', 'Omalo 2025-10-10'],
        // nothing useful after the date and the id
        ['2025-10-10.gpx', '2025-10-10'],
        ['2625872891.gpx', '2625872891'],
        ['405.gpx', '405'],
        ['2025-10-10_2625872891.gpx', '2025-10-10 2625872891'],
        ['2024-05-01_10-20_Wed.gpx', '2024-05-01 10-20 Wed'],
        ['2024-05-01 track.gpx', '2024-05-01 track'],
        // komoot
        ['Omalo - komoot.gpx', 'Omalo'],
        ['Omalo - Komoot (1).gpx', 'Omalo (1)'],
        ['Omalo_-_komoot.gpx', 'Omalo'],
        ['komoot.gpx', 'komoot'],
        ['My komoot tour.gpx', 'My komoot tour'],
        // underscores
        ['Omalo_to__Dochu.gpx', 'Omalo to Dochu'],
        ['Omalo_1 to Dochu.gpx', 'Omalo_1 to Dochu'],
        // other alphabets, the decomposed form of macOS, emoji
        ['2025-10-10_Перевал_Абано.gpx', 'Перевал Абано'],
        ['თუშეთი.gpx', 'თუშეთი'],
        ['Чёрный мой.gpx'.normalize('NFD'), 'Чёрный мой'],
        ['2025-10-10_Omalo 🏔️🇬🇪.gpx', 'Omalo 🏔️🇬🇪'],
        ['🏔️.gpx', '🏔️'],
        // no name at all
        ['.gpx', '.gpx'],
        ['_.gpx', '_'],
        ['', ''],
        // folders of an archive
        ['Tusheti/2025-10-10_Omalo.gpx', 'Omalo'],
        ['Tusheti\\Omalo.gpx', 'Omalo'],
    ])('%s → %s', (file, name) => {
        expect(cleanFileName(file)).toBe(name);
    });
});

describe('Name inside the file', () => {
    test('Name of the only line', () => {
        expect(nameInFile(['Omalo - Dochu'], 'Wikiloc - Omalo - Dochu')).toBe('Omalo - Dochu');
    });

    test('Several lines', () => {
        expect(nameInFile(['Day 1', 'Day 2'], 'Tusheti')).toBe('Tusheti');
        expect(nameInFile(['Day 1', null], 'Tusheti')).toBe('Tusheti');
        expect(nameInFile(['Day 1', 'Day 2'], null)).toBeUndefined();
        expect(nameInFile(['Tusheti', ' Tusheti'], null)).toBe('Tusheti');
    });

    test('White space, line breaks and an extension', () => {
        expect(nameInFile(['\n  Omalo\n  Dochu\t'], null)).toBe('Omalo Dochu');
        expect(nameInFile([], 'Omalo.kml')).toBe('Omalo');
    });

    test.each([
        '',
        ' \n ',
        '-',
        '2625872891',
        '2012-05-09 19:09:20 Auto',
        '2012-01-05 12.58.05 Auto',
        '2017-12-26 13:48:50 Week',
        '2024-05-01T10:20:33Z',
        '2024-05-01T10:20:33.000Z',
        '20240501T102033Z',
        '2024-05-01_10-20_Wed',
        'Track',
        'TRACK 001',
        'Track_1',
        'Trk',
        'Line 1',
        'New Track',
        'Untitled',
        'Untitled Path.kml',
        'Untitled map',
        'KmlFile',
        'GPS device',
        'doc.kml',
        'ACTIVE LOG',
        'ACTIVE LOG 003',
        'ACTIVE LOG: 09 MAY 2012 10:33',
        'Current Track: 09 MAY 2012 10:33',
        'Новый трек',
        'Трек 1',
        'Без названия',
    ])('Technical name «%s»', (name) => {
        expect(nameInFile([name], null)).toBeUndefined();
        expect(nameInFile([name], 'Tusheti')).toBe('Tusheti');
    });

    test.each([
        'Day 1',
        'Morning hike',
        'Track to Omalo',
        'Pathfinder',
        'Wedding walk',
        '2024-05-01 Omalo',
        'Trek 🏔️',
        '🏔️',
        'თუშეთი',
        'Маршрут на перевал',
        'Без названия вершина',
    ])('Name of a person «%s»', (name) => {
        expect(nameInFile([name], 'Tusheti')).toBe(name);
    });
});

test('Name inside the file is stronger than the file name', () => {
    expect(withReadableName(geoData('activity_1.gpx', { nameInFile: 'Omalo' })).name).toBe('Omalo');
    expect(withReadableName(geoData('2025-10-10_Omalo.gpx')).name).toBe('Omalo');
});

test('Message about a file', () => {
    const file = '2025-10-10_Omalo.gpx';
    expect(prepareImport([withReadableName(geoData(file, { error: 'CORRUPT' }))]).messages).toEqual([
        `File "${file}" is corrupt, no data could be loaded`,
    ]);
});

test('Saved file of an imported track', () => {
    // the browser replaces the characters that a file system does not take, but Safari loses a name with a line break
    const segments = [
        [
            { lat: 41, lng: 44 },
            { lat: 42, lng: 45 },
        ],
    ];
    const saved = (name: string | undefined) => exportTrack({ name: name ?? '', segments, points: [] }, 'gpx').filename;
    expect(saved(nameInFile(['Omalo\n/ Dochu 🏔️'], null))).toBe('Omalo / Dochu 🏔️.gpx');
    expect(saved(cleanFileName('2025-10-10_2625872891_National Park Sabaduri - komoot.gpx'))).toBe(
        'National Park Sabaduri.gpx',
    );
    expect(fileBaseName(cleanFileName('.gpx'))).not.toBe('');
});
