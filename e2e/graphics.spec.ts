import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { chooseTheme, expectInteractionPrompt, launchToShip, moveToPoint, openMissionPicker, reportAdapter } from './support/game';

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
  // Leave Haven at the desk while walking to the cart. On a software GPU,
  // the three keyboard steps can take longer than his whole first visit.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const { player } = await chooseTheme(page, await openMissionPicker(page), 'library');
  await page.waitForFunction(() => window.__STARSHIP_E2E__?.inputReady);
  expect(await page.evaluate(() => window.__STARSHIP_E2E__!.cameraZoom)).toBe(1.25);
  const spot = { x: player.x - 2, y: player.y - 1 };
  await moveToPoint(page, spot);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForFunction(() => window.__STARSHIP_E2E__?.motionEnabled);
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

test('a late optional Bridge image cannot interrupt the pantry or block the fleet window', async ({ page }) => {
  await reportAdapter(page, 'Desktop GPU');
  await page.setViewportSize({ width: 512, height: 384 });
  const optional = '**/graphics/bridge/interior.webp';
  // Response headers can arrive before the damaged bitmap fails to decode.
  // Observe the real rejection and let the room's handlers run before checking focus.
  type Probe = Window & { bridgeDecodeFailed?: boolean };
  await page.addInitScript(() => {
    const decode = HTMLImageElement.prototype.decode;
    HTMLImageElement.prototype.decode = function () {
      const result = decode.call(this);
      if (this.src.endsWith('/graphics/bridge/interior.webp')) {
        void result.catch(() => requestAnimationFrame(() => {
          (window as Probe).bridgeDecodeFailed = true;
        }));
      }
      return result;
    };
  });
  let release!: () => void;
  const held = new Promise<void>((done) => { release = done; });
  let requests = 0;
  await page.route(optional, async (route) => {
    requests++;
    await held;
    await route.fulfill({ contentType: 'image/webp', body: 'incomplete download' });
  });
  const controls = page.locator('#game-controls');
  const dialog = page.getByRole('dialog');
  async function visit(name: string) {
    await page.keyboard.press('m');
    await dialog.getByRole('tab', { name: 'Whole ship' }).press('Enter');
    await dialog.getByRole('button', { name: 'Go to ' + name, exact: true }).press('Enter');
    await expect(page.locator('#deck-panel').getByRole('button', { name: new RegExp('^' + name) })).toBeVisible();
    await expect(controls).toBeFocused();
  }
  await launchToShip(page, { graphics: 'enhanced' });
  expect(requests).toBe(0);
  try {
    await visit('Fleet window');
    await expect.poll(() => requests).toBe(1);
    await visit('Pantry counter');
    await page.keyboard.press('e');
    await dialog.getByRole('button', { name: 'Pack a meal' }).press('Enter');
    const meal = dialog.getByRole('heading', { name: 'Pack a meal' });
    await expect(meal).toBeFocused();
    const finished = page.waitForResponse(optional);
    release();
    await (await finished).finished();
    await page.waitForFunction(() => (window as Probe).bridgeDecodeFailed);
    await expect(meal).toBeFocused();
  } finally {
    release();
  }
  await expect(dialog.getByRole('button', { name: 'Soup' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(controls).toBeFocused();
  await expect(page.getByRole('banner')).toContainText('Pantry');
  await visit('Fleet window');
  await page.keyboard.press('e');
  await expect(dialog).toContainText('Every Thursday');
  await page.keyboard.press('Escape');
  await expect(controls).toBeFocused();
  expect(requests).toBe(1);
});
