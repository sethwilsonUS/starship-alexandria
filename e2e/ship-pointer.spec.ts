import { expect, navigationTest as test } from './fixtures';
import { launchToShip } from './support/game';

test('the painted doors, workstations, lift and fleet window accept a mouse-only tour', async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 864 });
  await launchToShip(page);
  const canvas = page.locator('#game-container canvas');
  const dialog = page.getByRole('dialog');
  // Fixed points in the desktop view keep this independent of the hit areas.
  async function door(x: number, y: number, arrival: string) {
    await canvas.click({ position: { x, y } });
    await expect(page.locator('#deck-panel').getByRole('button', { name: new RegExp('^' + arrival) })).toBeVisible();
  }
  async function look(x: number, y: number, text: string) {
    await canvas.click({ position: { x, y } });
    await expect(dialog).toContainText(text);
    await dialog.getByRole('button', { name: /^(Cancel station action|Close dialogue)$/ }).click();
    await expect(dialog).toHaveCount(0);
  }
  await door(208, 648, 'Archive dome door');
  await door(230, 438, 'Passage entrance');
  await look(768, 550, 'Preview the request board');
  await door(274, 340, 'Pantry exit');
  await look(570, 420, 'Pack a meal');
  await door(1110, 480, 'Pantry door');
  await door(475, 340, 'Armory exit');
  await look(948, 420, 'Choose a charm');
  await door(425, 480, 'Armory door');
  await door(1060, 340, 'Workshop exit');
  await look(516, 420, 'metallic tick');
  await look(975, 500, 'paw');
  await door(1120, 640, 'Workshop door');
  await door(1263, 340, 'Lift to the lending dome');
  await look(516, 420, 'Talk to Captain Venn');
  await look(912, 270, 'The colony fleet');
  await door(417, 635, 'Lift to the Bridge');
  await door(1247, 644, 'Lending dome door');
  await door(1300, 443, 'Glass passage door');
});
