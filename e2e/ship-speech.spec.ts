import { observeVoices, type VoiceWindow } from './support/voices';
import type { Page } from '@playwright/test';
import { expect, navigationTest as test } from './fixtures';
import phase1B from './fixtures/phase-1b.json';
import { launchToShip } from './support/game';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(observeVoices);
});

test.afterEach(async ({ page }) => {
  expect(await page.evaluate(() => (window as VoiceWindow).systemSpeech)).toEqual([]);
});

const button = (page: Page, name: string) => page.getByRole('dialog').getByRole('button', { name, exact: true });
const select = (page: Page, name: string) => button(page, name).press('Enter', { timeout: 15_000 });
const played = (page: Page) => page.evaluate(() => (window as VoiceWindow).playedVoices.map(({ id }) => id));

async function expectLast(page: Page, ...ids: string[]) {
  await expect.poll(async () => (await played(page)).slice(-ids.length), { timeout: 40_000 }).toEqual(ids);
}

async function go(page: Page, stop: string) {
  await page.keyboard.press('m');
  await expect(page.getByRole('tab', { name: 'Here' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await select(page, 'Go to ' + stop);
  await expect(page.locator('#deck-panel').getByRole('button', { name: new RegExp('^' + stop) })).toBeVisible();
  await expect(page.locator('#game-controls')).toBeFocused();
}

async function choose(page: Page, action: string) {
  await page.keyboard.press('e');
  await select(page, action);
}

async function close(page: Page) {
  await page.keyboard.press('Escape');
  await expect(page.locator('#game-controls')).toBeFocused();
  await expect.poll(() => page.evaluate(() => (window as VoiceWindow).playedVoices
    .filter(({ stopped }) => !stopped).map(({ id }) => id))).toEqual([]);
}

async function resume(page: Page, narrationEnabled: boolean, masterVolume = 0.55) {
  await page.addInitScript(({ save, narrationEnabled, masterVolume }) => {
    Object.assign(save.state.settings, { narrationEnabled, masterVolume });
    localStorage.setItem('starship-alexandria-save', JSON.stringify(save));
  }, { save: phase1B, narrationEnabled, masterVolume });
  await launchToShip(page, { returning: true });
}

test('crew dialogue can replay and selecting a meal replaces the introduction with the choice and confirmation', async ({ page }) => {
  await launchToShip(page);
  await go(page, 'Pantry counter');
  await choose(page, 'Talk to Nessa Pike');
  await expectLast(page, 'npc.nessa.clock');
  await select(page, 'Stop narration');
  await select(page, 'Play narration');
  await expectLast(page, 'npc.nessa.clock', 'npc.nessa.clock');
  await close(page);

  await choose(page, 'Pack a meal');
  await expect(page.locator('#station-selection')).toHaveAttribute('aria-live', 'off');
  await expectLast(page, 'nav.ship.guide.meal');
  await select(page, 'Night-shift pancake');
  await expectLast(page, 'nav.ship.controls.selected', 'nav.ship.inventory.pancake', 'nav.ship.controls.pack');
  await select(page, 'Pack this meal');
  await expect(page.getByRole('dialog')).toContainText('Night-shift pancake packed');
  await expectLast(page, 'nav.ship.guide.pancake', 'story.controls.close');
  await close(page);

  await go(page, 'Fitting bench');
  await choose(page, 'Talk to Otis Hale');
  await expectLast(page, 'npc.otis.gauntlets');
  await close(page);
});

test('Venn identifies the current briefing and a change of entry cancels it before reading the earlier title', async ({ page }) => {
  await resume(page, true);
  await choose(page, 'Hear the briefing and browse the log');
  await expectLast(page, 'nav.ship.controls.latest', 'nav.ship.names.log-first', 'npc.venn.log-first');
  const current = await page.evaluateHandle(() => (window as VoiceWindow).playedVoices.at(-1)!);
  await select(page, 'The cargo register');
  await expect.poll(() => current.evaluate(clip => clip.stopped)).toBe(true);
  await expectLast(page, 'nav.ship.controls.earlier', 'nav.ship.names.log-empty', 'npc.venn.log-empty');
  await close(page);
});

test('with narration off, the board reads the saved finish separately from the preview only on request', async ({ page }) => {
  await resume(page, false);
  await go(page, 'Folding table');
  await choose(page, 'Preview the request board');
  await select(page, 'Carved oak');
  await expect(page.getByRole('dialog')).toContainText('Saved finish · Brass orbits');
  await expect(button(page, 'Play narration')).toBeVisible();
  expect(await played(page)).toEqual([]);
  await select(page, 'Play narration');
  // Wait for the final prompt. The preview itself is followed by two clips.
  await expect.poll(() => played(page), { timeout: 60_000 }).toEqual([
    'nav.ship.guide.board', 'nav.ship.guide.part', 'nav.ship.controls.favorite',
    'nav.ship.names.orbits', 'nav.ship.guide.oak', 'nav.ship.guide.sample', 'nav.ship.controls.finish',
  ]);
  await close(page);
});

test('a muted player can read Red’s report after the handoff and manual replay respects zero volume', async ({ page }) => {
  await resume(page, false, 0);
  await go(page, 'Red’s workbench');
  await choose(page, 'Hear Red’s report again');
  await expect(page.getByRole('dialog')).toContainText('Inside the rim');
  await expect(button(page, 'Play narration')).toBeVisible();
  expect(await played(page)).toEqual([]);
  await select(page, 'Play narration');
  await expect.poll(() => played(page)).toEqual(['npc.red.report']);
  expect(await page.evaluate(() => (window as VoiceWindow).playedVoices[0].audio.volume)).toBe(0);
  await close(page);
});

test('rapid directory and inventory changes reuse players and leave only the final line @cross-browser', async ({ page }) => {
  await launchToShip(page);
  for (let i = 0; i < 3; i++) {
    for (const [key, cue] of [['m', 'nav.ship.descriptions.archive'], ['i', 'nav.ship.inventory.intro']]) {
      const previous = (await played(page)).length;
      await page.keyboard.press(key);
      await expect.poll(async () => (await played(page)).slice(previous)).toContain(cue);
      await close(page);
    }
  }
  await page.keyboard.press('k');
  await expect(page.getByRole('dialog')).toContainText('Kit Finch');
  await expect.poll(async () => (await played(page)).at(-1)).toMatch(/^npc\.kit\./);
  const count = await page.evaluate(() => new Set((window as VoiceWindow).playedVoices.map(({ audio }) => audio)).size);
  expect(count).toBeLessThanOrEqual(2);
  await close(page);
});
