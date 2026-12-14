import { expect, navigationTest as test } from './fixtures';
import {
  chooseTheme,
  expectAxeClean,
  expectInteractionPrompt,
  launchToShip,
  moveToEntity,
  openMissionPicker,
  readSnapshot,
} from './support/game';

test('the recovered map guides a real walk, stops on request, and returns to the pad', async ({ page }) => {
  await launchToShip(page, { seed: 'visual-content-overlays' });
  const start = await chooseTheme(page, await openMissionPicker(page), 'scriptorium');
  const controls = page.locator('#game-controls');
  await controls.focus();
  await page.keyboard.press('m');
  await expect(page.getByRole('dialog')).toContainText("haven't found");
  await page.keyboard.press('Escape');
  await moveToEntity(page, 'map');
  await page.keyboard.press('e');
  await page.getByRole('button', { name: 'Close dialogue' }).click();
  const map = page.getByRole('dialog', { name: 'Area Map' });
  const route = async () => {
    await controls.focus();
    await page.keyboard.press('m');
    await expect(map.getByRole('button', { name: 'Close area map' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(map.getByRole('button', { name: /Transporter pad/ })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(map).toBeHidden();
  };
  const original = (await readSnapshot(page)).player;
  await route();
  await expect.poll(async () => (await readSnapshot(page)).player).not.toEqual(original);
  await page.keyboard.press('Escape');
  await expect
    .poll(async () => await page.evaluate(() => window.__STARSHIP_E2E__?.playerMidStep))
    .toBe(false);
  const stopped = (await readSnapshot(page)).player;
  expect(stopped).not.toEqual(start.extraction);
  // No queued steps remain and the current step has finished.
  await expect.poll(() => page.evaluate(() => window.__STARSHIP_E2E__?.guiding)).toBe(false);
  expect((await readSnapshot(page)).player).toEqual(stopped);
  await route();
  await expectInteractionPrompt(page, /Transporter pad/i);
  await expect.poll(async () => (await readSnapshot(page)).player).toEqual(start.extraction);
  await page.keyboard.press('m');
  await expect(map).toBeVisible();
  await expectAxeClean(page, 'walkable area map');
});
