import type { Page } from '@playwright/test';
import { expect, navigationTest as test } from './fixtures';
import { launchToShip } from './support/game';

// Equivalent layout space to a 1440 × 864 desktop at 200% zoom.
test.use({ viewport: { width: 720, height: 432 } });

async function hold(page: Page, path: string) {
  const { promise, resolve } = Promise.withResolvers<void>();
  await page.route(path, async (route) => {
    await promise;
    await route.continue();
  });
  return resolve;
}

for (const entry of ['Begin', 'Resume'] as const) {
  test(`@cross-browser ${entry} shows file progress and waits for the catalog at high zoom`, async ({ page }) => {
    const returning = entry === 'Resume';
    if (returning) await launchToShip(page);
    const releaseFirst = await hold(page, '**/lamplight/ship/earthshine.webp');
    const releaseLast = await hold(page, '**/lamplight/ship/wren.webp');
    const releaseCatalog = await hold(page, '**/content/fragment-texts');
    const gate = page.getByRole('dialog', { name: returning ? /Welcome back/ : 'How to Play' });
    const start = gate.getByRole('button', { name: returning ? /Resume aboard/ : /Begin recovery/ });
    const watch = gate.getByRole('button', { name: /Play opening · 24 s with still image/ });
    const status = gate.getByRole('status');
    const files = gate.getByRole('progressbar', { name: 'Game files' });
    const events = () => page.evaluate(() => window.__launchEvents?.map(({ name }) => name));
    try {
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await expect(start).toBeDisabled();
      await expect(status).toContainText('Loading game files');
      // The two withheld images should be the only files left, regardless of
      // how many files a particular browser or saved deck needs.
      await expect(files).toHaveAttribute('aria-valuenow', /^[1-9]\d*$/);
      const total = Number(await files.getAttribute('aria-valuemax'));
      expect(total).toBeGreaterThan(2);
      await expect(files).toHaveAttribute('aria-valuenow', String(total - 2));
      await expect(status).toBeInViewport({ ratio: 1 });
      await expect(files).toBeInViewport({ ratio: 1 });
      // Individual file updates stay outside the live announcement.
      await expect(status.getByRole('progressbar')).toHaveCount(0);
      releaseFirst();
      await expect(files).toHaveAttribute('aria-valuenow', String(total - 1));
      if (!returning) {
        await expect(gate.getByRole('heading', { name: 'How to Play', level: 1 })).toBeFocused();
        await watch.press('Enter');
        await expect(page.getByRole('button', { name: /Skip film/ })).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(watch).toBeFocused();
        await expect(files).toHaveAttribute('aria-valuenow', String(total - 1));
      }
      releaseLast();
      await expect(status).toContainText('Preparing the deck');
      await expect(start).toBeDisabled();
      expect(await events()).toEqual(['game_load_started']);
    } finally {
      releaseFirst();
      releaseLast();
      releaseCatalog();
    }
    await expect(status).toContainText('Archive synchronized');
    await expect(files).toHaveCount(0);
    await expect(start).toBeEnabled();
    await expect(returning ? start : watch).toBeFocused();
    await start.press('Enter');
    await expect(page.locator('#game-controls')).toBeFocused();
    await expect.poll(events).toEqual([
      'game_load_started', 'game_ready', 'game_started', 'deck_playable', 'visit_to_play',
    ]);
  });
}
