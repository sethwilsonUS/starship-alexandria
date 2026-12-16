import { expect, test } from './fixtures';
import { expectAxeClean, launchToShip } from './support/game';

test('@cross-browser optional replay is captioned, still in reduced motion and keyboard skippable', async ({
  page,
}) => {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/lamplight/film/')) requests.push(request.url());
  });
  await page.goto('/?seed=first-light');
  await expect(page.getByRole('dialog').getByRole('status')).toContainText('Archive synchronized');
  expect(requests).toEqual([]);
  const watch = page.getByRole('button', { name: /Play opening · 24 s with still image/ });
  await watch.focus();
  await page.keyboard.press('Enter');
  const film = page.getByRole('dialog', { name: 'Keep That Light On' });
  const video = film.locator('video');
  await expect(film.getByRole('button', { name: /Skip film/ })).toBeFocused();
  await expect.poll(() => video.evaluate((el: HTMLVideoElement) => el.currentTime)).toBeGreaterThan(0);
  await expect(video).toHaveAttribute('aria-hidden', 'true');
  await expect(video).toHaveCSS('opacity', '0');
  const still = await video.screenshot();
  await film.getByRole('button', { name: 'Pause film' }).press('Space');
  await expect.poll(() => video.evaluate((el: HTMLVideoElement) => el.paused)).toBe(true);
  const resumeFilm = film.getByRole('button', { name: 'Resume film' });
  await expect(resumeFilm).toBeFocused();
  await page.keyboard.press('Space');
  await expect.poll(() => video.evaluate((el: HTMLVideoElement) => !el.paused)).toBe(true);
  await expect(film.getByRole('button', { name: 'Pause film' })).toBeFocused();
  await page.keyboard.press('Space');
  await expect(resumeFilm).toBeFocused();
  await video.evaluate((el: HTMLVideoElement) => {
    el.currentTime = 9.2;
  });
  await expect(film).toContainText('There are pages all over the floor.');
  expect((await video.screenshot()).equals(still)).toBe(true);
  await film.getByRole('button', { name: 'Show motion' }).press('Enter');
  await expect(video).toBeVisible();
  await expect(video).toHaveCSS('opacity', '1');
  await expect(video).toHaveAttribute('aria-hidden', 'false');
  await expectAxeClean(page, 'opening film');
  // Interrupt a pending play, then resume before the first rejection arrives.
  await film.getByRole('button', { name: 'Resume film' }).evaluate((node: HTMLButtonElement) => {
    node.click();
    node.click();
    node.click();
  });
  await expect(film.getByRole('button', { name: 'Pause film' })).toBeVisible();
  await expect(film.getByRole('alert')).toHaveCount(0);
  await expect.poll(() => video.evaluate((el: HTMLVideoElement) => el.currentTime)).toBeGreaterThan(9.2);
  await page.keyboard.press('Escape');
  await expect(watch).toBeFocused();
  await expect(page.locator('video')).toHaveCount(0);
  await page.getByRole('button', { name: 'Begin recovery mission' }).click();
  await expect(page.locator('#game-controls')).toBeFocused();
});

test('@cross-browser the optional desktop trailer leaves the short first opening intact', async ({ page }) => {
  await page.goto('/');
  const begin = page.getByRole('button', { name: 'Begin recovery mission' });
  const watch = page.getByRole('button', { name: 'Watch trailer · 2:04' });
  await expect(begin).toBeEnabled();
  await watch.press('Enter');
  const trailer = page.getByRole('dialog', { name: 'Starship Alexandria trailer' });
  await expect(trailer.getByRole('button', { name: /Skip film/ })).toBeFocused();
  const video = trailer.locator('video');
  await expect.poll(() => video.evaluate((el: HTMLVideoElement) => el.currentTime)).toBeGreaterThan(0);
  expect(await video.evaluate((el: HTMLVideoElement) => el.duration)).toBeCloseTo(124, 1);
  await page.keyboard.press('Escape');
  await expect(watch).toBeFocused();
  await expect(page.locator('video')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('starship-alexandria-opening'))).toBeNull();
  expect(await page.evaluate(() => window.__launchEvents?.map((event) => event.name)))
    .toEqual(['game_load_started', 'game_ready']);

  await begin.press('Enter');
  const opening = page.getByRole('dialog', { name: 'Keep That Light On' });
  await expect(opening.getByRole('button', { name: /Skip film/ })).toBeFocused();
  await expect.poll(() => opening.locator('video').evaluate((el: HTMLVideoElement) => el.duration))
    .toBeCloseTo(24.2, 1);
  await page.keyboard.press('Enter');
  await expect(page.locator('#game-controls')).toBeFocused();
});

test('a large desktop requests one 1080p trailer and keeps it through resize', async ({ page }) => {
  const streams = new Set<string>();
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (/^\/lamplight\/film\/.*\.(webm|mp4)$/.test(path)) streams.add(path);
  });
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('/');
  const watch = page.getByRole('button', { name: 'Watch trailer · 2:04' });
  await expect(watch).toBeVisible();
  expect(streams.size).toBe(0);
  await watch.click();
  const video = page.locator('video');
  await expect.poll(() => video.evaluate((el: HTMLVideoElement) => el.videoHeight)).toBe(1080);
  await page.setViewportSize({ width: 1024, height: 768 });
  await video.evaluate((el: HTMLVideoElement) => { el.currentTime = el.duration - 0.5; });
  await expect(watch).toBeFocused();
  expect([...streams]).toEqual(['/lamplight/film/trailer-1080.webm']);
  expect(await page.evaluate(() => localStorage.getItem('starship-alexandria-opening'))).toBeNull();
});

