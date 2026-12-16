import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { chooseTheme, expectInteractionPrompt, launchToShip, moveToPoint, openMissionPicker } from './support/game';

// CI needs WebGL for these journeys even when only a software GPU is available.
if (process.env.CI) test.setTimeout(240_000);

const painting = '**/graphics/deck/deck-sunrise.webp';

if (process.env.PLAYWRIGHT_PRODUCTION_CHECK === '1' && process.env.PLAYWRIGHT_BASE_URL) {
  test('@production-controls the offline film camera is unavailable in a release build', async ({ page }) => {
    await page.setViewportSize({ width: 1536, height: 864 });
    await page.goto('/?capture=uhd');
    await expect(page.getByRole('button', { name: 'Begin recovery mission' })).toBeEnabled();
    await expectBuffer(page, 1536, 864);
    expect(await page.evaluate(() => '__STARSHIP_CAPTURE__' in window || '__STARSHIP_E2E__' in window)).toBe(false);
  });
}

async function expectBuffer(page: Page, width: number, height: number) {
  const canvas = page.locator('#game-container canvas');
  await expect(canvas).toHaveAttribute('width', String(width));
  await expect(canvas).toHaveAttribute('height', String(height));
  await expect(canvas).toBeInViewport({ ratio: 1 });
}

// CI runs on a software adapter. Override only the advertised capabilities
// for journeys that exercise opt-in modes. Phaser still draws the real frames.
async function reportAdapter(page: Page, name: string) {
  await page.addInitScript((adapter) => {
    Object.defineProperty(navigator, 'deviceMemory', { value: 8 });
    const proto = WebGLRenderingContext.prototype;
    const query = proto.getParameter;
    proto.getParameter = function (key: number) {
      if (key === 0x9246 || key === this.RENDERER) return adapter;
      return query.call(this, key);
    };
  }, name);
}

test('software WebGL stays on Standard even when large textures are supported', async ({ page }) => {
  await reportAdapter(page, 'ANGLE (Google, Vulkan SwiftShader Device)');
  await page.setViewportSize({ width: 1280, height: 720 });
  await launchToShip(page);
  await expectBuffer(page, 1536, 864);
  await page.reload();
  await expect(page.getByRole('button', { name: /Resume aboard/ })).toBeEnabled();
  await expect(page.getByRole('combobox', { name: 'Graphics' })).toHaveCount(0);
});

test('Ultra keeps deck clicks and surface prompts aligned at 200% zoom, then resets on reload', async ({ page }) => {
  await reportAdapter(page, 'Desktop GPU');
  await page.setViewportSize({ width: 1536, height: 864 });
  const [detail] = await Promise.all([
    page.waitForResponse(painting),
    launchToShip(page, { graphics: 'ultra' }),
  ]);
  expect(detail.ok()).toBe(true);
  expect(await page.evaluate(() => '__STARSHIP_CAPTURE__' in window)).toBe(false);
  await expectBuffer(page, 2560, 1440);

  // Kit occupies the same place in CSS pixels at every resolution.
  await page.locator('#game-container canvas').click({ position: { x: 611, y: 460 } });
  await expect(page.getByRole('dialog')).toContainText('Kit Finch');
  await page.keyboard.press('Escape');
  await chooseTheme(page, await openMissionPicker(page), 'cathedral');
  const pad = await expectInteractionPrompt(page, /Transporter pad/i);
  await page.setViewportSize({ width: 512, height: 384 });
  await expectBuffer(page, 2400, 1800);
  await expect(pad).toBeInViewport({ ratio: 1 });
  await expect.poll(() => page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#game-container canvas')!;
    const rect = canvas.getBoundingClientRect();
    const { playerScreenY, cameraZoom } = window.__STARSHIP_E2E__!;
    const feet = rect.top + (playerScreenY + 42 * cameraZoom) * rect.height / canvas.height;
    return document.querySelector('.interaction-prompt')!.getBoundingClientRect().top - feet;
  })).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.__STARSHIP_E2E__!.cameraZoom)).toBeCloseTo(5 / 3);
  await pad.getByRole('button').click();
  await page.getByRole('button', { name: /Leave anyway|Yes/ }).click();
  await expect(page.getByRole('region', { name: 'Library Collection' })).toBeVisible();
  await expectBuffer(page, 2400, 1800);
  await expect(page.locator('#game-controls')).toBeFocused();

  const extra: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/graphics/')) extra.push(request.url());
  });
  await launchToShip(page, { returning: true, graphics: 'standard' });
  await expectBuffer(page, 1440, 1080);
  expect(extra).toEqual([]);
});

test('@motion Enhanced tolerates a damaged optional deck and restores its zoom after petting Haven', async ({ page }) => {
  await reportAdapter(page, 'Desktop GPU');
  await page.setViewportSize({ width: 1280, height: 720 });
  let requests = 0;
  await page.route(painting, async (route) => {
    requests++;
    await route.fulfill({ status: 200, contentType: 'image/webp', body: 'invalid image' });
  });
  await launchToShip(page, { seed: 'theme-library', graphics: 'enhanced' });
  await expectBuffer(page, 1920, 1080);
  await expect.poll(() => requests).toBe(1);
  const { player, motionEnabled } = await chooseTheme(page, await openMissionPicker(page), 'library');
  expect(motionEnabled).toBe(true);
  await page.waitForFunction(() => window.__STARSHIP_E2E__?.inputReady);
  expect(await page.evaluate(() => window.__STARSHIP_E2E__!.cameraZoom)).toBe(1.25);
  const spot = { x: player.x - 2, y: player.y - 1 };
  await moveToPoint(page, spot);
  await page.waitForFunction(() => window.__STARSHIP_E2E__?.havenPerch === 'returnCart');
  await expectInteractionPrompt(page, /Pet Haven/);
  await page.keyboard.press('e');
  await page.waitForFunction(() => window.__STARSHIP_E2E__!.cameraZoom > 1.7 * 1.25);
  await page.waitForFunction(() => window.__STARSHIP_E2E__!.cameraZoom === 1.25);
  expect(await page.evaluate(() => window.__STARSHIP_E2E__!.player)).toEqual(spot);

  // Recovery must keep the current expedition, including keyboard position.
  await page.keyboard.press('o');
  await page.getByRole('button', { name: 'Return to Standard graphics' }).press('Enter');
  await expectBuffer(page, 1536, 864);
  await expect(page.getByRole('heading', { name: 'Options' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#game-controls')).toBeFocused();
  expect(await page.evaluate(() => window.__STARSHIP_E2E__!.cameraZoom)).toBe(1);
  expect(await page.evaluate(() => window.__STARSHIP_E2E__!.player)).toEqual(spot);
  await expectInteractionPrompt(page, /Pet Haven/);
});
