import { test, expect } from './fixtures';
import {
  chooseTheme,
  expectAxeClean,
  interact,
  launchToShip,
  moveToEntity,
  openMissionPicker,
} from './support/game';

test('a survivor’s first greeting and return visit keep the same portrait', async ({ page }) => {
  await launchToShip(page, { seed: 'lamplight-46' });
  await chooseTheme(page, await openMissionPicker(page), 'scriptorium');
  await moveToEntity(page, 'npc', 'adjacent');
  const greeting = await interact(page);
  const portrait = greeting.locator('.speaker img');
  await expect(portrait).toBeVisible();
  const source = await portrait.getAttribute('src');
  expect(source).toMatch(/\/(eli|martha)\.png$/);
  await expect
    .poll(() => portrait.evaluate((el) => el instanceof HTMLImageElement && el.naturalWidth))
    .toBe(480);
  await expectAxeClean(page, 'portrait and narrated greeting');
  await greeting.getByRole('button', { name: 'Close dialogue' }).click();
  await page.locator('#game-controls').focus();
  await interact(page);
  await expect(portrait).toHaveAttribute('src', source!);
});
