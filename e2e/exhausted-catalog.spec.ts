import { deckCenterY, interiorZoom, SHIP_BAY_SIZE, SHIP_WALK } from '../src/game/lamplight/ship';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import YAML from 'yaml';
import { test, expect } from './fixtures';
import {
  chooseTheme,
  expectInteractionPrompt,
  interact,
  launchToShip,
  moveToEntity,
  moveToPoint,
  readSnapshot,
} from './support/game';

// Exercise the real Canvas fallback with a fully populated ship. The
// screenshot and motion projects still cover WebGL.
test.use({ launchOptions: { args: ['--disable-webgl'] } });

interface BooksYaml {
  books: Array<{ fragments: Array<{ id: string }> }>;
}

const catalog = YAML.parse(
  readFileSync(resolve(process.cwd(), 'public/content/books.yaml'), 'utf8'),
) as BooksYaml;
const allFragmentIds = catalog.books.flatMap((book) => book.fragments.map((fragment) => fragment.id));
// A returning archivist found Chaucer last, after filling several bays.
const oldShelf = allFragmentIds.filter((id) => id !== 'canterbury-millers-tale');

test.beforeEach(async ({ page }) => {
  await page.addInitScript(
    (fragmentIds) => {
      localStorage.setItem(
        'starship-alexandria-save',
        JSON.stringify({
          version: 6,
          state: {
            schemaVersion: 6,
            player: {
              id: 'complete-archivist',
              name: 'Complete Archivist',
            },
            collectedFragmentIds: fragmentIds,
            exploration: {
              visitedMaps: [],
              discoveredNPCs: [],
              readJournals: [],
              totalFragmentsFound: fragmentIds.length,
              collectedArtifacts: [],
            },
            hasSeenWelcome: true,
            settings: {
              narrationEnabled: false,
              sfxEnabled: false,
              ambienceEnabled: false,
              masterVolume: 0.7,
              motionPreference: 'reduce',
            },
            previousThemeId: null,
          },
        }),
      );
    },
    [...oldShelf, 'canterbury-millers-tale'],
  );
});

test('the completed archive keeps Stop walk in reach and restores focus on cancel and arrival', async ({ page }) => {
  await page.setViewportSize({ width: 512, height: 384 });
  await launchToShip(page, { returning: true });
  const controls = page.locator('#game-controls');
  const deck = page.locator('#deck-panel');
  const walk = async (name: string) => {
    await page.keyboard.press('m');
    await page.getByRole('button', { name: 'Walk to ' + name }).press('Enter');
  };
  await walk('Reading desk');
  await expect(deck.getByRole('button', { name: /Reading desk/ })).toBeVisible();
  const cancel = deck.getByRole('button', { name: 'Stop walk', exact: true });
  await walk('Transporter');
  await expect(cancel).toBeInViewport();
  await cancel.press('Escape');
  await expect(cancel).toHaveCount(0);
  await expect(controls).toBeFocused();
  await walk('Transporter');
  await cancel.focus();
  await expect(deck.getByRole('button', { name: /Transporter/ })).toBeVisible();
  await expect(controls).toBeFocused();
});

