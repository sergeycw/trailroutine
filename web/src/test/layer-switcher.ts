import { expect } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import '@/index.css';
import { STORAGE_KEY } from '@/layers/settings';

// The common steps of the browser tests of the layers in App on a real map; the tiles are a fixture.

export async function openSwitcher() {
    await page.getByTestId('layers-button').click();
    const switcher = page.getByTestId('layer-switcher');
    await expect.element(switcher).toBeVisible();
    return switcher;
}

export function storedListed(listed: Record<string, boolean>) {
    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ version: 1, groupDefaults: true, listed, custom: [], selection: null }),
    );
}

// The buttons of the column: the first three are the circles, then the heatmap button, the mountain shade button and the
// dated imagery button (design custom-bases-in-list, design shade-always-pinned)
export function columnButtons() {
    const group = page.getByRole('group', { name: 'Quick layers' }).element();
    return [...group.querySelectorAll('button[aria-pressed]')];
}

// the circles are the column buttons with an image: 1 to 4 pinned basemaps
export const circles = () => columnButtons().filter((button) => button.querySelector('img'));
export const names = () => circles().map((button) => button.getAttribute('aria-label'));
export const pressed = () => circles().map((button) => button.getAttribute('aria-pressed'));
export const heatmapButton = () => columnButtons().find((button) => !button.querySelector('img'));

// the rows of one part of the list, with the zoom hint
export function rowNames(switcher: ReturnType<typeof page.getByTestId>, part: string) {
    const group = switcher.getByRole('group', { name: part, exact: true }).element();
    return [...group.querySelectorAll('label[data-layer]')].map((row) => row.textContent?.trim());
}

// a choice in All layers; the list stays open after it
export async function pick(title: string) {
    const switcher = await openSwitcher();
    await switcher.getByText(title, { exact: true }).click();
    await userEvent.keyboard('{Escape}');
    await expect.element(switcher).not.toBeInTheDocument();
}
