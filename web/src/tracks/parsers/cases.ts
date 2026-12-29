import { expect, test } from 'vitest';
import { fixtureBytes } from '@/test/bytes';
import oldParsers from '../fixtures/old-parsers.json';
import type { GeoData } from '../model';
import { parseGeoFile } from '.';

// Parser scenarios on fixtures, shared by unit tests in Node (DOMParser from xmldom) and browser tests in Chromium: a
// difference between the two DOMParsers on these files fails one of the runs (design add-web-tracks, «Парсеры»).

const FILES = import.meta.glob<string>('../fixtures/files/*', { query: '?bytes', import: 'default', eager: true });

function file(name: string): Uint8Array {
    const base64 = FILES[`../fixtures/files/${name}`];
    if (base64 === undefined) {
        throw new Error(`нет фикстуры ${name}`);
    }
    return fixtureBytes(base64);
}

function parse(name: string): GeoData[] {
    return parseGeoFile(name, file(name));
}

function shape(data: GeoData) {
    return {
        name: data.name,
        error: data.error,
        segments: data.segments.map((line) => line.length),
        points: data.points.map((point) => point.name),
    };
}

interface OldGeoData {
    name: string;
    error?: string;
    tracks?: { lat: number; lng: number }[][];
    points?: { lat: number; lng: number; name: string }[];
}

export function parserCases() {
    // the behavior of the old client on these files is the requirement (fixtures/README.md)
    test.each(Object.entries(oldParsers as Record<string, OldGeoData[]>))('как старый клиент: %s', (name, expected) => {
        const actual = parse(name).map((data) => ({
            name: data.name,
            error: data.error,
            tracks: data.segments,
            points: data.points,
        }));
        expect(actual).toEqual(
            expected.map((old) => ({
                name: old.name,
                error: old.error,
                tracks: old.tracks ?? [],
                points: (old.points ?? []).map(({ lat, lng, name: pointName }) => ({ lat, lng, name: pointName })),
            })),
        );
    });

    test('Открыть GPX', () => {
        expect(parse('track_service_prototype_full.gpx').map(shape)).toEqual([
            {
                name: 'track_service_prototype_full.gpx',
                error: undefined,
                segments: [3, 4],
                points: ['Point 1', 'Точка 2'],
            },
        ]);
    });

    test('Архив с несколькими файлами', () => {
        // readme.txt and the directory are skipped; both names are read: the name in CP866 without the UTF-8 flag and
        // the name with the flag
        expect(parse('archive.zip').map(shape)).toEqual([
            { name: 'трек.gpx', error: undefined, segments: [2], points: [] },
            { name: 'track.plt', error: undefined, segments: [2, 2], points: [] },
            { name: 'юникод.gpx', error: undefined, segments: [2], points: [] },
        ]);
    });

    test('Кириллица в Windows-1251: GPX', () => {
        const [track] = parse('cp1251.gpx');
        expect(shape(track)).toEqual({ name: 'cp1251.gpx', error: undefined, segments: [2], points: ['Перевал'] });
    });

    test('Кириллица в Windows-1251: Ozi wpt', () => {
        expect(parse('points.wpt')[0].points.map((point) => point.name)).toEqual(['Перевал', 'Hut 2']);
    });

    test('Неизвестный формат', () => {
        expect(parse('unknown.txt')).toEqual([{ name: 'unknown.txt', segments: [], points: [], error: 'UNSUPPORTED' }]);
    });

    test('Испорченный трек', () => {
        const [track] = parse('corrupt.gpx');
        expect(track.error).toBe('CORRUPT');
        expect(track.segments).toEqual([
            [
                { lat: 41.7, lng: 44.8 },
                { lat: 41.71, lng: 44.81 },
            ],
        ]);
    });

    test('KML: LineString, gx:Track, точки и сущность в названии', () => {
        const [track] = parse('lines.kml');
        expect(shape(track)).toEqual({
            name: 'lines.kml',
            error: undefined,
            segments: [3, 2],
            points: ['Вершина & хижина'],
        });
        expect(track.segments[1][0]).toEqual({ lat: 41.6, lng: 44.7 });
    });

    test('KMZ — один трек из всех .kml архива', () => {
        expect(parse('track.kmz').map(shape)).toEqual([
            { name: 'track.kmz', error: undefined, segments: [3, 2, 2], points: ['Вершина & хижина'] },
        ]);
    });

    test('GeoJSON MultiLineString', () => {
        expect(parse('multi.geojson').map(shape)).toEqual([
            { name: 'multi.geojson', error: undefined, segments: [2, 2], points: [] },
        ]);
    });

    // name = what import-name.ts takes from the content; the rules for the names are in import-name.test.ts
    const trkpt = '<trkpt lat="41" lon="44"/><trkpt lat="42" lon="45"/>';
    const trk = (name: string) => `<trk>${name}<trkseg>${trkpt}</trkseg></trk>`;
    const line = '<LineString><coordinates>44,41 45,42</coordinates></LineString>';
    const placemark = (name: string) => `<Placemark>${name}${line}</Placemark>`;
    test.each([
        ['GPX: trk', `<gpx>${trk('<name><![CDATA[Omalo & Dochu]]></name>')}</gpx>`, 'Omalo & Dochu'],
        ['GPX: rte', '<gpx><rte><name>Omalo</name><rtept lat="41" lon="44"/></rte></gpx>', 'Omalo'],
        [
            'GPX: metadata with several trk',
            `<gpx><metadata><name>Tusheti</name></metadata>${trk('<name>Day 1</name>')}${trk('<name>Day 2</name>')}</gpx>`,
            'Tusheti',
        ],
        ['GPX 1.0: the name in the root', `<gpx><name>Tusheti</name>${trk('')}</gpx>`, 'Tusheti'],
        [
            'GPX: not the author, not a point',
            '<gpx><metadata><author><name>Nino</name></author></metadata><wpt lat="41" lon="44"><name>Hut</name></wpt>' +
                `<rte><rtept lat="41" lon="44"><name>Start</name></rtept></rte>${trk('')}</gpx>`,
            undefined,
        ],
        [
            'KML: Placemark',
            `<kml><Document><name>a.kml</name>${placemark('<name>Omalo</name>')}</Document></kml>`,
            'Omalo',
        ],
        [
            'KML: Document with technical names of lines',
            `<kml><Document><name>Tusheti</name>${placemark('<name>Line 1</name>')}</Document></kml>`,
            'Tusheti',
        ],
        [
            'KML: not a folder inside, not a point',
            `<kml><Document><Folder><name>Tracks</name>${placemark('')}</Folder>` +
                '<Placemark><name>Hut</name><Point><coordinates>44,41</coordinates></Point></Placemark></Document></kml>',
            undefined,
        ],
    ])('Name inside the file, %s', (_, text, name) => {
        const [track] = parseGeoFile('file', new TextEncoder().encode(text));
        expect(track.segments.length).toBeGreaterThan(0);
        expect(track.nameInFile).toBe(name);
        // links and messages take the file name from here
        expect(track.name).toBe('file');
    });

    test('Name inside the file, KMZ and Windows-1251', () => {
        expect(parse('track.kmz')[0].nameInFile).toBeUndefined();
        expect(parse('cp1251.gpx')[0].nameInFile).toBe('Тбилиси');
    });

    test('пустой файл — трек без данных, без ошибки', () => {
        expect(parse('empty.gpx').map(shape)).toEqual([
            { name: 'empty.gpx', error: undefined, segments: [], points: [] },
        ]);
    });
}
