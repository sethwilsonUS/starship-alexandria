import { expect, test } from './fixtures';
import { launchToShip, expectAxeClean, chooseTheme, openMissionPicker } from './support/game';

test('walk to the desk, browse the archive and walk to the transporter', async ({ page }) => {
  await launchToShip(page);
  const deck = page.getByRole('region', { name: 'Library Collection' });
  await page.keyboard.down('a');
  await expect(deck).toContainText('Reading desk');
  await page.keyboard.up('a');
  await page.keyboard.press('e');
  const library = page.getByRole('dialog');
  await expect(library.getByRole('tab', { name: /Curiosities/ })).toBeVisible();
  await expectAxeClean(page, 'library catalog');
  const filter = library.locator('input[type="search"]');
  await filter.fill('Chaucer');
  await expect(library.getByText('The Canterbury Tales').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(library).toBeHidden();
  await expect(page.locator('#game-controls')).toBeFocused();
  await page.keyboard.down('d');
  await expect(deck).toContainText('Transporter');
  await page.keyboard.up('d');
  await page.keyboard.press('e');
  const picker = page.getByRole('dialog', { name: 'Choose the next recovery site' });
  await expect(picker).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(picker).toBeHidden();
});

test('after an attempted map lookup the keyboard works and the transporter choices take letter keys', async ({
  page,
}) => {
  await launchToShip(page);
  await chooseTheme(page, await openMissionPicker(page), 'scriptorium');
  await page.getByRole('button', { name: 'Find map' }).click();
  await expect(page.getByRole('dialog')).toContainText("haven't found");
  await page.keyboard.press('Escape');
  await expect(page.locator('#game-controls')).toBeFocused();
  await page.keyboard.press('e');
  const leave = page.getByRole('button', { name: /Leave anyway|Yes/ });
  await expect(leave).toBeVisible();
  await leave.focus();
  await page.keyboard.press('n');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('status', { name: /Transporter pad/i })).toBeVisible();
});
