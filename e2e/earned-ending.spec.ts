import type { Locator, Page } from '@playwright/test';
import { DEFAULT_FRAGMENT_CATALOG } from '../src/game/expeditions/contentIndex';
import { expect, test } from './fixtures';
import {
  chooseTheme, expectInteractionPrompt, interact, launchToShip, moveToEntity, moveToPoint, openMissionPicker,
} from './support/game';

// Keep the animated walk affordable on software-rendered Chromium.
test.use({ launchOptions: { args: ['--disable-webgl'] } });

const total = DEFAULT_FRAGMENT_CATALOG.length;
const seed = 'fifth-6'; // Short Scriptorium circuit from the pad to the clue, safe and back.

async function continueTo(page: Page, destination: Locator) {
  const next = page.getByRole('button', { name: 'Continue', exact: true });
  const reveal = page.getByRole('button', { name: 'Show full line' });
  const line = page.locator('#dialogue-text').filter({ hasText: /\w/ });

  // Let the opener type past the dialogue guard. On later lines, wait for
  // the first character before using the player's normal reveal shortcut.
  await expect(next).toBeFocused();
  while (await next.isVisible()) {
    await page.keyboard.press('Enter');
    await expect(line.or(destination).first()).toBeVisible();
    if (await reveal.isVisible()) await reveal.press('Enter');
    await expect(next.or(destination)).toBeFocused();
  }
}

async function recoverLastPage(page: Page) {
  const shelf = DEFAULT_FRAGMENT_CATALOG.map(({ id }) => id).filter(id => id !== 'dickinson-hope');
  await page.addInitScript(collectedFragmentIds => {
    const key = 'starship-alexandria-save';
    if (localStorage.getItem(key)) return; // Reload the actual recovered shelf on the next visit.
    localStorage.setItem(key, JSON.stringify({
      version: 6,
      state: {
        schemaVersion: 6, collectedFragmentIds, hasSeenWelcome: true, hasSeenSurfaceHints: true,
        settings: { narrationEnabled: false, musicEnabled: false, sfxEnabled: false, ambienceEnabled: false },
      },
    }));
  }, shelf);
  await launchToShip(page, { seed, returning: true });
  await expect(page.getByRole('tab', { name: `Library ${total - 1}/${total}` })).toBeVisible();
  await expect(page.getByRole('button', { name: /Epilogue/ })).toHaveCount(0);

  const world = await chooseTheme(page, await openMissionPicker(page), 'scriptorium');
  expect(world.motionEnabled).toBe(true);
  await moveToEntity(page, 'clue');
  await interact(page);
  await page.keyboard.press('Escape');
  await moveToPoint(page, world.vault!.position, 'adjacent');
  await expectInteractionPrompt(page, /Archive Safe/i);
  const safe = await interact(page);
  await continueTo(page, safe.getByRole('button', { name: 'Read recovered excerpt' }));
  await page.keyboard.press('r');
  const reader = page.getByRole('dialog', { name: /Emily Dickinson/ });
  await expect(reader).toHaveAccessibleDescription(/Hope.*All fragments recovered/);
  await page.keyboard.press('Escape');
  await moveToPoint(page, world.extraction);
  const transporter = await interact(page);
  await transporter.getByRole('button', { name: 'Yes', exact: true }).press('Enter');
}

test('@motion bringing home the last page earns Red silk and preserves the complete shelf', async ({ page }) => {
  await recoverLastPage(page);
  const ending = page.getByRole('dialog', { name: 'Dialogue' });
  await expect(ending).toContainText('The final fragment is aboard');
  // The final return is productive, even though this shelf was already nearly full.
  expect(await page.evaluate(() => window.__launchEvents!.filter(({ name }) =>
    ['first_landing', 'first_recovery', 'productive_return'].includes(name),
  ))).toEqual([
    { name: 'first_landing', properties: { entry: 'resume', site: 'scriptorium' } },
    { name: 'productive_return', properties: { entry: 'resume' } },
  ]);
  await continueTo(page, page.getByRole('button', { name: /Skip film/ }));

  const film = page.getByLabel('Red silk, a fifteen-second film');
  await expect(film).toBeVisible();
  await expect.poll(() => film.evaluate((video: HTMLVideoElement) => video.currentTime)).toBeGreaterThan(1);
  await expect(page.getByRole('button', { name: 'Open the first page' })).toBeFocused({ timeout: 30_000 });
  await page.keyboard.press('y');
  await expect(page.getByRole('region', { name: 'Hope' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#game-controls')).toBeFocused();

  await launchToShip(page, { seed, returning: true });
  await expect(page.getByRole('tab', { name: `Library ${total}/${total}` })).toBeVisible();
  await expect(page.getByRole('button', { name: /Epilogue/ })).toBeVisible();
});

test('@motion opening Epilogue on arrival shows the ending just once', async ({ page }) => {
  await recoverLastPage(page);
  const epilogue = page.getByRole('button', { name: /Epilogue/ });
  await epilogue.press('Enter');
  // Let the first line finish typing past the automatic presentation deadline.
  await expect(page.getByRole('dialog')).toContainText('The final fragment is aboard');
  await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(epilogue).toBeFocused();

  // A pending replay can steal the very next frame after focus is restored.
  await page.locator('#game-controls').press('f');
  await expect(page.getByRole('dialog')).toContainText('Felix Moss');
});

test('@motion going straight to the passage on the last return leaves one ending waiting', async ({ page }) => {
  await recoverLastPage(page);
  await expect(page.getByRole('button', { name: /Epilogue/ })).toBeVisible();
  await page.locator('#game-controls').press('m');
  await page.getByRole('tab', { name: 'Whole ship' }).press('Enter');
  await page.getByRole('button', { name: 'Go to Passage window', exact: true }).press('Enter');
  await expect(page.getByRole('dialog')).toContainText('The final fragment is aboard');
  await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#deck-panel')).toContainText('Passage window');
  await page.locator('#game-controls').press('f');
  await expect(page.getByRole('dialog')).toContainText('Felix Moss');
});
