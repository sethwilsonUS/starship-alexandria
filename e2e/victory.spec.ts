import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import YAML from 'yaml';
import { expect, test } from './fixtures';
import { chooseTheme, interact, launchToShip, moveToEntity, openMissionPicker, planPath, readSnapshot } from './support/game';

// Advance real Phaser frames on a controlled clock, including on software CI runners.
test.use({ launchOptions: { args: ['--disable-webgl'] } });

async function leaveTwoPages(page: Page) {
  // Leave one loose page and one unread page in the safe. Both are recovered through the UI.
  const { books } = YAML.parse(readFileSync('public/content/books.yaml', 'utf8')) as {
    books: { fragments: { id: string }[] }[];
  };
  const ids = books.flatMap(book => book.fragments.map(fragment => fragment.id));
  await page.addInitScript(collectedFragmentIds => {
    localStorage.setItem('starship-alexandria-save', JSON.stringify({
      version: 7,
      state: {
        schemaVersion: 7, collectedFragmentIds, hasSeenHowToPlay: true, hasSeenSurfaceHints: true,
        settings: { narrationEnabled: false, musicEnabled: false, sfxEnabled: false, ambienceEnabled: false },
      },
    }));
  }, ids.slice(0, -2));
}

test('@motion a recovery finishes before the next step and only the last page moves the camera', async ({ page }) => {
  await leaveTwoPages(page);
  await page.clock.install({ time: new Date('2026-01-01T06:00:00Z') });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await launchToShip(page, { seed: 'lamplight-332', returning: true });
  await chooseTheme(page, await openMissionPicker(page), 'scriptorium');
  await moveToEntity(page, 'fragment');
  await interact(page);
  await page.clock.pauseAt(new Date('2026-01-01T07:00:00Z'));

  const world = () => page.evaluate(() => window.__STARSHIP_E2E__!);
  const advance = (ms: number) => page.clock.runFor(ms);
  const press = async (key: string, ms = 400) => {
    await page.keyboard.press(key);
    await advance(ms);
  };
  const walkTo = async (target: 'clue' | 'vault') => {
    const snapshot = await readSnapshot(page);
    const path = target === 'vault'
      ? planPath(snapshot, snapshot.vault!.position, 'adjacent')
      : planPath(snapshot, snapshot.entities.find(e => e.kind === 'clue')!.position);
    await page.locator('#game-controls').focus();
    for (const step of path) await page.keyboard.press(step.key);
    await advance(100);
    expect((await world()).player).toEqual(path.at(-1)?.to);
  };

  await press('Escape');
  expect(await world()).toMatchObject({ motionEnabled: false, inputReady: false, cameraZoom: 1 });
  await advance(1100);
  expect((await world()).inputReady).toBe(true);
  await walkTo('clue');
  await press('e');
  await press('Escape');
  await walkTo('vault');
  await press('e', 700);
  await press('Escape', 100);
  expect(await world()).toMatchObject({ inputReady: false, cameraZoom: 1 });
  await press('e', 1100); // Do not reopen the safe or queue this interaction.
  await expect(page.getByRole('dialog')).toBeHidden();
  await press('e');
  await press('r');
  await expect(page.locator('#area-complete')).toHaveCount(1);

  const snapshot = await readSnapshot(page);
  const [step] = planPath(snapshot, snapshot.extraction);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await press('Escape', 250);
  await press(step.key, 100);
  const rising = await world();
  expect(rising).toMatchObject({ player: snapshot.player, playerMidStep: false, inputReady: false });
  expect(rising.cameraZoom).toBeGreaterThan(1);
  await press('o', 100);
  await expect(page.getByRole('dialog', { name: 'Options' })).toBeVisible();
  const paused = await world();
  await advance(2500);
  expect(await world()).toMatchObject({ inputReady: false, cameraZoom: paused.cameraZoom });
  await press('Escape', 500);
  expect((await world()).cameraZoom).toBeGreaterThan(rising.cameraZoom);
  await press(step.key, 250);
  expect(await world()).toMatchObject({ player: snapshot.player, playerMidStep: false, inputReady: false });
  await advance(2000);
  expect(await world()).toMatchObject({
    player: step.to,
    inputReady: true,
    cameraZoom: 1,
    animatedStepsCompleted: 1,
  });
});

for (const [seed, row] of [['salute-74', 1], ['salute-81', 48]] as const) {
  test(`the raised page and archivist stay clear of the interface on row ${row}`, async ({ page }) => {
    await leaveTwoPages(page);
    await launchToShip(page, { seed, returning: true });
    await chooseTheme(page, await openMissionPicker(page), 'scriptorium');
    await moveToEntity(page, 'fragment');
    expect((await readSnapshot(page)).player.y).toBe(row);
    await expect(page.locator('.interaction-prompt')).toBeVisible();

    for (const width of [620, 512]) {
      await page.setViewportSize({ width, height: 384 });
      await expect.poll(() => page.evaluate(() => {
        const canvas = document.querySelector<HTMLCanvasElement>('#game-container canvas')!;
        const rect = canvas.getBoundingClientRect();
        const scale = rect.height / canvas.height;
        const y = rect.top + window.__STARSHIP_E2E__!.playerScreenY * scale;
        const hud = document.querySelector('.hud')!.getBoundingClientRect();
        const prompt = document.querySelector('.interaction-prompt')!.getBoundingClientRect();
        // Include the raised page (above the hood), boots and contact shadow.
        return Math.min(y - 137 * scale - hud.bottom, prompt.top - y - 42 * scale);
      })).toBeGreaterThan(0);
    }
  });
}
