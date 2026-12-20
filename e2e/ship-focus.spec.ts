import { expect, navigationTest as test } from './fixtures';
import { launchToShip } from './support/game';

test('fresh input after a focus change walks at ordinary speed at 30 fps @cross-browser', async ({ page }) => {
  await page.clock.install();
  await launchToShip(page);
  await page.clock.pauseAt(new Date(Date.now() + 2000));

  // Each fastForward fires a pending animation frame once. Drive the real
  // Phaser loop at ~30 fps even on a fast display or a busy software renderer.
  const frames = async (count: number) => {
    for (let i = 0; i < count; ++i) await page.clock.fastForward(33);
  };
  const deck = page.locator('#deck-panel');
  const pad = deck.getByRole('button', { name: /Transporter.*New expedition/ });
  const desk = async () => {
    await page.keyboard.press('m');
    await page.getByRole('tab', { name: 'Whole ship' }).press('Enter');
    await page.getByRole('button', { name: 'Go to Reading desk' }).press('Enter');
    await expect(deck.getByRole('button', { name: /Reading desk/ })).toBeVisible();
  };
  const guide = async () => {
    await page.keyboard.press('m');
    await page.getByRole('button', { name: 'Walk to Transporter' }).press('Enter');
  };
  const refocus = async () => {
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.clock.fastForward(60_000);
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  };

  await desk();
  await guide();
  await frames(4);
  await refocus();
  await expect(deck.getByRole('button', { name: /Stop walk/ })).toHaveCount(0);
  await desk();
  await page.keyboard.down('ArrowRight');
  await frames(4);
  await refocus();
  await frames(16);
  await page.keyboard.up('ArrowRight');
  await expect(deck.getByRole('button', { name: /Reading desk/ })).toBeVisible();

  // A held direction reaches the pad's edge sooner than a guided walk
  // reaches its centre. Neither should arrive early or open the picker.
  for (const held of [true, false]) {
    await desk();
    await refocus();
    if (held) await page.keyboard.down('ArrowRight');
    else await guide();
    await frames(held ? 66 : 78);
    await expect(pad).toHaveCount(0);
    await frames(14);
    if (held) await page.keyboard.up('ArrowRight');
    await expect(pad).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
});
