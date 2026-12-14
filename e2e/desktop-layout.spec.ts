import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { chooseTheme, expectInteractionPrompt, launchToShip, openMissionPicker } from './support/game';

// A stretched 5:3 drawing buffer would pass a CSS-only check. Compare the two
// axes as well, allowing for rounding the backing canvas to whole pixels.
async function expectDesktopFrame(page: Page) {
  const canvas = page.locator('#game-container canvas');
  await expect.poll(() =>
    canvas.evaluate((element: HTMLCanvasElement) => {
      const rect = element.getBoundingClientRect();
      return Math.max(
        Math.abs(rect.x),
        Math.abs(rect.y),
        Math.abs(rect.width - innerWidth),
        Math.abs(rect.height - innerHeight),
        Math.abs(element.height - element.width * innerHeight / innerWidth),
        document.documentElement.scrollWidth - innerWidth,
        document.documentElement.scrollHeight - innerHeight,
      );
    }),
  ).toBeLessThan(1);
  await expect(page.getByRole('banner', { name: 'Game status' })).toBeInViewport({ ratio: 1 });
}

test('@cross-browser resizing keeps the desktop filled from ship to surface and back', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 864 });
  await launchToShip(page);
  await expectDesktopFrame(page);
  const dock = page.getByRole('region', { name: 'Library Collection' });
  await page.setViewportSize({ width: 2560, height: 1080 });
  await expectDesktopFrame(page);
  await expect(dock).toBeInViewport({ ratio: 1 });

  await chooseTheme(page, await openMissionPicker(page), 'cathedral');
  const pad = await expectInteractionPrompt(page, /Transporter pad/i);
  await expectDesktopFrame(page);
  await page.setViewportSize({ width: 1024, height: 768 });
  await expectDesktopFrame(page);
  await pad.getByRole('button').click();
  await page.getByRole('button', { name: /Leave anyway|Yes/ }).click();
  await expect(dock).toBeInViewport({ ratio: 1 });
  await expectDesktopFrame(page);
  await expect(page.locator('#game-controls')).toBeFocused();
});

test('@cross-browser 200% desktop zoom keeps settings and surface prompts usable', async ({ page }) => {
  // Browser zoom halves the layout viewport without changing the pointing device.
  await page.setViewportSize({ width: 640, height: 360 });
  await launchToShip(page);
  await expectDesktopFrame(page);
  await page.keyboard.press('o');
  const options = page.getByRole('dialog', { name: 'Options' });
  await expect(options.getByRole('checkbox', { name: /Narration/ })).toBeInViewport({ ratio: 1 });
  const motion = options.getByRole('radio', { name: 'Full effects' });
  await motion.focus();
  await expect(motion).toBeInViewport({ ratio: 1 });
  await expect(options.getByRole('button', { name: 'Done' })).toBeInViewport({ ratio: 1 });
  await page.keyboard.press('Escape');
  await expect(page.locator('#game-controls')).toBeFocused();

  await chooseTheme(page, await openMissionPicker(page), 'cathedral');
  const pad = await expectInteractionPrompt(page, /Transporter pad/i);
  const dismiss = page.getByRole('button', { name: 'Got it' });
  for (const viewport of [{ width: 640, height: 360 }, { width: 512, height: 384 }]) {
    await page.setViewportSize(viewport);
    await expectDesktopFrame(page);
    await expect(pad).toBeInViewport({ ratio: 1 });
    await expect(dismiss).toBeInViewport({ ratio: 1 });
    await expect.poll(() => page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('#game-container canvas')!;
      const rect = canvas.getBoundingClientRect();
      // Include the boots and contact shadow below the archivist's centre.
      const feet = rect.top + (window.__STARSHIP_E2E__!.playerScreenY + 42) * rect.height / canvas.height;
      const prompt = document.querySelector('.interaction-prompt')!.getBoundingClientRect();
      const reminder = document.querySelector('.hint-bar')!.getBoundingClientRect();
      return Math.min(prompt.top - feet, reminder.top - prompt.bottom);
    })).toBeGreaterThan(0);
  }
  await dismiss.click();
  await expect(dismiss).toBeHidden();
  await pad.getByRole('button').click();
  await expect(page.getByRole('button', { name: /Leave anyway|Yes/ })).toBeInViewport({ ratio: 1 });
});
