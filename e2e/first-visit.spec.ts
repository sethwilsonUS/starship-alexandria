import type { Page } from '@playwright/test';
import { expect, navigationTest as test } from './fixtures';
import { expectAxeClean } from './support/game';

const names = (page: Page) => page.evaluate(() => window.__launchEvents?.map((e) => e.name));
const properties = (page: Page, name: string) =>
  page.evaluate((key) => window.__launchEvents?.find((e) => e.name === key)?.properties, name);
const begin = (page: Page) => page.getByRole('button', { name: 'Begin recovery mission' });
const skip = (page: Page) => page.getByRole('button', { name: /Skip film/ });
const game = (page: Page) => page.locator('#game-controls');
const link = 'https://starship-alexandria.vercel.app/';

test('@cross-browser first Begin permits immediate Skip and two Enters to East Branch', async ({ page }) => {
  await page.route('**/lamplight/film/*.{mp4,webm}', () => {});
  await page.goto('/?seed=launch-first');
  await expect(begin(page)).toBeEnabled();
  await begin(page).press('Enter');
  await expect(skip(page)).toBeFocused();
  await expect(game(page)).toHaveAttribute('inert', '');
  expect(await names(page)).toEqual(['game_load_started', 'game_ready', 'game_started']);
  await page.keyboard.press('Enter');
  await expect(game(page)).toBeFocused();
  await expect.poll(() => names(page)).toContain('deck_playable');
  expect(await properties(page, 'opening_start')).toMatchObject({ outcome: 'skipped' });
  expect(await properties(page, 'opening_end')).toEqual({ outcome: 'skipped', stall_bucket: 'zero' });
  expect(await properties(page, 'deck_playable')).toMatchObject({ path: 'skipped' });
  const tip = page.getByRole('button', { name: /New expedition/ });
  await expect(tip).toHaveAccessibleDescription(/East Branch Public Library/);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: /^East Branch Public Library, .*Beam down$/ })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(() => properties(page, 'first_landing')).toEqual({ entry: 'begin', site: 'library' });
  expect(await names(page)).toEqual(['game_load_started', 'game_ready', 'game_started', 'opening_start',
    'opening_end', 'deck_playable', 'visit_to_play', 'first_landing']);
  await page.reload();
  await page.getByRole('button', { name: /Resume aboard/ }).click();
  await expect(game(page)).toBeFocused();
  await expect.poll(() => properties(page, 'deck_playable')).toMatchObject({ path: 'resume' });
  await expect(page.getByRole('button', { name: 'Dismiss tip' })).toHaveCount(0);
  expect(await names(page)).not.toContain('opening_start');
});

test('an uninterrupted film ends on a playable deck with the two complete descriptions', async ({ page }) => {
  await page.goto('/');
  await begin(page).click();
  await expect(skip(page)).toBeFocused();
  await expect.poll(() => properties(page, 'opening_start')).toMatchObject({ outcome: 'playing' });
  const video = page.locator('video');
  await expect(video).toHaveAttribute('aria-hidden', 'true');
  const cues = await video.evaluate((el: HTMLVideoElement) => Array.from(el.textTracks[0].cues ?? [])
    .slice(-3).map((cue) => (cue as VTTCue).text).join(' '));
  expect(cues.replace(/\s+/g, ' ')).toMatch(/Light cuts through clouds.*A hooded archivist appears in a ruined library/i);
  await expect(game(page)).toBeFocused({ timeout: 50_000 });
  await expect.poll(() => properties(page, 'deck_playable')).toMatchObject({ path: 'completed' });
  expect(await properties(page, 'opening_end')).toMatchObject({ outcome: 'completed' });
  await expect(video).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('starship-alexandria-opening'))).toBe('seen');
});

for (const failure of ['blocked', 'failed'] as const) {
  test('first Begin reaches the deck when playback is ' + failure, async ({ page }) => {
    if (failure === 'blocked') {
      await page.addInitScript(() => {
        HTMLVideoElement.prototype.play = () => Promise.reject(new DOMException('denied', 'NotAllowedError'));
      });
    } else {
      await page.route('**/lamplight/film/*.{mp4,webm}', (route) =>
        route.fulfill({ status: 200, body: 'invalid video', contentType: 'video/mp4' }));
    }
    await page.goto('/');
    await begin(page).click();
    await expect(game(page)).toBeFocused();
    await expect.poll(() => properties(page, 'deck_playable')).toMatchObject({ path: 'failed' });
    expect(await properties(page, 'opening_start')).toMatchObject({ outcome: failure });
    expect(await properties(page, 'opening_end')).toMatchObject({ outcome: 'failed' });
    expect(await names(page)).not.toContain('first_landing');
    expect(await page.evaluate(() => localStorage.getItem('starship-alexandria-opening'))).toBeNull();
  });
}

