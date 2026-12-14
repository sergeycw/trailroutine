import { describe, expect, test } from 'vitest';
import { memoryStorage } from '@/test/memory-storage';
import { loadActivity, saveActivity, savedActivity } from './activity';

// Scenarios of the spec routing, «Выбор активности сохраняется»

describe('Выбор активности сохраняется', () => {
    test('Перезагрузка страницы', () => {
        const storage = memoryStorage();
        saveActivity(storage, 'mtb');
        expect(loadActivity(storage)).toBe('mtb');
    });

    test('Неизвестная сохранённая активность', () => {
        expect(loadActivity(memoryStorage({ 'nakarte-web:routing-activity': 'ski' }))).toBeNull();
    });

    test('Выбор из старого клиента', () => {
        expect(loadActivity(memoryStorage({ trackListRoutingActivity: 'gravel' }))).toBe('gravel');
    });

    test('свой выбор важнее старого', () => {
        const storage = memoryStorage({ trackListRoutingActivity: 'gravel' });
        saveActivity(storage, 'hiking');
        expect(loadActivity(storage)).toBe('hiking');
        expect(storage.getItem('trackListRoutingActivity')).toBe('gravel');
    });

    test('«Off» после перезагрузки', () => {
        const own = memoryStorage();
        saveActivity(own, 'mtb');
        saveActivity(own, null);
        expect(loadActivity(own)).toBeNull();
        expect(savedActivity(own)).toBeNull();

        const legacy = memoryStorage({ trackListRoutingActivity: 'gravel' });
        saveActivity(legacy, null);
        expect(loadActivity(legacy)).toBeNull();
        expect(legacy.getItem('trackListRoutingActivity')).toBe('gravel');
    });

    test('Первый визит', () => {
        const storage = memoryStorage();
        expect(loadActivity(storage)).toBe('hiking');
        expect(savedActivity(storage)).toBeUndefined();
        // a blocked storage is a first visit on each load
        expect(loadActivity(null)).toBe('hiking');
        saveActivity(null, 'mtb');
    });

    test('сохранённый выбор отличается от активности по умолчанию', () => {
        expect(savedActivity(memoryStorage({ 'nakarte-web:routing-activity': 'hiking' }))).toBe('hiking');
        expect(savedActivity(memoryStorage({ trackListRoutingActivity: 'gravel' }))).toBe('gravel');
    });
});
