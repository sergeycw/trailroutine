import { describe } from 'vitest';
import { parserCases } from './cases';

// the same scenarios as parsers.test.ts, but with the browser DOMParser
describe('парсеры в Chromium', () => parserCases());
