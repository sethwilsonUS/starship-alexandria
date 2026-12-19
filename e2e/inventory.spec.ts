import { expect, navigationTest as test } from './fixtures';
import { chooseTheme, expectAxeClean, launchToShip, openMissionPicker } from './support/game';

const saveKey = 'starship-alexandria-save';

test('@cross-browser review an empty inventory and resume beside Kit', async ({ page, browserName }) => {
  const tab = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
  await launchToShip(page);
  const controls = page.locator('#game-controls');
  await page.keyboard.press('k');
  await expect(page.getByRole('dialog')).toContainText('Kit Finch');
  await page.keyboard.press('Escape');
  await expect(controls).toBeFocused();
  const before = await page.evaluate((key) => localStorage.getItem(key), saveKey);

  await page.keyboard.press('i');
  const inventory = page.getByRole('dialog', { name: 'Inventory' });
  const contents = inventory.getByRole('region', { name: 'Pack, equipment and story finds' });
  await expect(contents).toBeFocused();
  const pack = inventory.getByRole('region', { name: 'Pack', exact: true });
  await expect(pack).toContainText('0 of 6 supply slots filled');
  await expect(pack.getByRole('listitem')).toHaveCount(6);
  for (const item of await pack.getByRole('listitem').all()) await expect(item).toContainText('Empty');
  const equipment = inventory.getByRole('region', { name: 'Equipment', exact: true });
  await expect(equipment.getByRole('term')).toHaveText(['Weapon', 'Armor', 'Charm']);
  await expect(equipment.getByRole('definition')).toHaveText(['Empty', 'Empty', 'Empty']);
  await expect(inventory.getByRole('region', { name: 'Story finds', exact: true })).toContainText('No story finds in hand.');
  await expect(inventory.getByRole('button')).toHaveCount(2);
  await expectAxeClean(page, 'empty inventory');

  for (const key of ['ArrowRight', 'w', 'f', 'i', 'm', 'l', 'e', 'Enter', 'Space']) await page.keyboard.press(key);
  await expect(contents).toBeFocused();
  await page.keyboard.press(tab);
  await expect(inventory.getByRole('button', { name: /narration/ })).toBeFocused();
  await page.keyboard.press(tab);
  const close = inventory.getByRole('button', { name: 'Close inventory' });
  await expect(close).toBeFocused();
  await page.keyboard.press(tab);
  await expect(contents).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(controls).toBeFocused();
  expect(await page.evaluate((key) => localStorage.getItem(key), saveKey)).toEqual(before);
  await page.keyboard.press('e');
  await expect(page.getByRole('dialog')).toContainText('Kit Finch');
  await page.keyboard.press('Escape');

  const trigger = page.getByRole('button', { name: 'Inventory', exact: true });
  await page.setViewportSize({ width: 512, height: 384 });
  await trigger.press('Enter');
  await expect(contents).toBeFocused();
  await contents.press('End');
  await expect(inventory.getByText('No story finds in hand.')).toBeInViewport({ ratio: 1 });
  await expect(close).toBeInViewport({ ratio: 1 });
  await close.press('Enter');
  await expect(trigger).toBeFocused();
  await page.setViewportSize({ width: 1024, height: 768 });

  await chooseTheme(page, await openMissionPicker(page), 'library');
  await expect(trigger).toHaveCount(0);
  await expect(controls).toBeFocused();
  await page.keyboard.press('i');
  await expect(page.getByRole('dialog', { name: 'Dialogue' })).toContainText('explored');
  await expect(inventory).toHaveCount(0);
});

test('@cross-browser review a full pack with a charm and a separate find at 200% zoom', async ({ page }) => {
  const inventory = {
    pack: Array.from({ length: 6 }, (_, index) => ({
      id: index % 2 === 0 ? 'pancake' : 'soup',
      quantity: index + 1,
    })),
    equipped: { weapon: null, armor: null, charm: 'book-clasp' },
    thimble: 'found',
  };
  await page.addInitScript(({ key, inventory }) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({
      version: 8,
      state: {
        schemaVersion: 8, collectedFragmentIds: ['inferno-stars'], hasSeenHowToPlay: true,
        exploration: { collectedArtifacts: ['artifact-glasses'] },
        settings: { narrationEnabled: false }, inventory,
      },
    }));
  }, { key: saveKey, inventory });
  await page.setViewportSize({ width: 640, height: 360 });
  await launchToShip(page, { returning: true });
  const button = page.getByRole('button', { name: 'Inventory', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Inventory' });
  const details = dialog.getByRole('region', { name: 'Pack, equipment and story finds' });
  await expect(button).toBeInViewport({ ratio: 1 });
  await button.click();
  await expect(details).toBeFocused();
  await expect(dialog.getByRole('listitem')).toHaveCount(6);
  const first = dialog.getByRole('listitem').first();
  const last = dialog.getByRole('listitem').last();
  await expect(first).toContainText('Night-shift pancake');
  await expect(first).toContainText('extra magic');
  await expect(last).toContainText('Quantity 6');
  await expect(last).toContainText('Soup');
  await expect(last).toContainText('Restores health');
  await expect(dialog).toContainText('Brass book clasp');
  await expect(dialog).toContainText('Protects you');
  await expect(dialog).not.toContainText('thimble');
  await expect(dialog.getByRole('button')).toHaveCount(2);
  await expectAxeClean(page, 'populated inventory');

  for (const size of [{ width: 640, height: 360 }, { width: 512, height: 384 }]) {
    await page.setViewportSize(size);
    await details.press('End');
    // Chromium can still be completing the End scroll after the last
    // heading comes into view. Wait for the bottom before reversing it.
    await expect.poll(() => details.evaluate((el) =>
      Math.abs(el.scrollHeight - el.clientHeight - el.scrollTop))).toBeLessThanOrEqual(1);
    await expect(dialog.getByText('Small metal object')).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByRole('button', { name: 'Close inventory' })).toBeInViewport({ ratio: 1 });
    expect(await details.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await details.press('Home');
    await expect.poll(() => details.evaluate((el) => el.scrollTop)).toBe(0);
    await expect(first).toBeInViewport({ ratio: 1 });
  }
  await page.keyboard.press('Escape');
  await expect(button).toBeFocused();
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).state, saveKey);
  expect(saved.inventory).toEqual(inventory);
  expect(saved.collectedFragmentIds).toEqual(['inferno-stars']);
  expect(saved.exploration.collectedArtifacts).toEqual(['artifact-glasses']);
});
