import sharp from 'sharp';
import { expect, test } from './fixtures';
import { chooseTheme, launchToShip, moveToPoint, openMissionPicker } from './support/game';

test('walking behind a terminal restores its screen, light and foreground order', async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 864 });
  await launchToShip(page, { seed: 'theme-library' });
  const start = await chooseTheme(page, await openMissionPicker(page), 'library');
  expect(start.motionEnabled).toBe(false);

  // Approach from the east. Before and after, the archivist faces left on
  // the same tile, with identical hand light and the screen one row below.
  const stand = { x: start.player.x - 5, y: start.player.y - 2 };
  const behind = { x: stand.x - 1, y: stand.y };
  const beside = { x: stand.x + 1, y: stand.y };
  const screen = async () => {
    await moveToPoint(page, beside);
    await moveToPoint(page, stand);
    const clip = await page.evaluate(async () => {
      // The movement event precedes the next camera and display-list update.
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const rect = document.querySelector('#game-container canvas')!.getBoundingClientRect();
      return {
        x: Math.round(rect.left + rect.width / 2 - 80 - 24),
        y: Math.round(rect.top + window.__STARSHIP_E2E__!.playerScreenY + 80 - 26),
        width: 48,
        height: 30,
      };
    });
    return sharp(await page.screenshot({ clip })).removeAlpha().raw().toBuffer();
  };

  const first = await screen();
  await moveToPoint(page, behind);
  const returned = await screen();
  expect(await page.evaluate(() => window.__STARSHIP_E2E__!.player)).toEqual(stand);
  // A re-sort used to drop the screen glow on one side of the crossing.
  // Allow rounding noise but reject a change over the whole screen.
  const delta = first.reduce((sum, value, i) => sum + Math.abs(value - returned[i]), 0) / first.length;
  expect(delta).toBeLessThan(2);
});
