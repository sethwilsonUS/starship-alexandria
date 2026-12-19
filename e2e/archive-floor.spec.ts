import { DEFAULT_FRAGMENT_CATALOG } from '../src/game/expeditions/contentIndex';
import { expect, navigationTest as test } from './fixtures';
import { launchToShip } from './support/game';

for (const [count, room] of [
  [0, /Sunrise.*first shelves/],
  [18, /sunset.*Flowers trail/],
  [84, /Sunrise.*brass dial.*vaulted bridge/],
  [105, /aurora.*rose window.*vaulted bridge/],
  [147, /Daylight.*rose window.*Dome of the Index/],
] as const) {
  test('the archive keeps the same path and painted targets with ' + count + ' pages', async ({ page }) => {
    await page.setViewportSize({ width: 1536, height: 864 });
    await page.addInitScript((collectedFragmentIds) => {
      localStorage.setItem('starship-alexandria-save', JSON.stringify({
        version: 7,
        state: {
          schemaVersion: 7, collectedFragmentIds, hasSeenHowToPlay: true,
          settings: { narrationEnabled: false, masterVolume: 0 },
        },
      }));
    }, DEFAULT_FRAGMENT_CATALOG.slice(0, count).map(({ id }) => id));
    await launchToShip(page, { returning: true });
    await expect(page.getByRole('tab', { name: 'Deck' })).toHaveAccessibleDescription(room);

    // Pick points on the painted artwork independently of the station registry.
    const canvas = page.locator('#game-container canvas');
    const dialog = page.getByRole('dialog');
    for (const [x, y, text] of [
      [300, 447, 'Library'], [615, 449, 'Kit Finch'], [768, 328, 'Library'],
      [920, 449, 'Felix Moss'], [1200, 575, 'Choose the next recovery site'],
    ] as const) {
      await canvas.click({ position: { x, y } });
      await expect(dialog).toContainText(text);
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(page.locator('#game-controls')).toBeFocused();
    }
    await canvas.click({ position: { x: 208, y: 648 } });
    await expect(page.getByRole('banner')).toContainText('Glass passage');
    await expect(page.locator('#deck-panel')).toContainText('Archive dome door');
    await page.keyboard.press('e');
    await expect(page.getByRole('banner')).toContainText('Archive dome');
    await expect(page.getByRole('tab', { name: 'Deck' })).toHaveAccessibleDescription(room);
  });
}
