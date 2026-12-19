import type { Page } from '@playwright/test';
import { expect, navigationTest as test } from './fixtures';
import { expectAxeClean, launchToShip } from './support/game';

async function openWholeShip(page: Page) {
  await page.keyboard.press('m');
  const directory = page.getByRole('dialog', { name: 'Ship directory' });
  const here = directory.getByRole('tab', { name: 'Here', selected: true });
  const whole = directory.getByRole('tab', { name: 'Whole ship' });
  await expect(here).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(whole).toBeFocused();
  await expect(whole).toHaveAttribute('aria-selected', 'true');
  return directory;
}

async function visit(page: Page, name: string) {
  const directory = await openWholeShip(page);
  await directory.getByRole('button', { name: 'Go to ' + name, exact: true }).press('Enter');
  await expect(page.locator('#game-controls')).toBeFocused();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}

test('Whole ship visits a room entrance or a station and waits for input @cross-browser', async ({ page, browserName }) => {
  await launchToShip(page);
  await page.setViewportSize({ width: 512, height: 384 });
  const controls = page.locator('#game-controls');
  const deck = page.locator('#deck-panel');
  const log = page.getByRole('log');
  await page.keyboard.press('m');
  const directory = page.getByRole('dialog', { name: 'Ship directory' });
  await expect(directory.getByRole('tab', { name: 'Here' })).toBeFocused();
  await page.keyboard.press(browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab');
  const whole = directory.getByRole('tab', { name: 'Whole ship' });
  await expect(whole).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(directory.getByRole('tabpanel', { name: 'Whole ship' })).toBeVisible();
  await expectAxeClean(page, 'Whole ship');
  await directory.getByRole('button', { name: 'Go to Passage window', exact: true }).click();
  await expect(controls).toBeFocused();
  await expect(deck).toContainText('Passage window');
  await expect(log).toContainText('lending dome on the left');
  await page.keyboard.press('m');
  await expect(directory.getByRole('tab', { name: 'Here', selected: true })).toBeFocused();
  await expect(directory.getByRole('button', { name: 'Walk to Passage window' })).toHaveAccessibleDescription(/Within reach/);
  await page.keyboard.press('End');
  await expect(whole).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(deck).toContainText('Passage window');
  await expect(controls).toBeFocused();
  await visit(page, 'Kit’s bench');
  await expect(deck.getByRole('button', { name: /Talk to Kit/ })).toBeVisible();
  await page.keyboard.press('e');
  await expect(page.getByRole('dialog')).toContainText('Kit Finch');
  await page.keyboard.press('Escape');
  await visit(page, 'Glass passage');
  await expect(deck).toContainText('Archive dome door');
  await visit(page, 'Archive dome');
  await expect(deck).toContainText('Glass passage door');
  await visit(page, 'Transporter');
  await expect(deck).toContainText('Transporter');
  await page.keyboard.press('e');
  await expect(page.getByRole('dialog', { name: 'Choose the next recovery site' })).toBeVisible();
});

test('a fresh launch returns to the passage window with the view closed', async ({ page }) => {
  await launchToShip(page);
  await visit(page, 'Passage window');
  await page.reload();
  const resume = page.getByRole('button', { name: /Resume aboard Alexandria/ });
  await expect(resume).toHaveAccessibleDescription(/Passage window/);
  await resume.press('Enter');
  await expect(page.locator('#deck-panel')).toContainText('Passage window');
  await expect(page.getByRole('banner')).toContainText('Glass passage');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.locator('#game-controls')).toBeFocused();
  await page.keyboard.press('m');
  await expect(page.getByRole('tabpanel', { name: 'Here' })).toContainText('Glass passage');
});
