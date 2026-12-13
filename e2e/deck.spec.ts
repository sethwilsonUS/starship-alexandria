import { expect, test } from './fixtures';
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
  await expect(library.getByRole('tabpanel')).toContainText('Sites 1–4');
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
  // In this central room the camera follows the archivist. The page is lifted
  // a little more than one tile, outside the occupied floor cell.
  await canvas.click({ position: { x: bounds.width / 2, y: bounds.height * (0.5 - 94 / 864) } });
  await expect(page.getByRole('dialog')).toContainText('You picked up the map');
});
