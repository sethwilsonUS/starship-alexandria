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
  const watch = page.getByRole('button', { name: /Play opening with still image/ });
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
    // The first focus on the guide heading must leave both choices in view
    // when the title and the instructions stack at 200% browser zoom.
    await page.setViewportSize({ width: 512, height: 384 });
    await page.goto('/?seed=third-light');
    await expect(page.getByRole('heading', { name: 'How to Play', level: 1 })).toBeFocused();
    const watch = page.getByRole('button', { name: /Play opening with still image/ });
    await expect(page.getByRole('button', { name: 'Begin recovery mission' })).toBeInViewport({ ratio: 1 });
    await expect(watch).toBeInViewport({ ratio: 1 });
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
}) => {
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
  const watch = page.getByRole('button', { name: /Play opening with still image/ });
  try {
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(resume).toBeDisabled();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Play ship hum' })).toBeFocused();
    await page.keyboard.press('Shift+Tab');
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
  await page.keyboard.press('Tab');
  await expect(resume).toBeFocused();
});
