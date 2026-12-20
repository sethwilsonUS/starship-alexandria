import type { Page } from '@playwright/test';
import { castSheet, SURVIVORS } from '../src/game/lamplight/cast';
import { test, expect } from './fixtures';
import {
  chooseTheme,
  findDestinationCard,
  interact,
  launchToShip,
  moveToPoint,
  openMissionPicker,
  readSnapshot,
} from './support/game';

async function visit(page: Page, name: string) {
  await page.keyboard.press('m');
  await page.getByRole('tab', { name: 'Whole ship' }).press('Enter');
  await page.getByRole('button', { name: 'Go to ' + name, exact: true }).press('Enter');
  await expect(page.locator('#deck-panel')).toContainText(name);
}

const save = () => window.localStorage.getItem('starship-alexandria-save');

test('@cross-browser ship tours leave surface artwork untouched until departure', async ({ page }) => {
  const surface: string[] = [];
  const sheets = new Set(['archivist', ...SURVIVORS].map((id) => castSheet(id).url));
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (sheets.has(path) || path.startsWith('/lamplight/ruins/') || /^\/lamplight\/objects\/(?!site-)/.test(path)) {
      surface.push(path);
    }
  });
  await launchToShip(page);
  for (const name of ['Passage window', 'Folding table', 'Pantry counter', 'Fitting bench', 'Red’s workbench', 'Captain’s station']) {
    await visit(page, name);
  }
  const picker = await openMissionPicker(page);
  expect(surface).toEqual([]);
  await chooseTheme(page, picker, 'library');
  expect(surface).toEqual(expect.arrayContaining([
    '/lamplight/cast/archivist-sheet.webp', '/lamplight/cast/june-sheet.webp', '/lamplight/cast/walter-sheet.webp',
    '/lamplight/ruins/archive.webp', '/lamplight/ruins/archive-normal.webp',
    '/lamplight/ruins/neighborhoods.webp', '/lamplight/ruins/neighborhoods-normal.webp',
    '/lamplight/objects/book.png',
  ]));
  expect(surface.some((path) => path.includes('vault-') || path.includes('journeys'))).toBe(false);
});

test('@cross-browser a damaged normal map offers a keyboard retry for the same school trip', async ({ page }) => {
  let attempts = 0;
  let atlas = 0;
  let release!: () => void;
  const retry = new Promise<void>((resolve) => { release = resolve; });
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === '/lamplight/ruins/neighborhoods.webp') atlas++;
  });
  await page.route((url) => url.pathname === '/lamplight/ruins/neighborhoods-normal.webp', async (route) => {
    if (++attempts === 1) {
      await route.fulfill({ status: 200, contentType: 'image/webp', body: 'invalid image' });
    } else {
      await retry;
      await route.continue();
    }
  });
  await launchToShip(page, { seed: 'theme-school' });
  await visit(page, 'Captain’s station');
  const picker = await openMissionPicker(page);
  const school = await findDestinationCard(picker, 'school');
  const count = await school.getByText(/^\d+ fragments?$/).innerText();
  expect(attempts).toBe(0);
  expect(atlas).toBe(0);
  const before = await page.evaluate(save);
  await school.getByRole('button', { name: /Beam down$/ }).click();

  const failed = page.getByRole('dialog', { name: 'Maple Street Middle School' });
  await expect(failed.getByRole('alert')).toContainText('still aboard');
  await expect(failed).toContainText(count);
  await expect(failed.getByRole('button', { name: 'Retry' })).toBeFocused();
  await expect(failed.getByRole('button', { name: 'Back to deck' })).toBeVisible();
  expect(await page.evaluate(save)).toBe(before);
  expect(await page.evaluate(() => Boolean(window.__STARSHIP_E2E__))).toBe(false);
  try {
    await page.keyboard.press('Enter');
    await expect(failed.getByRole('status')).toContainText('Loading scenery');
    await page.keyboard.press('Tab');
    const back = failed.getByRole('button', { name: 'Back to deck' });
    await expect(back).toBeFocused();
    await page.waitForTimeout(220); // The 150 ms first-departure delay must not steal focus on Retry.
    await expect(back).toBeFocused();
  } finally {
    release();
  }
  await page.waitForFunction(() => window.__STARSHIP_E2E__?.inputReady);
  const world = await readSnapshot(page);
  expect(world.themeId).toBe('school');
  expect(world.entities.filter(({ kind }) => kind === 'fragment')).toHaveLength(parseInt(count, 10));
  expect(attempts).toBe(2);
  expect(atlas).toBe(1);
  await expect(page.locator('#game-controls')).toBeFocused();

  await moveToPoint(page, world.extraction);
  const pad = await interact(page);
  await pad.getByRole('button', { name: /Leave anyway|Yes/ }).click();
  await expect(page.locator('#deck-panel')).toContainText('Transporter');
  await expect(page.getByRole('banner')).toContainText('Archive dome');
  await chooseTheme(page, await openMissionPicker(page), 'library');
  expect(attempts).toBe(2);
  expect(atlas).toBe(1);
});

test('Escape cancels a waiting departure and leaves East Branch available', async ({ page }) => {
  let release!: () => void;
  const blocked = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/ruins/orangery.webp', async (route) => {
    await blocked;
    await route.continue();
  });
  await launchToShip(page, { seed: 'theme-library' });
  await visit(page, 'Captain’s station');
  const card = await findDestinationCard(await openMissionPicker(page), 'gardens');
  const before = await page.evaluate(save);
  try {
    await card.getByRole('button', { name: /Beam down$/ }).press('Enter');
    const waiting = page.getByRole('dialog', { name: 'The Overgrown Athenaeum' });
    await expect(waiting.getByRole('status')).toContainText('Loading scenery');
    await expect(waiting).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(waiting.getByRole('button', { name: 'Back to deck' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('#game-controls')).toBeFocused();
    expect(await page.evaluate(save)).toBe(before);
    await expect(page.locator('#deck-panel')).toContainText('Captain’s station');
    const world = await chooseTheme(page, await openMissionPicker(page), 'library');
    expect(world.themeId).toBe('library');
  } finally {
    release();
  }
});

test('a stalled destination soundscape cannot hold up the deck or prevent landing', async ({ page }) => {
  let attempts = 0;
  await page.route('**/lamplight/ambience/theatre.{ogg,mp3}', () => { attempts++; });
  await launchToShip(page);
  expect(attempts).toBe(0);
  const site = await chooseTheme(page, await openMissionPicker(page), 'theatre');
  expect(attempts).toBe(1);
  expect(site.themeId).toBe('theatre');
  await expect(page.locator('#game-controls')).toBeFocused();
});
