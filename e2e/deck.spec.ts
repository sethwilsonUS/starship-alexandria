import { expect, navigationTest as test } from './fixtures';
import {
  launchToShip,
  expectAxeClean,
  expectInteractionPrompt,
  moveToEntity,
  chooseTheme,
  openMissionPicker,
} from './support/game';

test('walk to the desk, browse the archive and walk to the transporter', async ({ page }) => {
  await launchToShip(page);
  const deck = page.getByRole('region', { name: 'Library Collection' });
  await page.keyboard.down('a');
  await expect(deck).toContainText('Reading desk');
  await page.keyboard.up('a');
  await page.keyboard.press('e');
  const library = page.getByRole('dialog');
  await library.getByRole('tab', { name: /Curiosities/ }).click();
  await expect(library.getByRole('tabpanel')).toContainText('the Scriptorium, Cathedral, Collegium and Athenaeum');
  await library.getByRole('tab', { name: /Library/ }).click();
  await expectAxeClean(page, 'library catalog');
  const filter = library.locator('input[type="search"]');
  // Select another volume and immediately put focus back in search. An old
  // animation-frame callback must not steal focus after that second action.
  const volumes = library.getByRole('toolbar', { name: 'Book collection' }).getByRole('button');
  await volumes.nth(1).press('Enter');
  await expect(library.locator('#archive-work')).toBeFocused();
  await volumes.first().evaluate((button: HTMLButtonElement) => {
    button.focus();
    button.click();
    document.querySelector<HTMLInputElement>('#books-panel input[type="search"]')?.focus();
    return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  });
  await expect(filter).toBeFocused();
  await filter.fill('Chaucer');
  await expect(library.getByText('The Canterbury Tales').first()).toBeVisible();
  const cover = library.locator('#archive-work img');
  await expect(cover).toHaveAttribute('src', '/lamplight/plates/canterbury.svg');
  await expect.poll(() => cover.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await filter.fill('poker');
  await expect(library.getByText(/The Miller’s Tale/)).toBeVisible();
  for (const [query, id] of [
    ["the miller's tale", 'canterbury'],
    ['bronte', 'jane-eyre'],
    ['moby dick', 'moby-dick'],
    ['rubaiyat', 'rubaiyat'],
    ["alice's adventures", 'alice'],
  ]) {
    await filter.fill(query);
    await expect(cover).toHaveAttribute('src', '/lamplight/plates/' + id + '.svg');
  }
  await filter.fill('Dickinson');
  await expect(cover).toHaveAttribute('src', '/lamplight/plates/dickinson.svg');
  await page.keyboard.press('Escape');
  await expect(library).toBeHidden();
  await expect(page.locator('#game-controls')).toBeFocused();
  await page.keyboard.down('d');
  await expect(deck).toContainText('Transporter');
  await page.keyboard.up('d');
  await page.keyboard.press('e');
  const picker = page.getByRole('dialog', { name: 'Choose the next recovery site' });
  await expect(picker).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(picker).toBeHidden();
});

test('after an attempted map lookup the keyboard works and the transporter choices take letter keys', async ({
  page,
}) => {
  await launchToShip(page);
  await chooseTheme(page, await openMissionPicker(page), 'scriptorium');
  await page.getByRole('button', { name: 'Find map' }).click();
  await expect(page.getByRole('dialog')).toContainText("haven't found");
  await page.keyboard.press('Escape');
  await expect(page.locator('#game-controls')).toBeFocused();
  await page.keyboard.press('e');
  const leave = page.getByRole('button', { name: /Leave anyway|Yes/ });
  await expect(leave).toBeVisible();
  await leave.focus();
  await page.keyboard.press('n');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByRole('status', { name: /Transporter pad/i })).toBeVisible();
});

test('click the map itself after it floats above the archivist', async ({ page }) => {
  await launchToShip(page, { seed: 'alexandria-25' });
  await chooseTheme(page, await openMissionPicker(page), 'scriptorium');
  await moveToEntity(page, 'map');
  await expectInteractionPrompt(page, /area map/i);
  const canvas = page.locator('#game-container canvas');
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error('The surface canvas is missing');
  const frameHeight = await canvas.evaluate((element: HTMLCanvasElement) => element.height);
  // In this central room the camera follows the archivist. The page is lifted
  // a little more than one tile, outside the occupied floor cell.
  await canvas.click({ position: { x: bounds.width / 2, y: bounds.height * (0.5 - 94 / frameHeight) } });
  await expect(page.getByRole('dialog')).toContainText('You picked up the map');
});

test('the crew are optional, stay on deck and can be reached by keyboard and pointer', async ({ page }) => {
  await page.setViewportSize({ width: 1536, height: 864 });
  await launchToShip(page);
  const deck = page.getByRole('region', { name: 'Library Collection' });
  const dialog = page.getByRole('dialog');
  // Step through the approach instead of racing past it between assertions
  // on a fast renderer. A key tap always advances at least twelve pixels.
  for (let n = 0; n < 15 && !(await deck.getByRole('button', { name: /Talk to Felix/ }).count()); n++) {
    await page.keyboard.press('d');
  }
  await expect(deck).toContainText('Talk to Felix');
  expect(await page.evaluate(() =>
    JSON.parse(localStorage.getItem('starship-alexandria-save')!).state.lastShipStop)).toBe('felix');
  await page.keyboard.press('e');
  await expect(dialog).toContainText('Felix Moss');
  await expect(dialog).toContainText('shipboard we');
  await expectAxeClean(page, 'deck crew');
  await page.keyboard.press('Escape');
  await expect(page.locator('#game-controls')).toBeFocused();
  await page.keyboard.press('e');
  await expect(dialog).toContainText('Best job on the ship');
  await page.keyboard.press('Escape');

  // The same walk is possible without aiming at the canvas or timing a key release.
  await deck.getByRole('tab', { name: 'Deck' }).focus();
  await page.keyboard.press('Tab');
  await expect(deck.getByRole('button', { name: /Visit Kit Finch/ })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(deck.getByRole('button', { name: /Visit Felix Moss/ })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(dialog).toContainText('spring from my alarm clock');
  await page.keyboard.press('Escape');
  await expect(page.locator('#game-controls')).toBeFocused();

  // World x=550 is 170 units left of the camera centre at 90% zoom.
  await page.locator('#game-container canvas').click({ position: { x: 768 - 170 * .9, y: 410 } });
  await expect(dialog).toContainText('Kit Finch');
  await expect(dialog).toContainText('middle shelf');
  await page.keyboard.press('Escape');
  await expect(deck).toContainText('Talk to Kit');
  await page.keyboard.press('l');
  await expect(dialog.getByRole('button', { name: /Ask Felix/ })).toHaveCount(0);
});
