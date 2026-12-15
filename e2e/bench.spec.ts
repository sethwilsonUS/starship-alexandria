import { readFileSync } from 'node:fs';
import YAML from 'yaml';
import { expect, test } from './fixtures';
import { expectAxeClean, launchToShip } from './support/game';

const { artifacts } = YAML.parse(readFileSync('public/content/artifacts.yaml', 'utf8')) as {
  artifacts: { id: string; name: string }[];
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    (collectedArtifacts) => {
      localStorage.setItem(
        'starship-alexandria-save',
        JSON.stringify({
          version: 6,
          state: {
            schemaVersion: 6,
            collectedFragmentIds: [],
            exploration: {
              visitedMaps: [],
              discoveredNPCs: [],
              readJournals: [],
              totalFragmentsFound: 0,
              collectedArtifacts,
            },
            hasSeenWelcome: true,
            settings: { narrationEnabled: false },
          },
        }),
      );
    },
    artifacts.map((item) => item.id),
  );
});

test('saved Curiosities open on demand, keep the old catalog and return focus', async ({ page }) => {
  const requested: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/fifth/bench/')) requested.push(request.url());
  });
  await launchToShip(page, { returning: true });
  await page.keyboard.press('l');
  await page.getByRole('tab', { name: /Curiosities/ }).press('Enter');
  await expect(page.getByRole('button', { name: /^Examine / })).toHaveCount(8);
  expect(requested).toEqual([]);
  const panel = page.locator('#curiosities-panel');
  for (const { id, name } of artifacts) {
    const examine = page.getByRole('button', { name: 'Examine ' + name });
    await examine.press('Enter');
    await expect(panel.getByRole('heading', { name })).toBeVisible();
    await expect(panel).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(panel.getByRole('button', { name: 'Front' })).toBeFocused();
    const image = panel.locator('img');
    const check = async (face: string) => {
      const path = '/fifth/bench/' + id.slice('artifact-'.length) + '-' + face + '.webp';
      await expect(image).toHaveJSProperty('src', new URL(path, page.url()).href);
      await image.evaluate((img: HTMLImageElement) => img.decode());
    };
    await check('front');
    if (id === 'artifact-locket') {
      await panel.getByRole('button', { name: 'Open locket' }).press('Enter');
      await check('open');
      await expectAxeClean(page, 'Kit’s bench');
    }
    if (id === 'artifact-music-box') {
      await panel.getByRole('button', { name: /Turn the key/ }).press('Enter');
      await expect(panel.getByRole('status')).toContainText('B-flat');
    }
    if (id === 'artifact-pocket-watch') await expect(panel.getByRole('status')).toContainText('3:47');
    await panel.getByRole('button', { name: 'Reverse' }).press('Enter');
    await check('reverse');
    if (id === 'artifact-locket')
      await expect(panel.getByRole('status')).toContainText('Until the stars go out.');
    await page.keyboard.press('Escape');
    await expect(examine).toBeFocused();
  }
  expect(requested.some((url) => /\.(mp4|webm)$/.test(url))).toBe(false);
  await page.keyboard.press('Escape');
  await expect(page.locator('#game-controls')).toBeFocused();
});

test('@motion the music box stops on return to the catalog', async ({ page }) => {
  await launchToShip(page, { returning: true });
  await page.keyboard.press('l');
  await page.getByRole('tab', { name: /Curiosities/ }).click();
  const examine = page.getByRole('button', { name: 'Examine Music Box' });
  await examine.click();
  await page.getByRole('button', { name: /Turn the key/ }).click();
  const movie = page.locator('#curiosities-panel video');
  await expect.poll(() => movie.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0);
  await page.getByRole('button', { name: /Back to Curiosities/ }).click();
  await expect(movie).toHaveCount(0);
  await expect(examine).toBeFocused();
});
