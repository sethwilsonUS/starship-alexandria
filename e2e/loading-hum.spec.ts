import type { Page } from '@playwright/test';
import { expect, navigationTest as test } from './fixtures';

type HumWindow = typeof window & { humAttempts: HTMLMediaElement[] };

// Observe the detached recording. A request alone does not establish playback.
async function whileLoading(page: Page, check: () => Promise<void>, denyPlayback = false) {
  await page.addInitScript((deny) => {
    const attempts: HTMLMediaElement[] = [];
    (window as HumWindow).humAttempts = attempts;
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (this.src.endsWith('/ship-engine.mp3')) {
        attempts.push(this);
        if (deny && attempts.length === 1) return Promise.reject(new DOMException('Denied', 'NotAllowedError'));
      }
      return play.call(this);
    };
  }, denyPlayback);
  const { promise, resolve } = Promise.withResolvers<void>();
  await page.route('**/lamplight/ship/wren.webp', async (route) => {
    await promise;
    await route.continue();
  });
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('button', { name: /Begin recovery|Resume aboard/ })).toBeDisabled();
    expect(await page.evaluate(() => (window as HumWindow).humAttempts.length)).toBe(0);
    await check();
  } finally {
    resolve();
  }
  await expect(page.getByRole('button', { name: /Begin recovery|Resume aboard/ })).toBeEnabled();
}

test('@cross-browser ship hum plays on request and stops for the film and ready deck', async ({ page }) => {
  const play = page.getByRole('button', { name: 'Play ship hum' });
  const stop = page.getByRole('button', { name: 'Stop ship hum' });
  const playing = () => page.evaluate(() => (window as HumWindow).humAttempts
    .some((audio) => audio.loop && !audio.paused && audio.currentTime > 0));
  const stopped = () => page.evaluate(() => (window as HumWindow).humAttempts.every((audio) => audio.paused));
  await whileLoading(page, async () => {
    await play.press('Enter');
    await expect(stop).toBeFocused();
    await expect.poll(playing).toBe(true);
    await page.keyboard.press('Space');
    await expect(play).toBeFocused();
    await expect.poll(stopped).toBe(true);
    await play.click();
    await expect.poll(playing).toBe(true);
    await page.getByRole('button', { name: /Play opening · 24 s with still image/ }).press('Enter');
    await expect(page.getByRole('button', { name: /Skip film/ })).toBeFocused();
    await expect.poll(stopped).toBe(true);
    await page.keyboard.press('Escape');
    await play.press('Enter');
    await expect.poll(playing).toBe(true);
  });
  await expect(page.getByRole('button', { name: /Begin recovery/ })).toBeFocused();
  await expect(page.getByRole('button', { name: /ship hum/i })).toHaveCount(0);
  await expect.poll(stopped).toBe(true);
});

test('a rejected hum can retry, quiet down for narration and stop when hidden', async ({ page }) => {
  await whileLoading(page, async () => {
    await page.getByRole('button', { name: 'Play ship hum' }).click();
    await page.getByRole('button', { name: 'Retry ship hum' }).click();
    const loop = await page.evaluateHandle(() => (window as HumWindow).humAttempts[1]);
    await expect.poll(() => loop.evaluate((audio) => audio.currentTime)).toBeGreaterThan(0);
    const volume = await loop.evaluate((audio) => audio.volume);
    expect(volume).toBeGreaterThan(0);
    expect(volume).toBeLessThan(0.2);
    await page.getByRole('button', { name: 'Play narrated guide' }).click();
    await expect.poll(() => loop.evaluate((audio) => audio.volume)).toBeLessThan(volume);
    await page.getByRole('button', { name: 'Stop narrated guide' }).click();
    await expect.poll(() => loop.evaluate((audio) => audio.volume)).toBe(volume);
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      Reflect.deleteProperty(document, 'hidden');
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await expect.poll(() => loop.evaluate((audio) => audio.paused)).toBe(true);
    await expect(page.getByRole('button', { name: 'Play ship hum' })).toBeVisible();
  }, true);
  await page.getByRole('button', { name: /Begin recovery/ }).press('Enter');
  await page.getByRole('button', { name: /Skip film/ }).press('Escape');
  await expect(page.locator('#game-controls')).toBeFocused();
});

for (const settings of [{ ambienceEnabled: false }, { masterVolume: 0 }]) {
  test(`ship hum respects saved ${Object.keys(settings)[0]} on Resume`, async ({ page }) => {
    await page.addInitScript((settings) => {
      localStorage.setItem('starship-alexandria-save', JSON.stringify({
        version: 7,
        state: { schemaVersion: 7, hasSeenHowToPlay: true, collectedFragmentIds: [], settings },
      }));
    }, settings);
    await whileLoading(page, async () => {
      await expect(page.getByRole('button', { name: /ship hum/i })).toHaveCount(0);
    });
    await expect(page.getByRole('button', { name: /Resume aboard/ })).toBeFocused();
    expect(await page.evaluate(() => (window as HumWindow).humAttempts.length)).toBe(0);
  });
}
