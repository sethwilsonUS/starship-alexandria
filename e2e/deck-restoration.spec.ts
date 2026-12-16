import type { Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import YAML from 'yaml';
import { expect, test } from './fixtures';
import {
  chooseTheme,
  interact,
  launchToShip,
  moveToEntity,
  moveToPoint,
  openMissionPicker,
} from './support/game';

test.use({ launchOptions: { args: ['--disable-webgl'] } });

test('Canvas keeps the standard frame without offering unsupported graphics modes', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  const begin = page.getByRole('button', { name: /Begin recovery/ });
  await expect(begin).toBeEnabled();
  await expect(page.getByRole('combobox', { name: 'Graphics' })).toHaveCount(0);
  await begin.press('Enter');
  await page.getByRole('button', { name: /Skip film/ }).press('Escape');
  const canvas = page.locator('#game-container canvas');
  await expect(canvas).toHaveAttribute('width', '1536');
  await expect(canvas).toHaveAttribute('height', '864');
});

test('the first empty-handed return gets a welcome and the crew shortcuts stay usable', async ({ page }) => {
  await launchToShip(page, { seed: 'archive-17' });
  const deck = page.getByRole('tab', { name: 'Deck' });
  const leaveEmpty = async () => {
    await chooseTheme(page, await openMissionPicker(page), 'scriptorium');
    await page.waitForFunction(() => window.__STARSHIP_E2E__?.inputReady);
    await page.locator('#game-controls').focus();
    const transporter = await interact(page);
    await transporter.getByRole('button', { name: /Yes|Leave anyway/ }).click();
    await expect(page.getByRole('region', { name: 'Library Collection' }).getByRole('status')).toContainText('Transporter');
  };
  await expect(deck).toHaveAccessibleDescription(/cup waits.*radio earpiece/);
  await leaveEmpty();
  await expect(deck).toHaveAccessibleDescription(/marks her place.*chipped cup.*breathes out.*saucer/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.locator('#game-controls').focus();
  await page.keyboard.press('f');
  await expect(page.getByRole('dialog')).toContainText('Felix Moss');
  await page.keyboard.press('Escape');
  await expect(page.locator('#game-controls')).toBeFocused();
  await leaveEmpty();
  await expect(deck).toHaveAccessibleDescription(/cup waits.*radio earpiece/);
});

async function startOnSecondShelf(page: Page, retired = false) {
  const { books } = YAML.parse(readFileSync('public/content/books.yaml', 'utf8')) as {
    books: { fragments: { id: string }[] }[];
  };
  const ids = books.flatMap((book) => book.fragments.map((fragment) => fragment.id));
  await page.addInitScript(
    (collectedFragmentIds) => {
      const key = 'starship-alexandria-save';
      if (localStorage.getItem(key)) return;
      localStorage.setItem(
        key,
        JSON.stringify({
          version: 7,
          state: {
            schemaVersion: 7,
            collectedFragmentIds,
            hasSeenHowToPlay: true,
            hasSeenSurfaceHints: true,
            settings: {
              narrationEnabled: false,
              musicEnabled: false,
              sfxEnabled: false,
              ambienceEnabled: false,
            },
          },
        }),
      );
    },
    [...ids.slice(0, 41), ...(retired ? ['retired-fragment'] : [])],
  );
}

test('Resume waits for the correct gallery when a fragment has been retired', async ({ page }) => {
  await startOnSecondShelf(page, true);
  const corrected = '**/deck-garden-day.webp';
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(corrected, async (route) => {
    await held;
    await route.continue();
  });
  const requested = page.waitForRequest(corrected);
  await page.goto('/?seed=archive-17');
  const resume = page.getByRole('button', { name: 'Resume aboard Alexandria' });
  try {
    await requested;
    await expect(resume).toBeDisabled();
  } finally {
    release();
  }
  await resume.click();
  await expect(page.getByRole('tab', { name: 'Deck' })).toHaveAccessibleDescription(
    /Daylight.*Flowers trail/,
  );
  await chooseTheme(page, await openMissionPicker(page), 'scriptorium');
});

test('filling the second shelf restores the clock gallery and keeps it when browsing or reloading', async ({
  page,
}) => {
  await startOnSecondShelf(page);

  // Routing disables the HTTP cache so the second launch must request its own artwork.
  const plates: string[] = [];
  await page.route(/\/lamplight\/ship\/(deck-[a-z-]+|orbit-(sunrise|day|sunset|night))\.webp$/, (route) => {
    plates.push(new URL(route.request().url()).pathname.split('/').pop()!);
    return route.continue();
  });
  const launch = () => launchToShip(page, { returning: true, seed: 'archive-17' });
  const deck = page.getByRole('region', { name: 'Library Collection' });
  const tab = deck.getByRole('tab', { name: 'Deck' });
  const shelf = deck.getByRole('combobox', { name: 'Shelf on display' });
  await launch();
  await expect(tab).toHaveAccessibleDescription(/Flowers trail/);
  await expect(shelf.locator('option:checked')).toHaveText('Shelf 2 · 20/21');
  expect(plates.splice(0).sort()).toEqual(['deck-garden-day.webp', 'orbit-day.webp']);

  // This seed places a loose fragment three steps from the transporter.
  const world = await chooseTheme(page, await openMissionPicker(page), 'scriptorium');
  await moveToEntity(page, 'fragment');
  const reader = await interact(page);
  await reader.getByRole('button', { name: 'Close reading view' }).click();
  await moveToPoint(page, world.extraction);
  const transporter = await interact(page);
  await transporter.getByRole('button', { name: /Yes|Leave anyway/ }).click();

  // The dock appears before the new scene has loaded. The station hint is
  // emitted only when the traveller can walk away from the pad again.
  await expect(deck.getByRole('status')).toContainText('Transporter');
  await expect(shelf.locator('option:checked')).toHaveText('Shelf 2 · 21/21');
  await shelf.selectOption('0');
  await expect(shelf).toHaveValue('0');
  await expect(tab).toHaveAccessibleDescription(/brass dial.*marks her place/);
  const restored = ['deck-orrery-sunset.webp', 'orbit-sunset.webp'];
  expect(plates.splice(0).sort()).toEqual(restored);

  await launch();
  await expect(tab).toHaveAccessibleDescription(/brass dial/);
  await expect(shelf.locator('option:checked')).toHaveText('Shelf 2 · 21/21');
  expect(plates.sort()).toEqual(restored);
});
