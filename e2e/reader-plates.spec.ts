import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, navigationTest as test } from './fixtures';
import { expectAxeClean, launchToShip } from './support/game';

const plates = [
  ['dickinson-hope', 'Hope', 'dickinson/hope.txt', '12242', /branch against a gust/],
  ['secret-garden-key', 'A Buried Key', 'secret-garden/key.txt', '17396', /rusty ring/],
  ['willows-spring', 'Bother Spring-Cleaning', 'willows/spring.txt', '289', /wake ripples/],
] as const;

async function openReader(page: Page, fragment: string, label: string) {
  await page.addInitScript((id) => {
    localStorage.setItem('starship-alexandria-save', JSON.stringify({
      version: 7, state: {
        schemaVersion: 7,
        collectedFragmentIds: [id],
        hasSeenHowToPlay: true,
        settings: { narrationEnabled: false, musicEnabled: false, sfxEnabled: false, ambienceEnabled: false },
      },
    }));
  }, fragment);
  await launchToShip(page, { returning: true });
  await page.keyboard.press('l');
  await page.getByRole('combobox', { name: 'Filter books' }).selectOption('recovered');
  await page.getByRole('button', { name: 'Read ' + label, exact: true }).press('Enter');
  await expect(page.getByRole('button', { name: 'Close reading view' })).toBeFocused();
}

test('Frankenstein reflows at the reader’s width and at double text size', async ({ page }) => {
  await openReader(page, 'frankenstein-chapter-4', 'Dangerous Knowledge (Chapter IV)');
  const dialog = page.getByRole('dialog');
  const body = dialog.getByRole('region');
  const passage = body.locator('p').filter({ hasText: 'I see by your eagerness' });
  const source = readFileSync('public/content/texts/frankenstein/chapter-4-dangerous-knowledge.txt', 'utf8');
  const prose = source.trim().replace(/\s+/g, ' ');
  expect((await passage.textContent())?.trim()).toBe(prose);
  const height = await passage.evaluate(el => el.clientHeight);
  await page.setViewportSize({ width: 512, height: 384 });
  for (let step = 0; step < 4; step++) {
    await dialog.getByRole('button', { name: 'Increase reading text size' }).press('Enter');
  }
  await expect(dialog.getByText('200%')).toBeVisible();
  await expect.poll(() => passage.evaluate(el => el.clientHeight)).toBeGreaterThan(height);
  expect(await body.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  expect((await passage.textContent())?.trim()).toBe(prose);
});

for (const [id, label, file, ebook, description] of plates) {
  test(id + ' keeps the passage steady during keyboard replay at double zoom', async ({ page }) => {
    const loaded: string[] = [];
    page.on('request', request => {
      if (request.url().includes('/fifth/reader/')) loaded.push(request.url());
    });
    await openReader(page, id, label);
    const dialog = page.getByRole('dialog');
    const body = dialog.getByRole('region');
    const illustration = dialog.locator('header img');
    const play = dialog.getByRole('button', { name: 'Play illustration', exact: true });
    await expect(play).toHaveAccessibleDescription(description);
    await expect(illustration).toHaveAttribute('src', /\/lamplight\/plates\//);
    expect(loaded).toHaveLength(0);

    // 1024 × 768 with a 200% browser scale, plus the reader's own 200% type.
    await page.setViewportSize({ width: 512, height: 384 });
    for (let i = 0; i < 4; i++) {
      await dialog.getByRole('button', { name: 'Increase reading text size' }).press('Enter');
    }
    await expect(dialog.getByText('200%')).toBeVisible();
    await body.press('Home');
    await page.keyboard.press('Tab');
    await expect(play).toBeFocused();
    await page.evaluate(() => document.fonts.ready);
    const position = () => body.evaluate(el => ({
      top: el.scrollTop,
      label: document.getElementById('fragment-label')?.getBoundingClientRect().top,
      fits: el.scrollWidth <= el.clientWidth,
    }));
    const before = await position();
    expect(before.fits).toBe(true);
    await page.keyboard.press('Enter');
    await expect(illustration).toHaveAttribute('src', /^blob:/);
    const first = await illustration.evaluate((image: HTMLImageElement) => image.src);
    const again = dialog.getByRole('button', { name: 'Replay illustration' });
    await expect(again).toBeFocused();
    await page.keyboard.press('Space');
    await expect(illustration).not.toHaveAttribute('src', first);
    await expect(illustration).toHaveAttribute('src', /^blob:/);
    await expect(illustration).toHaveJSProperty('complete', true);
    await expect(again).toBeFocused();
    expect(await position()).toEqual(before);
    if (id === 'dickinson-hope') {
      const replayed = await illustration.evaluate((image: HTMLImageElement) => image.src);
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      // Replay already has focus. Wait for automatic playback to start so
      // Chromium cannot coalesce the two motion preference changes.
      await expect(illustration).not.toHaveAttribute('src', replayed);
      await expect(illustration).toHaveAttribute('src', /^blob:/);
      await expect(again).toBeFocused();
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await expect(play).toBeFocused();
      await expect(illustration).toHaveAttribute('src', /\/lamplight\/plates\//);
      expect(await position()).toEqual(before);
    }
    await body.press('End');
    const source = dialog.getByRole('link', { name: /Project Gutenberg/ });
    await expect(source).toHaveAttribute('href', 'https://www.gutenberg.org/ebooks/' + ebook);
    await expect(source).toBeInViewport();
    const text = readFileSync('public/content/texts/' + file, 'utf8');
    for (const paragraph of text.split('\n\n')) {
      expect(await body.getByText(paragraph, { exact: true }).textContent()).toBe(paragraph);
    }
    await body.press('Home');
    if (id === 'dickinson-hope') await expectAxeClean(page, 'double-sized Hope');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: 'Read ' + label, exact: true })).toBeFocused();
  });
}

test('@motion a reader without its animation still has the original plate and description', async ({ page }) => {
  await page.route('**/fifth/reader/*.svg', route => route.fulfill({ status: 200, body: '', contentType: 'image/svg+xml' }));
  const fetched = page.waitForResponse('**/fifth/reader/*.svg');
  await openReader(page, 'dickinson-hope', 'Hope');
  await fetched;
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: 'Replay illustration' })).toHaveAccessibleDescription(/gust/);
  const art = dialog.locator('header img');
  await expect(art).toHaveAttribute('src', /\/lamplight\/plates\/dickinson\.svg$/);
  await expect.poll(() => art.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
});

test('@motion the boat can pass again while the last lines stay in view', async ({ page }) => {
  await openReader(page, 'willows-spring', 'Bother Spring-Cleaning');
  const dialog = page.getByRole('dialog');
  const body = dialog.getByRole('region');
  const art = dialog.locator('header img');
  const replay = dialog.getByRole('button', { name: 'Replay illustration' });
  await expect(art).toHaveAttribute('src', /^blob:/);
  const original = await art.evaluate((image: HTMLImageElement) => image.src);
  await page.evaluate(() => document.fonts.ready);
  await body.press('End');
  const offset = await body.evaluate(el => el.scrollTop);
  expect(offset).toBeGreaterThan(0);
  await page.keyboard.press('Tab');
  await expect(replay).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(art).not.toHaveAttribute('src', original);
  await expect(art).toHaveJSProperty('complete', true);
  expect(await body.evaluate(el => el.scrollTop)).toBe(offset);
  await expect(dialog.getByRole('link', { name: /Project Gutenberg/ })).toBeInViewport();
});