test('@motion the film plays once and returns focus without launching a mission', async ({ page }) => {
  await page.goto('/?seed=second-light');
  const watch = page.getByRole('button', { name: /Watch opening film/ });
  await watch.click();
  const video = page.locator('video');
  await expect(video).toBeVisible();
  await expect.poll(() => video.evaluate((el: HTMLVideoElement) => el.currentTime)).toBeGreaterThan(0);
  await video.evaluate((el: HTMLVideoElement) => {
    el.currentTime = el.duration - 0.2;
  });
  await expect(watch).toBeFocused();
  await expect(page.getByRole('button', { name: 'Begin recovery mission' })).toBeEnabled();
  // Phaser rests behind the title and film. After boarding the deck must
  // accept held movement, including a resize while the player was away.
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.getByRole('button', { name: 'Begin recovery mission' }).click();
  await expect(page.locator('#game-controls')).toBeFocused();
  await page.keyboard.down('a');
  await expect(page.getByRole('region', { name: 'Library Collection' })).toContainText('Reading desk');
  await page.keyboard.up('a');
  await expect(page.locator('#game-container canvas')).toHaveAttribute('width', '1536');
});

test('@cross-browser a film delivery error leaves both the transcript and mission available', async ({
  page,
}) => {
  let deliver!: () => void;
  const pending = new Promise<void>((resolve) => {
    deliver = resolve;
  });
  await page.route('**/lamplight/film/*.{mp4,webm}', async (route) => {
    await pending;
    await route.fulfill({ status: 200, body: 'invalid video', contentType: 'video/mp4' });
  });
  try {
    // The first focus on the guide heading must leave the launch choices in view
    // when the title and the instructions stack at 200% browser zoom.
    await page.setViewportSize({ width: 512, height: 384 });
    await page.goto('/?seed=third-light');
    await expect(page.getByRole('heading', { name: 'How to Play', level: 1 })).toBeFocused();
    const watch = page.getByRole('button', { name: /Play opening · 24 s with still image/ });
    await expect(page.getByRole('button', { name: 'Begin recovery mission' })).toBeInViewport({ ratio: 1 });
    await expect(watch).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('button', { name: 'Watch trailer · 2:04' })).toBeInViewport({ ratio: 1 });
    await watch.click();
    await page.getByRole('button', { name: /Show motion/ }).focus();
  } finally {
    deliver();
  }
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('The film could not play');
  await expect(page.getByRole('region', { name: 'Radio call transcript' })).toContainText(
    'Keep that light on',
  );
  await expect(page.getByRole('button', { name: /Return to title/ })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByText(/There are pages all over the floor/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Begin recovery mission' })).toBeEnabled();
});

test('@cross-browser Watch and the transcript work before Resume and captions are available', async ({
  page,
  browserName,
}) => {
  // macOS WebKit uses Option-Tab for native navigation between buttons.
  const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
  await launchToShip(page, { seed: 'quiet-light' });
  let finishSync!: () => void;
  const pending = new Promise<void>((resolve) => {
    finishSync = resolve;
  });
  await page.route('**/content/gameloop.yaml', async (route) => {
    await pending;
    await route.continue();
  });
  await page.route('**/lamplight/film/opening.vtt', (route) =>
    route.fulfill({ status: 200, body: 'WEBVTT\n\n', contentType: 'text/vtt' }),
  );
  const resume = page.getByRole('button', { name: 'Resume aboard Alexandria' });
  const watch = page.getByRole('button', { name: /Play opening · 24 s with still image/ });
  const trailer = page.getByRole('button', { name: 'Watch trailer · 2:04' });
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(resume).toBeDisabled();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Play ship hum' })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(trailer).toBeFocused();
    await page.keyboard.press(`Shift+${tab}`);
    await expect(watch).toBeFocused();
    await page.keyboard.press('Enter');
    const film = page.getByRole('dialog', { name: 'Keep That Light On' });
    await expect(film.getByRole('status')).toContainText('Timed captions are unavailable');
    await expect(film.getByRole('region', { name: 'Radio call transcript' })).toContainText(
      'Keep that light on',
    );
    await expect
      .poll(() => film.locator('video').evaluate((el: HTMLVideoElement) => el.currentTime))
      .toBeGreaterThan(0);
    await film.getByRole('button', { name: 'Pause film' }).click();
    await expect(film.getByRole('button', { name: 'Resume film' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(watch).toBeFocused();
    await expect(resume).toBeDisabled();
  } finally {
    finishSync();
  }
  await expect(resume).toBeEnabled();
  await expect(watch).toBeFocused();
  await page.keyboard.press(tab);
  await expect(trailer).toBeFocused();
  await page.keyboard.press('Tab');
  const graphics = page.getByRole('combobox', { name: 'Graphics' });
  if (await graphics.isVisible()) {
    await expect(graphics).toBeFocused();
    await page.keyboard.press('Tab');
  }
  await expect(resume).toBeFocused();
});
