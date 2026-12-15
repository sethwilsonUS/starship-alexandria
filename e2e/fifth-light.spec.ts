import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import YAML from 'yaml';
import { test, expect } from './fixtures';
import {
  launchToShip, openMissionPicker, chooseTheme, expectAxeClean, interact, moveToEntity, moveToPoint,
} from './support/game';

test.use({ launchOptions: { args: ['--disable-webgl'] } });

async function completeSave(page: Page) {
  const { books } = YAML.parse(readFileSync('public/content/books.yaml', 'utf8')) as {
    books: { fragments: { id: string }[] }[];
  };
  await page.addInitScript((collectedFragmentIds) => {
    localStorage.setItem('starship-alexandria-save', JSON.stringify({
      version: 6,
      state: {
        schemaVersion: 6, collectedFragmentIds, hasSeenWelcome: true,
        settings: { narrationEnabled: false, musicEnabled: false },
      },
    }));
  }, books.flatMap(book => book.fragments.map(fragment => fragment.id)));
  await launchToShip(page, { returning: true });
  await page.getByRole('button', { name: /Epilogue/ }).click();
  await page.waitForTimeout(350); // dialogue opening guard
  for (let i = 0; i < 4; i++) {
    const next = page.getByRole('button', { name: 'Continue', exact: true });
    await expect(next).toBeFocused();
    await page.keyboard.press('Enter');
    if (i < 3) await expect(page.locator('#dialogue-text')).not.toBeEmpty();
  }
}

test('the old complete save offers described stills and returns to the Dickinson choice', async ({ page }) => {
  const films: string[] = [];
  page.on('request', req => { if (/red-silk\.(mp4|webm)/.test(req.url())) films.push(req.url()); });
  await completeSave(page);
  const read = page.getByRole('button', { name: 'Open the first page' });
  await expect(read).toBeFocused();
  await page.getByRole('button', { name: 'Described stills' }).click();
  for (const phrase of ['silk through', 'ferry reading room', 'dips once', 'turns a page']) {
    await expect(page.getByRole('dialog')).toContainText(phrase);
    await page.getByRole('button', { name: 'Next still' }).click();
  }
  await page.keyboard.press('Escape');
  await expect(read).toBeFocused();
  expect(films).toHaveLength(0);
  await page.keyboard.press('y');
  await expect(page.getByRole('dialog')).toContainText(/Hope/);
});

test('Red silk skips with Escape, replays and falls back when both formats fail', async ({ page }) => {
  await completeSave(page);
  const play = page.getByRole('button', { name: /Play Red silk/ });
  const read = page.getByRole('button', { name: 'Open the first page' });
  await play.click();
  const player = page.getByLabel('Red silk, a fifteen-second film');
  await expect.poll(() => player.evaluate((el: HTMLVideoElement) => el.currentTime)).toBeGreaterThan(0);
  await expect(page.getByRole('button', { name: /Skip film/ })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(read).toBeFocused();
  await page.route(/red-silk\.(mp4|webm)$/, r => r.fulfill({ status: 200, body: 'unplayable' }));
  await play.click();
  await expect(read).toBeFocused();
  await page.keyboard.press('n');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('#game-controls')).toBeFocused();
});

test('Nell counts five steady lights before the lamp moves', async ({ page }) => {
  await launchToShip(page, { seed: 'silk-3' });
  await chooseTheme(page, await openMissionPicker(page), 'harbor');
  await moveToEntity(page, 'npc', 'adjacent');
  const dialog = await interact(page);
  await expect(dialog).toContainText('Nell Byrne');
  const image = dialog.getByRole('img', { name: /five windows/ });
  const pixels = () => image.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  const before = await pixels();
  await page.waitForTimeout(350);
  await page.keyboard.press('Enter');
  await expect(dialog).toContainText('counting');
  await page.keyboard.press('Enter');
  await expect(dialog).toContainText('Five.');
  expect(await pixels()).toEqual(before);
  await page.keyboard.press('Enter');
  await expect(dialog).toContainText('Both come back');
});

for (const theme of ['observatory', 'theatre'] as const) {
  test(theme + ' reveals the new view only at the scripted moment', async ({ page }) => {
    await launchToShip(page, { seed: 'silk-2' });
    const snapshot = await chooseTheme(page, await openMissionPicker(page), theme);
    const print = page.getByRole('button', { name: /Look at the lunar print/ });
    const supper = page.getByText(/A work light comes on/);
    await moveToEntity(page, 'clue');
    await interact(page);
    if (theme === 'theatre') await expect(page.getByRole('dialog')).toContainText('embroidered hem');
    await expect(print).toHaveCount(0);
    await expect(supper).toHaveCount(0);
    await page.keyboard.press('Escape');
    await moveToPoint(page, snapshot.vault!.position, 'adjacent');
    await interact(page);
    await expect(supper).toHaveCount(0);
    if (theme === 'observatory') {
      const narration = page.getByRole('button', { name: 'Stop narration' });
      await expect(narration).toBeVisible();
      await page.setViewportSize({ width: 512, height: 384 });
      await print.focus();
      await page.keyboard.press('Enter');
      await expect(page.getByRole('button', { name: 'Whole plate' })).toBeFocused();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await expect(page.getByRole('dialog')).toContainText('field of silver');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await expect(page.getByRole('dialog')).toContainText('sister was aboard');
      await expectAxeClean(page, 'Enlarged lunar print');
      await page.keyboard.press('Escape');
      await expect(print).toBeFocused();
      await page.getByRole('button', { name: 'Play narration' }).press('Enter');
      await expect(narration).toBeVisible();
    } else {
      await page.keyboard.press('Escape');
      await moveToEntity(page, 'npc', 'adjacent');
      const actor = await interact(page);
      await page.waitForTimeout(350);
      await page.keyboard.press('Enter');
      await expect(actor).toContainText('From Bea');
      await expect(supper).toHaveCount(0);
      const litStage = actor.locator('img[src="/fifth/supper.webp"]');
      await expect(litStage).toHaveCount(0);
      await page.keyboard.press('Enter');
      await expect(actor).toContainText('Bring two spoons');
      await expect(supper).toBeVisible();
      // Both exposures cover the same area even while the second is loading.
      const stage = actor.locator('img[src="/fifth/score.webp"]');
      await expect(stage).toBeVisible();
      await expect(litStage).toBeVisible();
      await litStage.evaluate((image: HTMLImageElement) => image.decode());
      expect(await litStage.boundingBox()).toEqual(await stage.boundingBox());
    }
  });
}

test('an explicit pause survives a stalled film load until the player resumes', async ({ page }) => {
  await completeSave(page);
  let release!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  await page.route(/red-silk\.(mp4|webm)$/, async route => {
    await held;
    await route.fulfill({ status: 200, body: 'unplayable' });
  });
  try {
    await page.getByRole('button', { name: /Play Red silk/ }).click();
    await page.getByRole('button', { name: 'Pause film' }).press('Enter');
    const resume = page.getByRole('button', { name: 'Resume film' });
    await expect(resume).toBeFocused();
    await page.waitForTimeout(5300); // cross the stalled-playback deadline while paused
    await expect(resume).toBeFocused();
    await resume.press('Enter');
    await expect(page.getByRole('button', { name: 'Open the first page' })).toBeFocused();
  } finally {
    release();
  }
});
