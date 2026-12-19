import { expect, navigationTest as test } from './fixtures';
import { expectAxeClean, launchToShip } from './support/game';

test('Kit’s two-action bench waits for a keyboard choice and restores focus on Escape', async ({ page }) => {
  await page.addInitScript(() => {
    if (location.pathname !== '/') return;
    const url = new URL(location.href);
    url.searchParams.set('fixture', 'kit-choice');
    history.replaceState(null, '', url);
  });
  await launchToShip(page);

  // Visiting a crewmate by shortcut still goes straight to conversation.
  await page.keyboard.press('k');
  await expect(page.getByRole('dialog')).toContainText('Kit Finch');
  await page.keyboard.press('Escape');
  const controls = page.locator('#game-controls');
  await expect(controls).toBeFocused();

  const choices = page.getByRole('dialog', { name: 'Kit’s bench' });
  const heading = choices.getByRole('heading');
  const prompt = page.getByRole('button', { name: /Kit’s bench.*Talk to Kit or Open archive/ });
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
  await expect(choices.getByRole('button', { name: 'Open archive' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(choices).toBeHidden();
  await expect(page.getByRole('dialog', { name: 'The Alexandria Archives' })).toBeVisible();
});
