import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

// An SVG icon cannot read the CSS variables of the page: its colors are a copy. After a change here, run
// scripts/favicon.mjs and replace the icon in public/card.jpg.
test('Color of the icon', () => {
    const css = read('./index.css');
    const color = (name: string) => css.match(new RegExp(`^\\s*--${name}: (#[0-9a-f]{6});`, 'mu'))?.[1];
    const icon = read('../public/favicon.svg');
    expect(color('primary')).toBeDefined();
    expect(icon.match(/<rect[^>]*fill="([^"]+)"/u)?.[1]).toBe(color('primary'));
    expect(icon.match(/stroke="([^"]+)"/u)?.[1]).toBe(color('primary-foreground'));
});
