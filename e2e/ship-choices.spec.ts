import type { Page } from '@playwright/test';
import { DEFAULT_FRAGMENT_CATALOG } from '../src/game/expeditions/contentIndex';
import { emptyInventory } from '../src/game/inventory';
import { expect, navigationTest as test } from './fixtures';
import { expectAxeClean, launchToShip } from './support/game';

test('Kit’s two-action bench waits for a keyboard choice and restores focus on Escape', async ({ page }) => {
  await identified(page);

  // Visiting a crewmate by shortcut still goes straight to conversation.
  await page.keyboard.press('k');
  await expect(page.getByRole('dialog')).toContainText('Kit Finch');
  await page.keyboard.press('Escape');
  const controls = page.locator('#game-controls');
  await expect(controls).toBeFocused();

  const choices = page.getByRole('dialog', { name: 'Kit’s bench' });
  const heading = choices.getByRole('heading');
  const prompt = page.getByRole('button', { name: /Kit’s bench.*Talk to Kit or Return Kit’s thimble/ });
  await page.keyboard.press('e');
  await expect(heading).toBeFocused();
  await expect(choices.getByRole('button', { name: 'Talk to Kit' })).toBeVisible();
  await expectAxeClean(page, 'station choices');
  await choices.getByRole('button', { name: 'Stop narration' }).press('Enter');
  await expect(choices.getByRole('button', { name: 'Play narration' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(controls).toBeFocused();

  await prompt.press('Enter');
  await expect(heading).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(prompt).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(heading).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(choices.getByRole('button', { name: 'Return Kit’s thimble' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(choices).toBeHidden();
  await expect(page.getByRole('dialog')).toContainText('my thimble');
  await page.keyboard.press('Escape');
  await expect(page.locator('#deck-panel').getByRole('button', { name: /Talk to Kit/ })).toBeFocused();
  await expect(prompt).toHaveCount(0);
});

async function identified(page: Page, complete = false) {
  const inventory = emptyInventory();
  inventory.thimble = 'identified';
  const state = {
    inventory, schemaVersion: 8, hasSeenHowToPlay: true,
    collectedFragmentIds: complete ? DEFAULT_FRAGMENT_CATALOG.map(({ id }) => id) : [],
    settings: { narrationEnabled: !complete },
  };
  await page.addInitScript((data) => {
    const key = 'starship-alexandria-save';
    if (!localStorage.getItem(key)) localStorage.setItem(key, data);
  }, JSON.stringify({ version: 8, state }));
  await launchToShip(page, { returning: true });
}

for (const order of ['talk', 'return']) {
  test('with all 155 pages, ' + order + ' first and keep Kit’s other moment', async ({ page }) => {
    await page.setViewportSize({ width: 1536, height: 864 });
    await identified(page, true);
    const canvas = page.locator('#game-container canvas');
    const dialogue = page.getByRole('dialog', { name: 'Dialogue' });
    const greet = async () => {
      // Her portrait starts Talk even while a handoff is possible.
      await canvas.click({ position: { x: 615, y: 427 } });
      await expect(dialogue).toContainText('red silk');
      await page.keyboard.press('Escape');
    };
    if (order === 'talk') await greet();
    // Click the open book to the left of Kit, independently of the portrait.
    await canvas.click({ position: { x: 520, y: 410 } });
    const offer = page.getByRole('button', { name: 'Return Kit’s thimble', exact: true });
    await offer.click();
    await expect(dialogue).toContainText('my thimble');
    await page.keyboard.press('Escape');
    if (order === 'return') await greet();
    await page.keyboard.press('k');
    await expect(dialogue).toContainText('count those little taps');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /Epilogue/ }).press('Enter');
    await expect(dialogue).toContainText('The final fragment is aboard');
    await page.keyboard.press('Escape');
    await launchToShip(page, { returning: true });
    await expect(page.getByRole('tab', { name: 'Deck' })).toHaveAccessibleDescription(/Kit wears the thimble/);
    await expect(page.locator('#deck-panel')).toContainText('Talk to Kit');
    await expect(page.getByRole('tab', { name: 'Library 155/155' })).toBeVisible();
  });
}