test('a narrow desktop keeps keyboard play, dismissible guidance and late Skip', async ({ page }) => {
  await page.setViewportSize({ width: 512, height: 384 });
  await page.goto('/');
  await begin(page).click();
  await expect.poll(() => properties(page, 'opening_start')).toMatchObject({ outcome: 'playing' });
  await skip(page).click();
  await expect(game(page)).toBeFocused();
  const dismiss = page.getByRole('button', { name: 'Dismiss tip' });
  await expect(dismiss).toBeInViewport({ ratio: 1 });
  await dismiss.press('Space');
  await expect(game(page)).toBeFocused();
  await page.getByRole('button', { name: /New expedition/ }).click();
  const picker = page.getByRole('dialog', { name: /Choose the next/ });
  await expect(picker).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(picker).toBeHidden();
  await expect(dismiss).toHaveCount(0);
  expect(await names(page)).not.toContain('first_landing');
  expect(await names(page)).not.toContain('phone_preview');
});

test.describe('phone introduction', () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test('copies only the public URL and starts playback on request without loading the world', async ({ page }) => {
    const paths: string[] = [];
    page.on('request', (req) => paths.push(new URL(req.url()).pathname));
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: {
        writeText: async (text: string) => { document.documentElement.dataset.copied = text; },
      } });
    });
    await page.goto('/?seed=something-private#section');
    const play = page.getByRole('button', { name: /Play opening film/ });
    const copy = page.getByRole('button', { name: /Copy game link/ });
    await expect(play).toBeVisible();
    await expectAxeClean(page, 'phone invitation');
    await page.keyboard.press('Tab');
    await expect(play).toBeFocused();
    expect(paths.some((p) => p.startsWith('/lamplight/film/'))).toBe(false);
    await play.tap();
    await expect.poll(() => names(page)).toContain('phone_film_played');
    await page.getByRole('button', { name: 'Pause film' }).tap();
    await page.getByRole('button', { name: 'Resume film' }).tap();
    await skip(page).tap();
    await expect(play).toBeFocused();
    await page.setViewportSize({ width: 844, height: 390 });
    await copy.tap();
    await copy.tap();
    await expect(page.getByRole('status')).toHaveText('Game link copied.');
    await expect(page.locator('html')).toHaveAttribute('data-copied', link);
    await expect(page.locator('canvas,video')).toHaveCount(0);
    expect(paths.filter((p) => /^\/(content|audio|assets|lamplight\/(ship|cast|ruins|objects))\//.test(p))).toEqual([]);
    expect(await names(page)).toEqual(['phone_preview', 'phone_film_played', 'phone_link_copied']);
    await page.getByRole('button', { name: /Continue with/ }).tap();
    await begin(page).click();
    await expect(game(page)).toBeFocused();
    await expect.poll(() => properties(page, 'deck_playable')).toMatchObject({ path: 'begin' });
    expect(await properties(page, 'game_ready')).toMatchObject({ path: 'phone_continue' });
    expect(await names(page)).not.toContain('opening_start');
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(game(page)).toBeFocused();
    await page.reload();
    await page.getByRole('button', { name: /Continue with/ }).click();
    await page.getByRole('button', { name: /Resume aboard/ }).click();
    await expect(game(page)).toBeFocused();
  });

  test('denied clipboard and video offer a selectable link and an accessible transcript', async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: {
        writeText: async () => { throw new DOMException('denied', 'NotAllowedError'); },
      } });
      HTMLVideoElement.prototype.play = () => Promise.reject(new DOMException('denied', 'NotAllowedError'));
    });
    await page.goto('/');
    const play = page.getByRole('button', { name: /Play opening film/ });
    await play.tap();
    await expect(page.getByRole('dialog').getByRole('alert')).toContainText('could not play');
    await expect(page.getByRole('region', { name: /transcript/ })).toContainText('ruined library');
    await page.keyboard.press('Escape');
    await expect(play).toBeFocused();
    await page.getByRole('button', { name: /Copy game link/ }).tap();
    const input = page.getByRole('textbox', { name: 'Game link' });
    await expect(input).toHaveValue(link);
    await expect(input).toBeFocused();
    expect(await input.evaluate((el: HTMLInputElement) => el.selectionEnd)).toBe(link.length);
    expect(await names(page)).toEqual(['phone_preview']);
  });
});

test('Enter on the first focused frame records control before the picker opens', async ({ page }) => {
  await page.goto('/');
  await begin(page).click();
  await expect(skip(page)).toBeFocused();
  // A player can issue the first command before another animation frame.
  await game(page).evaluate((controls) => {
    controls.addEventListener('focus', () => queueMicrotask(() => {
      controls.dispatchEvent(new KeyboardEvent('keydown', {
        code: 'Enter', key: 'Enter', bubbles: true, cancelable: true,
      }));
    }), { once: true });
  });
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: /^East Branch Public Library, .*Beam down$/ })).toBeFocused();
  expect((await names(page))?.slice(-2)).toEqual(['deck_playable', 'visit_to_play']);
});
