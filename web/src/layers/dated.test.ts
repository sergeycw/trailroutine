import { describe, expect, test } from 'vitest';
import { buildCatalog, type LayerDef } from './catalog';
import {
    centerTiles,
    datesUrl,
    defaultDate,
    fetchDates,
    type ImageryDate,
    isDate,
    parseDateParam,
    parseDates,
    withDate,
} from './dated';
import granules from './fixtures/hls-granules.json';

const TODAY = new Date('2026-10-12T09:00:00Z');
const KAZBEGI = { lat: 42.7, lng: 44.6 };

function granule(title: string, time: string, cloud: string) {
    return { title, time_start: time, cloud_cover: cloud };
}

describe('Снимки по датам: даты съёмки', () => {
    // the real answer of NASA CMR of 2026-12-15 over Kazbegi. Earth Search also had 2026-12-09 (cloud cover 4 %) there,
    // and GIBS had no imagery for that day
    test('ответ каталога HLS у Казбеги: дни от свежего к старому, снимки дня схлопнуты, облачность — наименьшая', () => {
        const dates = parseDates(granules);
        expect(dates.slice(0, 4)).toEqual([
            { date: '2026-12-11', cloudCover: 60, satellites: ['Landsat', 'Sentinel-2'] },
            { date: '2026-12-06', cloudCover: 95, satellites: ['Sentinel-2'] },
            { date: '2026-12-04', cloudCover: 72, satellites: ['Sentinel-2'] },
            { date: '2026-12-03', cloudCover: 57, satellites: ['Landsat', 'Sentinel-2'] },
        ]);
        expect(dates.find((item) => item.date === '2026-11-17')?.satellites).toEqual(['Landsat']);
        expect(dates.find((item) => item.date === '2026-11-06')?.cloudCover).toBe(20);
        expect(new Set(dates.map((item) => item.date)).size).toBe(dates.length);
    });

    test('чужие продукты и снимки без даты отбрасываются, облачность может отсутствовать', () => {
        const dates = parseDates({
            feed: {
                entry: [
                    granule('HLS.S30.T38TMN.2026274T075321.v2.0', '2026-10-01T07:53:21Z', ''),
                    granule('HLS.L30.T38TMN.2026275T074325.v2.0', '2026-10-02T07:43:25Z', '5'),
                    granule('MOD09GA.A2026276.h21v04.061', '2026-10-03T00:00:00Z', '1'),
                    { title: 'HLS.S30.T38TMN.2026277T075321.v2.0' },
                ],
            },
        });
        expect(dates).toEqual([
            { date: '2026-10-02', cloudCover: 5, satellites: ['Landsat'] },
            { date: '2026-10-01', cloudCover: null, satellites: ['Sentinel-2'] },
        ]);
    });

    test('ответ без списка снимков — ошибка', () => {
        expect(() => parseDates({ errors: ['BadRequest'] })).toThrow();
    });

    test('запрос: оба продукта HLS, точка центра, 90 дней, по убыванию даты', () => {
        const url = new URL(datesUrl(KAZBEGI, TODAY));
        expect(url.origin + url.pathname).toBe('https://cmr.earthdata.nasa.gov/search/granules.json');
        expect(url.searchParams.getAll('short_name')).toEqual(['HLSS30', 'HLSL30']);
        expect(url.searchParams.get('point')).toBe('44.6,42.7');
        expect(url.searchParams.get('temporal')).toBe('2026-07-14T00:00:00Z,');
        expect(url.searchParams.get('sort_key')).toBe('-start_date');
    });

    test('ошибка сервиса — исключение', async () => {
        const failing: typeof fetch = async () => new Response('', { status: 502 });
        await expect(fetchDates(failing, KAZBEGI, TODAY)).rejects.toThrow('HTTP 502');
    });
});

describe('Дата снимка по умолчанию', () => {
    const day = (date: string, cloudCover: number | null): ImageryDate => ({
        date,
        cloudCover,
        satellites: ['Sentinel-2'],
    });

    test('Дата по умолчанию', () => {
        const dates = [day('2026-10-10', 8), day('2026-10-07', 97), day('2026-10-05', 2)];
        expect(defaultDate(dates, TODAY)).toBe('2026-10-05');
    });

    test('Съёмка без снимка HLS', () => {
        expect(defaultDate(parseDates(granules), new Date('2026-12-15T09:00:00Z'))).toBe('2026-11-14');
    });

    test('ясной нет — наименее облачная из готовых, все свежие — самая свежая, пусто — null', () => {
        expect(defaultDate([day('2026-10-09', 40), day('2026-10-05', 30), day('2026-10-01', 90)], TODAY)).toBe(
            '2026-10-05',
        );
        expect(defaultDate([day('2026-10-11', 90), day('2026-10-10', 1)], TODAY)).toBe('2026-10-11');
        expect(defaultDate([], TODAY)).toBeNull();
    });
});

describe('Снимки по датам: дата в адресе и слой', () => {
    test('d= — только настоящая дата ГГГГ-ММ-ДД', () => {
        expect(parseDateParam(['2026-10-05'])).toBe('2026-10-05');
        for (const values of [['2026-02-30'], ['2026-1-5'], ['2013-03-21'], ['2026-10-05', 'x'], [], undefined]) {
            expect(parseDateParam(values)).toBeNull();
        }
        expect(isDate('2024-02-29')).toBe(true);
        expect(parseDateParam(['2013-03-22'])).toBe('2013-03-22');
    });

    test('Снимок за дату из ссылки: дата в адресах тайлов, год в подписи', () => {
        const catalog = buildCatalog({ pixelRatio: 1, language: 'en', corsProxyUrl: 'https://proxy.test/' });
        const hls = catalog.find((layer) => layer.code === 'Hls') as LayerDef;
        const dated = withDate(hls, '2026-10-05');
        expect(dated.source.tiles).toEqual([
            'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/HLS_L30_Nadir_BRDF_Adjusted_Reflectance/default/2026-10-05/GoogleMapsCompatible_Level12/{z}/{y}/{x}.png',
            'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/HLS_S30_Nadir_BRDF_Adjusted_Reflectance/default/2026-10-05/GoogleMapsCompatible_Level12/{z}/{y}/{x}.png',
        ]);
        expect(dated.source.attribution).toContain('Copernicus Sentinel data 2026,');
        expect(hls.source.tiles?.[0]).toContain('{date}');
    });

    test('тайлы центра карты: зум тайлов на 1 больше зума карты, но не больше 12', () => {
        const at = (zoom: number) => centerTiles(['l/{z}/{y}/{x}', 's/{z}/{y}/{x}'], { ...KAZBEGI, zoom });
        expect(at(11)).toEqual(['l/12/1509/2555', 's/12/1509/2555']);
        expect(at(16)).toEqual(at(11));
        expect(at(7)).toEqual(['l/8/94/159', 's/8/94/159']);
    });
});