test('the completed archive describes its galleries and keeps the walk clear at 200% zoom', async ({ page }) => {
  // A 1024 × 768 desktop at double zoom has a 512 × 384 CSS viewport.
  await page.setViewportSize({ width: 512, height: 384 });
  await launchToShip(page, { returning: true });
  const deck = page.getByRole('region', { name: 'Library Collection' });
  await expect(deck.getByRole('tab', { name: 'Deck' })).toHaveAccessibleDescription(/Dome of the Index/);
  await expect(deck.getByRole('button', { name: /Epilogue/ })).toBeVisible();
  await expect(deck.getByRole('combobox', { name: 'Shelf on display' })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  // On a narrow screen the shelf picker and epilogue wrap onto a second row.
  for (const viewport of [
    { width: 512, height: 384 },
    { width: 320, height: 256 },
    { width: 460, height: 320 },
    { width: 320, height: 560 },
    { width: 390, height: 690 },
    { width: 480, height: 320 },
    { width: 2560, height: 720 },
  ]) {
    await page.setViewportSize(viewport);
    await expect.poll(async () => {
      const canvas = await page.locator('#game-container canvas').evaluate((element: HTMLCanvasElement) => {
        const { y, width, height } = element.getBoundingClientRect();
        return { y, width, height, buffer: element.height, bufferWidth: element.width };
      });
      const dock = await deck.boundingBox();
      if (!dock || canvas.width > viewport.width || canvas.width < viewport.width - 4) return -1;
      const cameraHeight = canvas.buffer / interiorZoom(canvas.bufferWidth, canvas.buffer, 1, canvas.height);
      const center = deckCenterY(cameraHeight, SHIP_WALK.bottom, canvas.height, true);
      const feet = 0.5 + (SHIP_WALK.bottom - center) / cameraHeight;
      return dock.y - (canvas.y + canvas.height * feet);
    }).toBeGreaterThan(0);
  }

  // The station hint used to float over the player on a 32:9 display
  // at double zoom. It should now share a row with the Epilogue button.
  await page.setViewportSize({ width: 1920, height: 540 });
  await page.locator('#game-controls').focus();
  await page.keyboard.down('w');
  const hint = deck.getByRole('status').filter({ hasText: 'Central shelves' });
  await expect(hint).toBeVisible();
  await page.keyboard.up('w');
  for (const viewport of [
    { width: 1920, height: 540 },
    { width: 2560, height: 720 },
  ]) {
    await page.setViewportSize(viewport);
    await expect.poll(async () => {
      const dock = await deck.boundingBox();
      const prompt = await hint.boundingBox();
      return dock && prompt ? prompt.y - dock.y : -1;
    }).toBeGreaterThanOrEqual(0);
  }
});

test('an exhausted catalog still allows expeditions and grants the vault lore reward', async ({ page }) => {
  if (process.env.CI) test.setTimeout(300_000);
  const bay = Math.floor(oldShelf.length / SHIP_BAY_SIZE);
  // A compact clue-to-vault route leaves room for the dialogue on software rendering.
  await launchToShip(page, { seed: 'lamplight-332', returning: true });
  await expect
    .poll(() =>
      page
        .locator('#game-container canvas')
        .evaluate((canvas: HTMLCanvasElement) => Boolean(canvas.getContext('2d'))),
    )
    .toBe(true);
  const library = page.getByRole('region', { name: 'Library Collection' });
  await expect(library).toContainText('Mission Complete');
  await expect(library.getByRole('combobox', { name: 'Shelf on display' })).toHaveValue(String(bay));
  await page.keyboard.press('l');
  const archive = page.getByRole('dialog', { name: /Alexandria Archives/ });
  await expect(archive.getByRole('button', { name: /Read The Miller’s Tale/ })).toHaveAccessibleDescription(
    `Shelf ${bay + 1} · Volume ${(oldShelf.length % SHIP_BAY_SIZE) + 1}`,
  );
  await page.keyboard.press('Escape');
  await expect(archive).toBeHidden();
  const newExpedition = library.getByRole('button', { name: 'New expedition. Enter to revisit Earth.', exact: true });
  await expect(newExpedition).toBeVisible();
  await newExpedition.focus();
  await page.keyboard.press('Enter');

  const picker = page.getByRole('dialog', { name: 'Choose the next recovery site' });
  await expect(picker).toBeVisible();
  await chooseTheme(page, picker, 'scriptorium');

  await moveToEntity(page, 'clue');
  await expectInteractionPrompt(page, /catalog card/i);
  const clue = await interact(page);
  await expect(clue).toContainText(/figures|catalog/i);
  await clue.getByRole('button', { name: 'Close dialogue' }).click();

  const snapshot = await readSnapshot(page);
  await moveToPoint(page, snapshot.vault!.position, 'adjacent');
  await expectInteractionPrompt(page, /Archive Safe/i);
  const vault = await interact(page);
  await expect(vault).toContainText(/archive dials|misfiled card/i);
  await advanceDialogueUntil(vault, /complete catalogue|leave room for what comes next/i);
  await expect(vault).toContainText(/complete catalogue|leave room for what comes next/i);
});

async function advanceDialogueUntil(
  dialog: import('@playwright/test').Locator,
  target: RegExp,
): Promise<void> {
  const text = dialog.locator('#dialogue-text');
  for (let line = 0; line < 6; line += 1) {
    const before = (await text.textContent()) ?? '';
    if (target.test(before)) return;
    await expect
      .poll(
        async () => {
          const current = (await text.textContent()) ?? '';
          if (current && current !== before) return true;
          if (!current) return false;
          const advance = dialog.getByRole('button', { name: /Continue|Show full line/ });
          if (await advance.isVisible()) await advance.press('Enter');
          return false;
        },
        {
          timeout: 20_000,
          intervals: [50, 100],
          message: 'Dialogue did not advance to the exhausted-catalog lore reward',
        },
      )
      .toBe(true);
  }
  throw new Error('Exhausted-catalog lore reward never appeared in the vault dialogue');
}

test('Felix knows the latest recovery and returns focus to the selected book', async ({ page }) => {
  await launchToShip(page, { returning: true });
  await page.keyboard.press('l');
  const archive = page.getByRole('dialog', { name: 'The Alexandria Archives' });
  await expect(archive.locator('#archive-work-title')).toHaveText('The Canterbury Tales');
  const ask = archive.getByRole('button', { name: 'Ask Felix about this book' });
  await ask.click();
  const story = page.getByRole('dialog');
  await expect(story).toContainText('Felix Moss');
  await expect(story).toContainText('Chaucer');
  await expect(story.getByRole('button', { name: 'Play narration' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(ask).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#game-controls')).toBeFocused();
});
