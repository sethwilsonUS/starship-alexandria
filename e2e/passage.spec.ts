import type { Page } from '@playwright/test';
import { expect, navigationTest as test } from './fixtures';
import { expectAxeClean, launchToShip } from './support/game';

const station = (page: Page, name: string) => page.locator('#deck-panel').getByRole('button', { name: new RegExp(name) });
const area = (page: Page) => page.getByRole('banner', { name: 'Game status' });
const directory = (page: Page) => page.getByRole('dialog', { name: 'Ship directory' });

async function walkTo(page: Page, name: string) {
  await page.keyboard.press('m');
  await directory(page).getByRole('button', { name: 'Walk to ' + name }).press('Enter');
  await expect(station(page, name)).toBeVisible();
  await expect(page.locator('#game-controls')).toBeFocused();
}

test('the passage is open before Earth, preserves the crew visit and offers the view from either end', async ({ page }) => {
  await launchToShip(page);
  const dialogue = page.getByRole('dialog', { name: 'Dialogue' });
  await page.keyboard.press('f');
  await expect(dialogue).toContainText('shipboard we');
  await page.keyboard.press('Escape');
  await walkTo(page, 'Glass passage door');
  await expect(area(page)).toContainText('Archive dome');
  await station(page, 'Glass passage door').press('Enter');
  await expect(area(page)).toContainText('Glass passage');
  await expect(station(page, 'Archive dome door')).toBeVisible();
  await expect(page.locator('#game-controls')).toBeFocused();
  await page.keyboard.press('m');
  await expect(directory(page)).toContainText('window frame creaks');
  await expect(directory(page).getByRole('button', { name: /Walk to/ })).toHaveCount(3);
  await expect(directory(page)).not.toContainText('Kit’s bench');
  await expectAxeClean(page, 'Glass passage directions');
  await page.keyboard.press('Escape');

  const lookOutside = async () => {
    await walkTo(page, 'Passage window');
    await page.keyboard.press('e');
    await page.getByRole('button', { name: 'Watch the ships', exact: true }).press('Enter');
    await expect(dialogue).toContainText('A little tug slips past the parcel boat');
    await page.keyboard.press('Escape');
    await expect(page.locator('#game-controls')).toBeFocused();
  };
  await lookOutside();
  await page.keyboard.press('l');
  await expect(page.getByRole('dialog', { name: 'The Alexandria Archives' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(station(page, 'Passage window')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Choose the next recovery site' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(station(page, 'Passage window')).toBeVisible();
  await walkTo(page, 'Lending dome door');
  await page.keyboard.press('e');
  await expect(station(page, 'Passage entrance')).toBeVisible();
  await page.keyboard.press('e');
  await expect(station(page, 'Lending dome door')).toBeVisible();
  await lookOutside();

  await walkTo(page, 'Archive dome door');
  await page.keyboard.down('d');
  await page.keyboard.press('e');
  await expect(area(page)).toContainText('Archive dome');
  await page.keyboard.down('d'); // native auto-repeat from the previous room
  await page.keyboard.press('m');
  await page.keyboard.up('d');
  await expect(directory(page).getByRole('button', { name: 'Walk to Glass passage door' }))
    .toHaveAccessibleDescription('Within reach Enter glass passage');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('tab', { name: 'Deck' })).toHaveAccessibleDescription(/cup waits.*radio earpiece/);
  await page.keyboard.press('f');
  await expect(dialogue).toContainText('Best job on the ship');
  await page.keyboard.press('Escape');
  await walkTo(page, 'Glass passage door');
  await page.keyboard.press('e');
  await expect(area(page)).toContainText('Glass passage');
  await page.keyboard.press('f');
  await expect(dialogue).toContainText('spring from my alarm clock');
  await page.keyboard.press('Escape');
  await expect(area(page)).toContainText('Archive dome');
  await expect(station(page, 'Felix’s desk')).toBeVisible();
  expect(await page.evaluate(() => {
    const { state } = JSON.parse(localStorage.getItem('starship-alexandria-save')!);
    return [state.exploration.visitedMaps, state.hasSeenSurfaceHints, state.collectedFragmentIds];
  })).toEqual([[], false, []]);
});

test('an undecodable passage still accepts window and doorway clicks and rapid crew visits', async ({ page }) => {
  await page.route('**/lamplight/passage/*.webp', (route) => route.fulfill({ contentType: 'image/webp', body: 'truncated' }));
  await page.setViewportSize({ width: 1536, height: 864 });
  await launchToShip(page);
  const canvas = page.locator('#game-container canvas');
  await canvas.click({ position: { x: 48 + 140, y: 650 } });
  await expect(station(page, 'Archive dome door')).toBeVisible();
  await canvas.click({ position: { x: 48 + 720, y: 245 } });
  await page.getByRole('button', { name: 'Watch the ships', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('You wave back');
  await page.keyboard.press('Escape');
  await canvas.click({ position: { x: 48 + 1310, y: 441 } });
  await expect(station(page, 'Glass passage door')).toBeVisible();
  for (let n = 0; n < 2; n++) {
    await page.keyboard.press('e');
    await expect(station(page, 'Archive dome door')).toBeVisible();
    await page.keyboard.press('e');
    await expect(station(page, 'Glass passage door')).toBeVisible();
  }
  await page.keyboard.press('e');
  await page.keyboard.press('k');
  await expect(page.getByRole('dialog')).toContainText('Kit Finch');
  await page.keyboard.press('Escape');
  await expect(station(page, 'Kit’s bench')).toBeVisible();
});
