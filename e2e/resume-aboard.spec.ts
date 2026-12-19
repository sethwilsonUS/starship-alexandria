import type { Page } from '@playwright/test';
import { DEFAULT_FRAGMENT_CATALOG } from '../src/game/expeditions/contentIndex';
import { expect, navigationTest as test } from './fixtures';
import { chooseTheme, interact, launchToShip, moveToEntity, openMissionPicker } from './support/game';

const key = 'starship-alexandria-save';

function saved(page: Page) {
  return page.evaluate((name) => JSON.parse(localStorage.getItem(name)!).state, key);
}

async function resume(page: Page, place: string) {
  await page.reload();
  const enter = page.getByRole('button', { name: 'Resume aboard Alexandria' });
  await expect(enter).toBeEnabled();
  await expect(enter).toHaveAccessibleDescription(place);
  await enter.press('Enter');
  await expect(page.locator('#game-controls')).toBeFocused();
  await expect(page.getByRole('log')).toContainText(place);
  await expect(page.getByRole('tab', { name: 'Deck' })).toHaveAccessibleDescription(/cup waits.*radio earpiece/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await page.evaluate(() => (window.__launchEvents ?? []).filter(({ name }) =>
    name === 'productive_return'))).toEqual([]);
}

test('resuming halfway through a guided walk returns to the last completed stop @cross-browser', async ({ page }) => {
  await launchToShip(page);
  const deck = page.locator('#deck-panel');
  await page.keyboard.press('m');
  await page.getByRole('button', { name: 'Walk to Reading desk' }).press('Enter');
  await expect(deck.getByRole('button', { name: /Reading desk/ })).toBeVisible();
  await page.clock.install();
  // Hold the game clock on the way across the floor, just as the archivist
  // passes other stations. An interrupted walk should have no effect.
  await page.clock.pauseAt(new Date(Date.now() + 2000));
  await page.keyboard.press('m');
  await page.getByRole('button', { name: 'Walk to Transporter' }).press('Enter');
  await page.clock.runFor(900);
  await expect(deck.getByRole('button', { name: /Stop walk/ })).toBeVisible();
  expect((await saved(page)).lastShipStop).toBe('desk');
  await page.clock.resume();
  await resume(page, 'Reading desk');
  await expect(deck.getByRole('button', { name: /Reading desk/ })).toBeVisible();
  await expect(deck.getByRole('button', { name: /Stop walk/ })).toHaveCount(0);
  await page.keyboard.press('e');
  await expect(page.getByRole('dialog', { name: 'The Alexandria Archives' })).toBeVisible();
});

test('free walking, a crew shortcut and a cancelled trip preserve the proper stop', async ({ page }) => {
  await launchToShip(page);
  const deck = page.locator('#deck-panel');
  await page.keyboard.down('a');
  await expect(deck.getByRole('button', { name: /Reading desk/ })).toBeVisible();
  await page.keyboard.up('a');
  await resume(page, 'Reading desk');
  await page.keyboard.press('f');
  await expect(page.getByRole('dialog')).toContainText('Felix Moss');
  await resume(page, 'Felix’s desk');
  await expect(deck.getByRole('button', { name: /Talk to Felix/ })).toBeVisible();
  await openMissionPicker(page);
  await page.keyboard.press('Escape');
  await resume(page, 'Felix’s desk');
  await page.keyboard.press('e');
  await expect(page.getByRole('dialog')).toContainText('Felix Moss');
});

test('an interrupted surface pickup resumes on the archive floor, a real return on the pad', async ({ page }) => {
  await launchToShip(page, { seed: 'lamplight-823' });
  await page.keyboard.press('k');
  await expect(page.getByRole('dialog')).toContainText('Kit Finch');
  await page.keyboard.press('Escape');
  expect((await saved(page)).lastShipStop).toBe('kit');
  await chooseTheme(page, await openMissionPicker(page), 'library');
  await moveToEntity(page, 'fragment');
  await interact(page);
  await expect(page.getByRole('button', { name: 'Close reading view' })).toBeVisible();
  const interrupted = await saved(page);
  expect(interrupted.lastShipStop).toBeNull();
  expect(interrupted.collectedFragmentIds).toHaveLength(1);
  await resume(page, 'Archive dome, central floor.');
  await expect(page.getByRole('tab', { name: /^Library 1\// })).toBeVisible();
  expect(await saved(page)).toEqual(interrupted);
  await expect(page.locator('#deck-panel').getByRole('button')).toHaveCount(0);

  await chooseTheme(page, await openMissionPicker(page), 'library');
  await page.waitForFunction(() => window.__STARSHIP_E2E__?.inputReady);
  await page.locator('#game-controls').focus();
  const transporter = await interact(page);
  await transporter.getByRole('button', { name: /Leave anyway|Yes/ }).press('Enter');
  await expect(page.locator('#deck-panel').getByRole('button', { name: /Transporter/ })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Deck' })).toHaveAccessibleDescription(/marks her place.*saucer/);
  await resume(page, 'Transporter');
  await expect(page.locator('#deck-panel').getByRole('button', { name: /Transporter/ })).toBeVisible();
});

test('a complete v7 save keeps its shelf order, discoveries, settings and ending', async ({ page }) => {
  const shelf = DEFAULT_FRAGMENT_CATALOG.map(({ id }) => id).reverse();
  const state = {
    collectedFragmentIds: shelf,
    hasSeenHowToPlay: true,
    player: { id: 'archivist-1', name: 'Reader' },
    previousThemeId: 'library',
    exploration: {
      visitedMaps: ['first-earth-trip'], discoveredNPCs: ['martha'],
      collectedArtifacts: ['seed-vault'], readJournals: ['journal-garden-log'],
    },
    settings: { narrationEnabled: false, intercomEnabled: false, masterVolume: 0.25 },
  };
  await page.addInitScript(({ name, state }) => {
    if (!localStorage.getItem(name)) {
      localStorage.setItem(name, JSON.stringify({ version: 7, state: { ...state, schemaVersion: 7 } }));
    }
  }, { name: key, state });
  await launchToShip(page, { returning: true });
  expect(await saved(page)).toMatchObject({ ...state, lastShipStop: null });
  await page.keyboard.press('k');
  await expect(page.getByRole('dialog')).toContainText('Kit Finch');
  await resume(page, 'Kit’s bench');
  expect(await saved(page)).toMatchObject({ ...state, lastShipStop: 'kit' });
  await page.getByRole('button', { name: /Epilogue/ }).press('Enter');
  await expect(page.getByRole('dialog')).toContainText('The final fragment is aboard');
});

test('a walk in a second tab cannot overwrite the first tab’s newer stop', async ({ page, context }) => {
  await launchToShip(page);
  const other = await context.newPage();
  await launchToShip(other, { returning: true });
  await page.bringToFront();
  await page.keyboard.press('k');
  await expect(page.getByRole('dialog')).toContainText('Kit Finch');
  const newest = await saved(page);
  expect(newest.lastShipStop).toBe('kit');

  await other.bringToFront();
  await other.keyboard.press('m');
  await other.getByRole('button', { name: 'Walk to Transporter' }).press('Enter');
  await expect(other.getByRole('alert').filter({ hasText: 'Your last save is unchanged' })).toBeVisible();
  expect(await saved(other)).toEqual(newest);
  await resume(other, 'Kit’s bench');
});
