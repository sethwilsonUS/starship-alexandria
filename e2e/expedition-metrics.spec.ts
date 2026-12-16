import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import {
  chooseTheme, expectInteractionPrompt, interact, launchToShip, moveToEntity, moveToPoint, openMissionPicker,
  readSnapshot,
} from './support/game';

test.use({ launchOptions: { args: ['--disable-webgl'] } });

// Compare complete recorded payloads, including the absence of any extra fields.
const milestones = (page: Page) => page.evaluate(() => window.__launchEvents!.filter(({ name }) =>
  ['game_started', 'first_landing', 'first_recovery', 'productive_return', 'haven_petted'].includes(name),
));

async function beamUp(page: Page) {
  const { extraction } = await readSnapshot(page);
  await moveToPoint(page, extraction);
  await expectInteractionPrompt(page, /Transporter pad/i);
  const pad = await interact(page);
  await pad.getByRole('button', { name: /Leave anyway|Yes/ }).press('Enter');
  // The dock can already be visible while the ship is still loading.
  const deck = page.getByRole('region', { name: 'Library Collection' });
  await expect(deck.getByRole('status')).toContainText('Transporter');
}

test('the first landing and first recovery can be different places on one Begin visit', async ({ page }) => {
  await launchToShip(page, { seed: 'archive-17' });
  const start = { name: 'game_started', properties: { entry: 'begin' } };
  const picker = await openMissionPicker(page);
  await picker.getByRole('button', { name: 'Next page' }).click();
  await page.keyboard.press('Escape');
  await expect(picker).toBeHidden();
  expect(await milestones(page)).toEqual([start]);

  await openMissionPicker(page);
  await picker.getByRole('button', { name: 'Surprise me' }).press('Enter');
  await page.waitForFunction(() => window.__STARSHIP_E2E__?.inputReady);
  const first = (await readSnapshot(page)).themeId;
  const landing = { name: 'first_landing', properties: { entry: 'begin', site: first } };
  expect(await milestones(page)).toEqual([start, landing]);
  await beamUp(page);
  expect(await milestones(page)).toEqual([start, landing]);

  // Whichever surprise the picker drew, deliberately collect elsewhere.
  const site = first === 'scriptorium' ? 'library' : 'scriptorium';
  const recovery = { name: 'first_recovery', properties: { entry: 'begin', site } };
  const home = { name: 'productive_return', properties: { entry: 'begin' } };
  for (let trip = 1; trip <= 2; trip++) {
    await chooseTheme(page, await openMissionPicker(page), trip === 1 ? site : 'scriptorium');
    await moveToEntity(page, 'fragment');
    const reader = await interact(page);
    await reader.getByRole('button', { name: 'Close reading view' }).press('Enter');
    await expect(reader).toBeHidden();
    if (trip === 1) expect(await milestones(page)).toEqual([start, landing, recovery]);
    await beamUp(page);
    expect(await milestones(page)).toEqual([start, landing, recovery, home]);
  }
  await expect(page.getByRole('tab', { name: /^Library 2\// })).toBeVisible();

  page.once('dialog', (confirmation) => confirmation.accept());
  await page.getByRole('button', { name: 'Start a new game from the beginning' }).click();
  await page.getByRole('button', { name: 'Begin recovery mission' }).click();
  await expect(page.getByRole('tab', { name: /^Library 0\// })).toBeVisible();
  expect(await milestones(page)).toEqual([start]);
});

test('a zero-page Resume earns its first page by claiming a vault excerpt, even if reloaded on Earth', async ({ page }) => {
  const seed = 'lamplight-823';
  await launchToShip(page, { seed });
  expect(await milestones(page)).toEqual([{ name: 'game_started', properties: { entry: 'begin' } }]);
  await launchToShip(page, { seed, returning: true });
  const start = { name: 'game_started', properties: { entry: 'resume' } };
  const landing = { name: 'first_landing', properties: { entry: 'resume', site: 'scriptorium' } };
  const recovery = { name: 'first_recovery', properties: { entry: 'resume', site: 'scriptorium' } };

  const world = await chooseTheme(page, await openMissionPicker(page), 'scriptorium');
  await moveToEntity(page, 'clue');
  await interact(page);
  await page.keyboard.press('Escape');
  await moveToPoint(page, world.vault!.position, 'adjacent');
  await expectInteractionPrompt(page, /locked archive safe/i);
  const safe = await interact(page);
  await safe.getByRole('button', { name: 'Close dialogue' }).click();
  await expectInteractionPrompt(page, /open archive safe/i);
  const pending = await interact(page);
  const claim = pending.getByRole('button', { name: 'Read recovered excerpt' });
  await expect(claim).toBeVisible();
  expect(await milestones(page)).toEqual([start, landing]);
  await claim.press('Enter');
  await expect(page.getByRole('button', { name: 'Close reading view' })).toBeFocused();
  expect(await milestones(page)).toEqual([start, landing, recovery]);

  await launchToShip(page, { seed, returning: true });
  await expect(page.getByRole('tab', { name: /^Library 1\// })).toBeVisible();
  await page.keyboard.press('l');
  const search = page.getByRole('searchbox');
  await search.fill('private-search-phrase');
  await search.clear();
  await page.getByRole('combobox', { name: 'Filter books' }).selectOption('recovered');
  await page.getByRole('button', { name: /^Read / }).press('Enter');
  await expect(page.getByRole('button', { name: 'Close reading view' })).toBeFocused();
  expect(await milestones(page)).toEqual([start]);
  const sent = await page.evaluate(() => JSON.stringify(window.__launchEvents));
  expect(sent).not.toContain(seed);
  expect(sent).not.toContain('private-search-phrase');
});
