import { expect, navigationTest as test } from './fixtures';
import { expectAxeClean, launchToShip } from './support/game';

test('the ship directory walks to each archive station and waits for a fresh action @cross-browser', async ({ page, browserName }) => {
  await launchToShip(page);
  const controls = page.locator('#game-controls');
  const directory = page.getByRole('dialog', { name: 'Ship directory' });
  const open = page.getByRole('button', { name: 'Ship directory' });
  const deck = page.locator('#deck-panel');
  await open.click();
  await expect(directory.getByRole('tab', { name: 'Here' })).toBeFocused();
  await expect(directory.getByRole('tabpanel', { name: 'Here' })).toContainText('Archive dome');
  await expectAxeClean(page, 'Ship directory');
  const close = directory.getByRole('button', { name: 'Close ship directory' });
  // Option-Tab includes buttons in native macOS WebKit navigation.
  const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
  await page.keyboard.press('Shift+' + tab);
  await expect(close).toBeFocused();
  await page.keyboard.press('Shift+' + tab);
  await expect(directory.getByRole('button', { name: /^Walk to/ }).last()).toBeFocused();
  await page.keyboard.press(tab);
  await expect(close).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(open).toBeFocused();
  await controls.focus();
  for (const [name, action] of [
    ['Reading desk', 'Open archive'], ['Kit’s bench', 'Talk to Kit'],
    ['Central shelves', 'Open archive'], ['Felix’s desk', 'Talk to Felix'], ['Transporter', 'New expedition'],
  ]) {
    await page.keyboard.press('m');
    const walk = directory.getByRole('button', { name: 'Walk to ' + name });
    await walk.press('Enter');
    const station = deck.getByRole('button', { name: new RegExp(name + '.*' + action) });
    await expect(station).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(controls).toBeFocused();
    await page.keyboard.press('m');
    await expect(walk).toHaveAccessibleDescription('Within reach ' + action);
    await page.keyboard.press('Escape');
    if (name === 'Kit’s bench') {
      await station.press('Enter');
      await expect(page.getByRole('dialog')).toContainText('Kit Finch');
      await page.keyboard.press('Escape');
      await expect(station).toBeFocused();
      await controls.focus();
    }
  }
  await page.keyboard.press('e');
  await expect(page.getByRole('dialog', { name: 'Choose the next recovery site' })).toBeVisible();
});

test('guided ship walks stop on Escape, a manual step, focus loss and opening a utility', async ({ page }) => {
  await launchToShip(page);
  const panel = page.getByRole('dialog', { name: 'Ship directory' });
  const start = async (name: string) => {
    await page.keyboard.press('m');
    await panel.getByRole('button', { name: 'Walk to ' + name }).press('Enter');
  };
  const deck = page.locator('#deck-panel');
  await start('Reading desk');
  await expect(deck.getByRole('button', { name: /Reading desk/ })).toBeVisible();
  for (const interruption of ['Escape', 'ArrowLeft', 'blur', 'o']) {
    await start('Transporter');
    await expect(deck.getByRole('button', { name: /Stop walk/ })).toBeVisible();
    if (interruption === 'blur') await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    else await page.keyboard.press(interruption);
    if (interruption === 'o') {
      await expect(page.getByRole('dialog')).toBeVisible();
      await page.keyboard.press('Escape');
    }
    await expect(deck.getByRole('button', { name: /Stop walk/ })).toHaveCount(0);
    await expect(deck.getByRole('button', { name: /Transporter/ })).toHaveCount(0);
    await start('Reading desk');
    await expect(deck.getByRole('button', { name: /Reading desk/ })).toBeVisible();
  }
});

test('a narrow directory supports keyboard navigation and manual replay with narration off', async ({ page }) => {
  await launchToShip(page);
  await page.keyboard.press('o');
  await page.getByRole('checkbox', { name: /^Narration/ }).uncheck();
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 512, height: 384 });
  await page.keyboard.press('m');
  const panel = page.getByRole('dialog', { name: 'Ship directory' });
  const replay = panel.getByRole('button', { name: 'Play narration' });
  await replay.press('Enter');
  await panel.getByRole('button', { name: 'Stop narration' }).press('Enter');
  await expect(replay).toBeFocused();
  for (const button of await panel.getByRole('button', { name: /^Walk to/ }).all()) {
    await page.keyboard.press('Tab');
    await expect(button).toBeFocused();
    await expect(button).toBeInViewport({ ratio: 0.95 });
  }
  await page.keyboard.press('Enter');
  await expect(page.locator('#deck-panel').getByRole('button', { name: /Transporter/ })).toBeVisible();
  await page.keyboard.press('e');
  await expect(page.getByRole('dialog', { name: 'Choose the next recovery site' })).toBeVisible();
});
