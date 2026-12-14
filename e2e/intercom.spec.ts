import { expect, test } from './fixtures';
import { launchToShip } from './support/game';

test('the captain waits for the reader and yields the channel to Options', async ({ page }) => {
  await page.clock.install();
  await page.setViewportSize({ width: 640, height: 360 });
  await launchToShip(page);
  const caption = page.getByRole('banner').getByRole('status');
  const broadcasts = new Set<string>();
  page.on('request', (request) => {
    if (request.url().includes('/npc.captain.')) broadcasts.add(request.url());
  });
  await page.clock.fastForward(240_000);
  await expect(caption).toBeEmpty();
  await page.keyboard.press('l');
  const library = page.getByRole('dialog');
  await expect(library).toBeVisible();
  await page.clock.fastForward(120_000);
  expect(broadcasts.size).toBe(0);
  await page.keyboard.press('Escape');
  await expect(caption).toContainText('Captain Venn');
  await expect(caption).toBeInViewport({ ratio: 1 });
  await expect.poll(() => broadcasts.size).toBe(1);
  await expect(page.locator('#game-controls')).toBeFocused();

  await page.keyboard.press('o');
  const options = page.getByRole('dialog', { name: 'Options' });
  await options.getByRole('checkbox', { name: /Captain’s intercom/i }).uncheck();
  await page.keyboard.press('Escape');
  await expect(caption).toBeEmpty();
  await page.clock.fastForward(350_000);
  await expect(caption).toBeEmpty();
  expect(broadcasts.size).toBe(1);
});
