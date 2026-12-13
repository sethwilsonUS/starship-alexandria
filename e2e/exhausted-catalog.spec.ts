import { SHIP_BAY_SIZE, SHIP_WALK } from '../src/game/lamplight/ship';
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
// screenshot, motion and standard expedition projects still cover WebGL.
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
  for (const viewport of [{ width: 512, height: 384 }, { width: 320, height: 560 }, { width: 390, height: 690 }]) {
    await page.setViewportSize(viewport);
    await expect.poll(async () => {
      const canvas = await page.locator('#game-container canvas').boundingBox();
      const dock = await deck.boundingBox();
      if (!canvas || !dock || canvas.width > viewport.width || canvas.width < viewport.width - 4) return -1;
      return dock.y - (canvas.y + canvas.height * SHIP_WALK.bottom / 864);
    }).toBeGreaterThan(0);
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
  const newExpedition = library.getByRole('button', { name: 'Begin another expedition to Earth' });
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
  await moveToPoint(page, snapshot.vault.position, 'adjacent');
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
