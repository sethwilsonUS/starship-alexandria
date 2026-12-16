import { test, expect } from './fixtures';
import {
  chooseTheme,
  expectInteractionPrompt,
  launchToShip,
  moveToEntity,
  openMissionPicker,
  reportAdapter,
} from './support/game';

test('@visual launch, ship, and destination registry remain visually stable', async ({ page }) => {
  await reportAdapter(page, 'Desktop GPU');
  await page.goto('/?seed=visual-shell');
  const gate = page.getByRole('dialog', { name: 'How to Play' });
  await expect(gate.getByRole('status')).toContainText('Archive synchronized');
  await expect(gate.getByRole('combobox', { name: 'Graphics' })).toHaveValue('standard');
  await expect(page).toHaveScreenshot('launch-gate.png', { fullPage: true });

  const desktopViewport = page.viewportSize();
  if (!desktopViewport) throw new Error('Visual project must define a viewport');
  await page.setViewportSize({
    width: Math.floor(desktopViewport.width / 2),
    height: Math.floor(desktopViewport.height / 2),
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const playNarration = gate.getByRole('button', { name: 'Play narrated guide' });
  await playNarration.scrollIntoViewIfNeeded();
  await expect(playNarration).toBeInViewport();
  await playNarration.focus();
  await expect(playNarration).toBeFocused();
  const beginMission = gate.getByRole('button', { name: 'Begin recovery mission' });
  await beginMission.scrollIntoViewIfNeeded();
  await expect(beginMission).toBeInViewport();
  await page.setViewportSize(desktopViewport);

  await beginMission.click();
  await page.getByRole('button', { name: /Skip film/ }).click();
  // Phaser fits the canvas on its next scale update after restoring the desktop viewport.
  await expect
    .poll(() =>
      page.locator('#game-container canvas').evaluate((canvas) => {
        const parent = canvas.parentElement!.getBoundingClientRect();
        const rect = canvas.getBoundingClientRect();
        return Math.max(
          Math.abs(parent.width - rect.width), Math.abs(parent.height - rect.height),
          Math.abs(parent.x - rect.x), Math.abs(parent.y - rect.y),
        );
      }),
    )
    .toBeLessThan(3);
  await expect(page).toHaveScreenshot('ship.png', { fullPage: true });

  await page.getByRole('button', { name: 'Options' }).click();
  const settings = page.getByRole('dialog', { name: 'Options' });
  await expect(settings).toBeVisible();
  await expect(page).toHaveScreenshot('settings.png', { fullPage: true });
  await page.setViewportSize({
    width: Math.floor(desktopViewport.width / 2),
    height: Math.floor(desktopViewport.height / 2),
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const closeSettings = settings.getByRole('button', { name: 'Close Options' });
  await closeSettings.scrollIntoViewIfNeeded();
  await expect(closeSettings).toBeInViewport();
  const doneSettings = settings.getByRole('button', { name: 'Done' });
  await doneSettings.scrollIntoViewIfNeeded();
  await expect(doneSettings).toBeInViewport();
  await page.setViewportSize(desktopViewport);
  await doneSettings.click();

  const picker = await openMissionPicker(page);
  const missionButtons = picker.locator('.mission-card__button');
  await expect(missionButtons).toHaveCount(6);
  for (const button of await missionButtons.all()) {
    await expect(button).toBeInViewport({ ratio: 1 });
    // A separate field-notes target must never cover the departure label.
    await button.click({ trial: true });
  }
  await expect(picker.locator('.mission-picker__footer')).toBeInViewport({ ratio: 1 });
  await expect(page).toHaveScreenshot('mission-picker.png', { fullPage: true });
  await missionButtons.first().focus();
  await page.keyboard.press('PageDown');
  await expect(picker.getByRole('button', { name: /^The Aurora Observatory,/ })).toBeFocused();
  await expect(picker.locator('.mission-picker__footer')).toBeInViewport({ ratio: 1 });
  await expect(missionButtons).toHaveCount(6);
  for (const button of await missionButtons.all()) {
    await expect(button).toBeInViewport({ ratio: 1 });
    await button.click({ trial: true });
  }
  await expect(page).toHaveScreenshot('mission-picker-second.png', { fullPage: true });
  await page.keyboard.press('Escape');
  await expect(picker).toBeHidden();
});

test('@visual textual map and reader remain stable and operable at 200% zoom', async ({ page }) => {
  if (process.env.CI) test.setTimeout(240_000);
  await launchToShip(page, { seed: 'visual-content-overlays' });
  const picker = await openMissionPicker(page);
  await chooseTheme(page, picker, 'scriptorium');

  await moveToEntity(page, 'map');
  await expectInteractionPrompt(page, /Area map/i);
  await page.keyboard.press('KeyE');
  const pickup = page.getByRole('dialog', { name: 'Dialogue' });
  await expect(pickup).toContainText('You picked up the map');
  await pickup.getByRole('button', { name: 'Close dialogue' }).click();
  await page.locator('#game-controls').focus();
  await page.keyboard.press('KeyM');

  const map = page.getByRole('dialog', { name: 'Area Map' });
  await expect(map).toBeVisible();
  await expect(page).toHaveScreenshot('textual-map.png', { fullPage: true });
  await page.evaluate(() => {
    document.documentElement.style.zoom = '2';
  });
  const textMap = map.getByRole('region', { name: 'Text map' });
  await textMap.focus();
  await expect(textMap).toBeFocused();
  const closeMap = map.getByRole('button', { name: 'Close area map' });
  await closeMap.scrollIntoViewIfNeeded();
  await expect(closeMap).toBeInViewport();
  await page.evaluate(() => {
    document.documentElement.style.zoom = '1';
  });
  await closeMap.click();

  await moveToEntity(page, 'fragment');
  await expectInteractionPrompt(page, /Book fragment/i);
  await page.keyboard.press('KeyE');
  const reader = page.getByRole('dialog').filter({ has: page.getByRole('heading', { level: 2 }) });
  await expect(reader).toBeVisible();
  await expect(page).toHaveScreenshot('reader.png', { fullPage: true });
  const increase = reader.getByRole('button', { name: 'Increase reading text size' });
  await increase.click();
  await expect(reader.getByText('125%')).toBeVisible();
  await page.evaluate(async () => {
    document.documentElement.style.zoom = '2';
    // Let Chromium paint the reflowed reader before End chooses a scroll
    // destination. The first layout can still have the old line breaks.
    const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    await nextFrame();
    await nextFrame();
  });
  const pageRegion = reader.getByRole('region');
  expect(await pageRegion.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await pageRegion.press('End');
  await expect(reader.getByRole('link', { name: /Project Gutenberg/ })).toBeInViewport();
  await pageRegion.press('Home');
  await expect.poll(() => pageRegion.evaluate((el) => el.scrollTop)).toBe(0);
  const closeReader = reader.getByRole('button', { name: 'Close reading view' });
  await closeReader.scrollIntoViewIfNeeded();
  await expect(closeReader).toBeInViewport();
  await closeReader.focus();
  await expect(closeReader).toBeFocused();
});
