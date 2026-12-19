import type { Page } from '@playwright/test';
import { DEFAULT_FRAGMENT_CATALOG } from '../src/game/expeditions/contentIndex';
import { emptyInventory } from '../src/game/inventory';
import type { SaveV8 } from '../src/store/saveMigration';
import { expect, navigationTest as test } from './fixtures';
import phase1B from './fixtures/phase-1b.json';
import {
  chooseTheme, expectAxeClean, interact, launchToShip, moveToEntity, moveToPoint, openMissionPicker,
} from './support/game';

const key = 'starship-alexandria-save';
const saved = (page: Page) => page.evaluate((id): SaveV8 => JSON.parse(localStorage.getItem(id)!).state, key);
const controls = (page: Page) => page.locator('#game-controls');
const panel = (page: Page) => page.getByRole('dialog');
const button = (page: Page, name: string | RegExp) => panel(page).getByRole('button', { name, exact: true });
const select = (page: Page, name: string | RegExp) => button(page, name).press('Enter', { timeout: 15_000 });

async function dismiss(page: Page) {
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
  await expect(controls(page)).toBeFocused();
}

async function at(page: Page, name: string) {
  const prompt = page.locator('#deck-panel').getByRole('button', { name: new RegExp('^' + name) });
  await expect(prompt).toBeVisible();
  await expect(panel(page)).toHaveCount(0);
  await expect(controls(page)).toBeFocused();
  return prompt;
}

async function here(page: Page) {
  await page.keyboard.press('m');
  await expect(panel(page).getByRole('tab', { name: 'Here', selected: true })).toBeFocused();
}

async function go(page: Page, name: string) {
  await here(page);
  await page.keyboard.press('ArrowRight');
  await select(page, 'Go to ' + name);
  return at(page, name);
}

async function walk(page: Page, name: string) {
  await here(page);
  await select(page, 'Walk to ' + name);
  return at(page, name);
}

async function through(page: Page, exit: string, room: string, entrance: string) {
  await walk(page, exit);
  await page.keyboard.press('e');
  await expect(page.getByRole('banner')).toContainText(room);
  await at(page, entrance);
}

async function choose(page: Page, action: string) {
  await page.keyboard.press('e');
  await select(page, action);
}

async function expectBriefings(page: Page, titles: string[]) {
  const entries = panel(page).getByRole('group', { name: 'Briefings' }).getByRole('button');
  await expect(entries).toHaveCount(titles.length);
  for (const [index, title] of titles.entries()) {
    await expect(entries.nth(index)).toHaveAccessibleName(title);
    await expect(entries.nth(index)).toHaveAttribute('aria-pressed', String(index === 0));
  }
  await expect(panel(page)).toContainText(titles[0] + ' · Current briefing');
}

async function read(page: Page, text: string | RegExp) {
  const dialogue = page.getByRole('dialog', { name: 'Dialogue' });
  await expect(dialogue.locator('#dialogue-text')).toContainText(text);
  await expect(dialogue.getByRole('button', { name: /narration/ })).toBeVisible();
  await dismiss(page);
}

async function resume(page: Page, place: string) {
  await page.reload();
  const begin = page.getByRole('button', { name: 'Resume aboard Alexandria' });
  await expect(begin).toBeEnabled();
  await expect(begin).toHaveAccessibleDescription(place);
  await begin.press('Enter');
  await expect(controls(page)).toBeFocused();
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole('log')).toContainText(place);
}

async function launchSave(page: Page, count: number, progress?: Partial<SaveV8>) {
  const version = progress ? 8 : 7;
  const state = {
    schemaVersion: version,
    collectedFragmentIds: DEFAULT_FRAGMENT_CATALOG.slice(0, count).map(({ id }) => id),
    hasSeenHowToPlay: true,
    settings: { narrationEnabled: false, masterVolume: 0, intercomEnabled: false },
    ...progress,
  };
  await launchWithSave(page, { version, state });
}

async function launchWithSave(page: Page, save: object) {
  await page.addInitScript(({ key, data }) => {
    // Reload the real subsequent save, even after an interrupted expedition.
    if (!localStorage.getItem(key)) localStorage.setItem(key, data);
  }, { key, data: JSON.stringify(save) });
  await launchToShip(page, { seed: 'lamplight-823', returning: true });
}

test('Here reaches all seven rooms and the crew before Earth at 200% zoom', async ({ page }) => {
  await launchToShip(page);
  await page.setViewportSize({ width: 512, height: 384 });
  await through(page, 'Glass passage door', 'Glass passage', 'Archive dome door');
  await through(page, 'Lending dome door', 'Lending dome', 'Passage entrance');
  await walk(page, 'Folding table');
  await choose(page, 'Inspect the folding table');
  await read(page, /borrow books.*bare wall/);
  await here(page);
  await expect(panel(page).getByRole('button', { name: /Walk to/ })).toHaveCount(6);
  await expect(button(page, 'Walk to Pantry door')).toHaveAccessibleDescription(/Up and left.*Enter pantry/);
  await select(page, 'Walk to Pantry door');
  const stop = page.getByRole('button', { name: /Stop walk/ });
  await expect(stop).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(stop).toHaveCount(0);
  expect((await saved(page)).lastShipStop).toBe('folding-table');

  await through(page, 'Pantry door', 'Pantry', 'Pantry exit');
  await walk(page, 'Pantry counter');
  await choose(page, 'Talk to Nessa Pike');
  await read(page, /pancakes.*stepladder/);
  await choose(page, 'Inspect the counter');
  await read(page, 'stars of carrot');
  await through(page, 'Pantry exit', 'Lending dome', 'Pantry door');

  await through(page, 'Armory door', 'Armory', 'Armory exit');
  await walk(page, 'Fitting bench');
  await choose(page, 'Talk to Otis Hale');
  await read(page, 'gauntlets');
  await choose(page, 'Inspect the fitting bench');
  await read(page, 'pincushion');
  await through(page, 'Armory exit', 'Lending dome', 'Armory door');

  await through(page, 'Workshop door', 'Red’s workshop', 'Workshop exit');
  await walk(page, 'Red’s workbench');
  await page.keyboard.press('e');
  await expect(panel(page)).not.toContainText(/thimble/i);
  await read(page, 'metallic tick');
  await walk(page, 'Book cart');
  await page.keyboard.press('e');
  await read(page, 'cat’s paw');
  await through(page, 'Workshop exit', 'Lending dome', 'Workshop door');

  await through(page, 'Lift to the Bridge', 'Bridge', 'Lift to the lending dome');
  await walk(page, 'Fleet window');
  await page.keyboard.press('e');
  await expect(panel(page)).toContainText('Every Thursday');
  await select(page, 'Watch the tug');
  await expect(panel(page)).toContainText('steer the parcel boat');
  await dismiss(page);
  await walk(page, 'Captain’s station');
  await choose(page, 'Talk to Captain Venn');
  await read(page, 'Welcome to the Bridge');
  await choose(page, 'Hear the briefing and browse the log');
  await expectBriefings(page, ['The cargo register']);
  await dismiss(page);
  await through(page, 'Lift to the lending dome', 'Lending dome', 'Lift to the Bridge');
  await through(page, 'Passage entrance', 'Glass passage', 'Lending dome door');
  await through(page, 'Archive dome door', 'Archive dome', 'Glass passage door');
  expect(await saved(page)).toMatchObject({
    inventory: emptyInventory(), boardFinish: null, collectedFragmentIds: [],
    hasSeenSurfaceHints: false, exploration: { visitedMaps: [] },
  });
});

test('free walking can circle the folding table in the lending dome', async ({ page }) => {
  await launchToShip(page);
  await go(page, 'Folding table');
  // Keep the direction held until the archivist reaches a named boundary.
  // Read the actual feet without changing the position or relying on frame rate.
  for (const [direction, axis, edge] of [
    ['w', 'y', 700], ['a', 'x', 138], ['w', 'y', 434], ['d', 'x', 1302], ['s', 'y', 824],
  ] as const) {
    await page.keyboard.down(direction);
    await page.waitForFunction(({ axis, edge }) => window.__readShip?.()[axis] === edge, { axis, edge });
    await page.keyboard.up(direction);
  }
  await page.keyboard.down('a');
  await page.waitForFunction(() => window.__readShip!().x <= 745);
  await page.keyboard.up('a');
  await at(page, 'Folding table');
  await expect(page.getByRole('banner')).toContainText('Lending dome');
});

test('a saved finish survives a cancelled preview, a different room and reload @cross-browser', async ({ page }) => {
  await launchToShip(page);
  await page.setViewportSize({ width: 512, height: 384 });
  await go(page, 'Folding table');
  await choose(page, 'Preview the request board');
  await expect(panel(page)).toContainText('courier route book from beneath East Branch');
  await expect(panel(page)).toContainText('scalloped top');
  await select(page, 'Brass orbits');
  await expect(panel(page)).toContainText('star-shaped clip');
  expect((await saved(page)).boardFinish).toBeNull();
  await select(page, 'Save this finish');
  await read(page, 'Brass orbits saved');
  await choose(page, 'Preview the request board');
  await select(page, 'Carved oak');
  await dismiss(page);
  await go(page, 'Captain’s station');
  await resume(page, 'Captain’s station');
  await go(page, 'Folding table');
  await choose(page, 'Preview the request board');
  await expect(button(page, 'Brass orbits')).toHaveAttribute('aria-pressed', 'true');
  await select(page, 'Carved oak');
  await select(page, 'Save this finish');
  await read(page, 'Carved oak saved');
  await resume(page, 'Folding table');
  expect(await saved(page)).toMatchObject({ boardFinish: 'oak', inventory: emptyInventory(), collectedFragmentIds: [] });
});

test('Whole ship reaches every room, prepares a pack and finishes Kit’s story on an empty shelf', async ({ page }) => {
  await launchSave(page, 0);
  await go(page, 'Folding table');
  await choose(page, 'Preview the request board');
  await select(page, 'Save this finish');
  await read(page, 'Carved oak saved');

  await go(page, 'Pantry counter');
  await choose(page, 'Pack a meal');
  await expect(button(page, 'Soup')).toHaveAccessibleDescription(/Restores health/);
  await expect(button(page, 'Night-shift pancake')).toHaveAccessibleDescription(/extra magic/);
  await expectAxeClean(page, 'Pack a meal');
  await select(page, 'Pack this meal');
  await read(page, 'Soup packed');
  await choose(page, 'Pack a meal');
  await select(page, 'Night-shift pancake');
  await dismiss(page);
  expect((await saved(page)).inventory.pack.filter(Boolean)).toEqual([{ id: 'soup', quantity: 1 }]);
  for (let serving = 0; serving < 2; serving++) {
    await choose(page, 'Pack a meal');
    await select(page, 'Night-shift pancake');
    await select(page, 'Pack this meal');
    await read(page, 'Night-shift pancake packed');
  }

  await go(page, 'Fitting bench');
  await choose(page, 'Choose a charm');
  await expect(button(page, 'Brass book clasp')).toHaveAccessibleDescription(/wrong answer/);
  await expect(button(page, 'Spare wren spring')).toHaveAccessibleDescription(/guard/);
  await expectAxeClean(page, 'Compare charms');
  await select(page, 'Equip this charm');
  await read(page, 'Brass book clasp equipped');
  await choose(page, 'Choose a charm');
  await select(page, 'Spare wren spring');
  await dismiss(page);
  await choose(page, 'Talk to Otis Hale');
  await read(page, 'gauntlets');
  expect((await saved(page)).inventory.equipped.charm).toBe('book-clasp');
  await choose(page, 'Choose a charm');
  await select(page, 'Spare wren spring');
  await select(page, 'Equip this charm');
  await read(page, 'Spare wren spring equipped');

  await go(page, 'Passage window');
  await choose(page, 'Inspect the small object');
  await select(page, 'Take the small object');
  await read(page, 'ticking stops');
  await go(page, 'Red’s workbench');
  await choose(page, 'Ask Red to identify the object');
  await read(page, 'Inside the rim');
  await go(page, 'Kit’s bench');
  await choose(page, 'Return Kit’s thimble');
  await read(page, 'my thimble');

  await go(page, 'Fleet window');
  await page.keyboard.press('e');
  await expect(panel(page)).toContainText('school ship');
  await expect(button(page, 'Play narration')).toBeVisible();
  await dismiss(page);
  await go(page, 'Captain’s station');
  await choose(page, 'Talk to Captain Venn');
  await read(page, 'Welcome to the Bridge');
  await resume(page, 'Captain’s station');
  await page.keyboard.press('i');
  await expect(panel(page)).toContainText('1 of 6 supply slots filled');
  await expect(panel(page)).toContainText('Night-shift pancake');
  await expect(panel(page)).toContainText('Spare wren spring');
  await expect(panel(page)).not.toContainText('Brass book clasp');
  await dismiss(page);
  await openMissionPicker(page);
  await dismiss(page);
  await at(page, 'Captain’s station');
  expect(await saved(page)).toMatchObject({
    collectedFragmentIds: [], boardFinish: 'oak', lastShipStop: 'venn',
    inventory: {
      pack: [{ id: 'pancake', quantity: 1 }, null, null, null, null, null],
      equipped: { weapon: null, armor: null, charm: 'wren-spring' }, thimble: 'returned',
    },
  });
});

test('the window starts Kit’s story without a prior conversation or a spare slot', async ({ page }) => {
  const inventory = emptyInventory();
  inventory.pack.fill({ id: 'soup', quantity: 2 });
  await launchSave(page, 0, { inventory });
  await go(page, 'Pantry counter');
  await choose(page, 'Pack a meal');
  await expect(panel(page)).toContainText('All six slots are full');
  await expect(button(page, 'Pack this meal')).toHaveCount(0);
  await dismiss(page);
  await go(page, 'Passage window');
  await here(page);
  await expect(panel(page)).toContainText('at eye level');
  await expect(panel(page)).not.toContainText(/thimble/i);
  await dismiss(page);
  await choose(page, 'Inspect the small object');
  await expect(panel(page)).toContainText('Tiny dents');
  await dismiss(page);
  expect((await saved(page)).inventory).toEqual(inventory);
  await choose(page, 'Inspect the small object');
  await select(page, 'Take the small object');
  await read(page, 'ticking stops');
  await resume(page, 'Passage window');
  await here(page);
  await expect(panel(page)).not.toContainText(/at eye level|Inspect the small object/i);
  await dismiss(page);
  await page.keyboard.press('e');
  await read(page, 'You wave back');
  await page.keyboard.press('i');
  await expect(panel(page)).toContainText('6 of 6 supply slots filled');
  await expect(panel(page)).toContainText('Small metal object');
  await expect(panel(page)).not.toContainText(/thimble/i);
  await dismiss(page);

  await go(page, 'Red’s workbench');
  await choose(page, 'Talk to Red');
  await read(page, 'Red speaking');
  await page.keyboard.press('e');
  await expect(button(page, 'Ask Red to identify the object')).toBeVisible();
  await dismiss(page);
  expect((await saved(page)).inventory.thimble).toBe('found');
  await choose(page, 'Ask Red to identify the object');
  await read(page, 'Inside the rim');
  await resume(page, 'Red’s workbench');
  await page.keyboard.press('i');
  await expect(panel(page)).toContainText('Return it at Kit’s bench');
  await dismiss(page);

  await go(page, 'Kit’s bench');
  await page.keyboard.press('e');
  await expect(button(page, 'Return Kit’s thimble')).toBeVisible();
  await dismiss(page);
  expect((await saved(page)).inventory.thimble).toBe('identified');
  await choose(page, 'Talk to Kit');
  await read(page, 'middle shelf');
  expect((await saved(page)).inventory.thimble).toBe('identified');
  await choose(page, 'Return Kit’s thimble');
  await read(page, 'my thimble');
  await resume(page, 'Kit’s bench');
  await here(page);
  await expect(panel(page)).toContainText('Kit wears the thimble');
  await expect(panel(page)).not.toContainText('Return Kit’s thimble');
  await dismiss(page);
  await go(page, 'Red’s workbench');
  await choose(page, 'Hear Red’s report again');
  await read(page, 'Inside the rim');
  expect(await saved(page)).toMatchObject({
    inventory: { ...inventory, thimble: 'returned' }, collectedFragmentIds: [], exploration: { collectedArtifacts: [] },
  });
});

test('two visits to East Branch advance the log and preserve the ship through a surface reload', async ({ page }) => {
  const { inventory, boardFinish } = phase1B.state;
  await launchWithSave(page, phase1B);
  await at(page, 'Captain’s station');
  expect(await saved(page)).toEqual(phase1B.state);
  await expect(page.getByRole('tab', { name: 'Library 20/155' })).toBeVisible();
  await page.keyboard.press('i');
  await expect(panel(page)).toContainText('Night-shift pancake');
  await expect(panel(page)).toContainText('Spare wren spring');
  await expect(panel(page)).toContainText('No story finds in hand');
  await dismiss(page);
  await choose(page, 'Hear the briefing and browse the log');
  await expectBriefings(page, ['The first page', 'The cargo register']);
  await dismiss(page);

  const firstTrip = await chooseTheme(page, await openMissionPicker(page), 'library');
  const fragments = firstTrip.entities.filter(({ kind }) => kind === 'fragment');
  expect(fragments.length).toBeGreaterThanOrEqual(2);
  for (const [index, fragment] of fragments.slice(0, 2).entries()) {
    await moveToPoint(page, fragment.position);
    const reader = await interact(page);
    await reader.getByRole('button', { name: 'Close reading view' }).press('Enter');
    await expect(reader).toBeHidden();
    expect((await saved(page)).collectedFragmentIds).toHaveLength(21 + index);
  }
  await moveToPoint(page, firstTrip.extraction);
  const transporter = await interact(page);
  await transporter.getByRole('button', { name: 'Yes', exact: true }).press('Enter');
  await at(page, 'Transporter');
  expect(await saved(page)).toMatchObject({ inventory, boardFinish, lastShipStop: 'pad' });

  await go(page, 'Captain’s station');
  await choose(page, 'Hear the briefing and browse the log');
  await expectBriefings(page, ['A full shelf', 'The first page', 'The cargo register']);
  await select(page, 'The first page');
  await expect(panel(page)).toContainText('My relief turned the page');
  await dismiss(page);

  await chooseTheme(page, await openMissionPicker(page), 'library');
  await moveToEntity(page, 'fragment');
  const reader = await interact(page);
  await expect(reader.getByRole('button', { name: 'Close reading view' })).toBeVisible();
  const interrupted = await saved(page);
  expect(interrupted).toMatchObject({ inventory, boardFinish, lastShipStop: null });
  expect(interrupted.collectedFragmentIds).toHaveLength(23);
  await resume(page, 'Archive dome, central floor.');
  expect(await saved(page)).toEqual(interrupted);
  expect(await page.evaluate(() => (window.__launchEvents ?? []).filter(({ name }) => name === 'productive_return'))).toEqual([]);
  await expect(page.getByRole('tab', { name: 'Deck' })).toHaveAccessibleDescription(/cup waits.*radio earpiece/);
  await here(page);
  await expect(panel(page)).toContainText('Kit wears the thimble');
  await dismiss(page);
  await go(page, 'Folding table');
  await choose(page, 'Preview the request board');
  await expect(button(page, 'Brass orbits')).toHaveAttribute('aria-pressed', 'true');
  await dismiss(page);
  await go(page, 'Captain’s station');
  await choose(page, 'Hear the briefing and browse the log');
  await expect(panel(page)).toContainText('A full shelf · Current briefing');
});

for (const count of [105, 155]) {
  test('Venn opens her log at the current milestone on a legacy shelf of ' + count, async ({ page }) => {
    await launchSave(page, count);
    await go(page, 'Captain’s station');
    await choose(page, 'Talk to Captain Venn');
    await read(page, count === 155 ? 'filled our shelves' : 'Welcome to the Bridge');
    await choose(page, 'Hear the briefing and browse the log');
    const titles = ['The rose window', 'A full shelf', 'The first page', 'The cargo register'];
    if (count === 155) titles.unshift('First Lines');
    await expectBriefings(page, titles);
    await expect(button(page, 'Play narration')).toBeVisible();
    await select(page, 'The cargo register');
    await expect(panel(page)).toContainText('one line for each delivery');
    await dismiss(page);
    await go(page, 'Fleet window');
    await page.keyboard.press('e');
    await expect(panel(page)).toContainText('school ship');
    await expect(panel(page)).not.toContainText('briefing');
    await dismiss(page);
    expect((await saved(page)).collectedFragmentIds).toHaveLength(count);
    if (count === 155) {
      await page.getByRole('button', { name: /Epilogue/ }).press('Enter');
      await expect(panel(page)).toContainText('The final fragment is aboard');
    }
  });
}

test('the Bridge pauses the intercom with ten seconds left, even while browsing the library', async ({ page }) => {
  await page.clock.install();
  await launchToShip(page);
  await page.keyboard.press('o');
  await page.getByRole('checkbox', { name: /^Narration/ }).uncheck();
  await dismiss(page);
  await go(page, 'Lift to the Bridge');
  const caption = page.getByRole('banner').getByRole('status');
  await page.clock.fastForward(290_000);
  await page.keyboard.down('e');
  await at(page, 'Lift to the lending dome');
  await page.keyboard.down('e'); // held key repeating after arrival
  await page.keyboard.up('e');
  await page.clock.fastForward(20_000);
  await at(page, 'Lift to the lending dome');
  await expect(caption).toBeEmpty();
  await page.keyboard.press('l');
  await expect(panel(page)).toBeVisible();
  await page.clock.fastForward(320_000);
  await dismiss(page);
  await at(page, 'Lift to the lending dome');
  await page.keyboard.press('e');
  await at(page, 'Lift to the Bridge');
  await page.clock.fastForward(3000);
  await expect(caption).toBeEmpty();
  await page.clock.fastForward(8000);
  await expect(caption).toContainText('Captain Venn');
});

async function blockWrites(page: Page) {
  await page.evaluate((key) => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new DOMException('Full', 'QuotaExceededError');
      set.call(this, name, value);
    };
  }, key);
}

test('a failed meal save warns once and a later board choice lasts only this session', async ({ page }) => {
  await launchToShip(page);
  await go(page, 'Pantry counter');
  await choose(page, 'Pack a meal');
  const before = await saved(page);
  await blockWrites(page);
  await select(page, 'Pack this meal');
  await read(page, 'Soup packed');
  const warning = page.getByRole('alert').filter({ hasText: 'Your last save is unchanged' });
  await expect(warning).toBeVisible();
  await page.keyboard.press('i');
  await expect(panel(page)).toContainText('Soup');
  await dismiss(page);
  await go(page, 'Folding table');
  await choose(page, 'Preview the request board');
  await select(page, 'Save this finish');
  await read(page, 'The finish is selected for this session.');
  await expect(warning).toHaveCount(0);
  await choose(page, 'Preview the request board');
  await expect(panel(page)).toContainText('This session’s finish');
  await expect(panel(page)).not.toContainText('Saved finish');
  await dismiss(page);
  expect(await saved(page)).toEqual(before);
  await resume(page, 'Pantry counter');
  expect(await saved(page)).toMatchObject({ inventory: emptyInventory(), boardFinish: null });
});

test('a failed appraisal write leaves the saved object and the current session internally consistent', async ({ page }) => {
  const inventory = emptyInventory();
  inventory.thimble = 'found';
  await launchSave(page, 0, { inventory, lastShipStop: 'red' });
  const before = await saved(page);
  await blockWrites(page);
  await choose(page, 'Ask Red to identify the object');
  await read(page, 'Inside the rim');
  await expect(page.getByRole('alert').filter({ hasText: 'Your last save is unchanged' })).toBeVisible();
  await go(page, 'Kit’s bench');
  await page.keyboard.press('e');
  await expect(button(page, 'Return Kit’s thimble')).toBeVisible();
  await dismiss(page);
  expect(await saved(page)).toEqual(before);
  await resume(page, 'Red’s workbench');
  await page.keyboard.press('e');
  await expect(button(page, 'Ask Red to identify the object')).toBeVisible();
  await expect(button(page, 'Hear Red’s report again')).toHaveCount(0);
});

test('a meal confirmation is described in full while the text types @motion', async ({ page }) => {
  await launchSave(page, 0);
  await go(page, 'Pantry counter');
  await choose(page, 'Pack a meal');
  await select(page, 'Pack this meal');
  await expect(panel(page)).toHaveAccessibleDescription('Soup packed.');
  await expect(panel(page).locator('#dialogue-text')).toHaveAttribute('aria-hidden', 'true');
  await expect(panel(page).locator('#dialogue-summary')).toHaveAttribute('aria-live', 'polite');
  await read(page, 'Soup packed.');
});

test('opening an activity focuses its own heading before the next Tab', async ({ page }) => {
  await launchSave(page, 0);
  for (const [place, action, heading] of [
    ['Passage window', 'Inspect the small object', 'At eye level'],
    ['Folding table', 'Preview the request board', 'Request board preview'],
    ['Pantry counter', 'Pack a meal', 'Pack a meal'],
    ['Fitting bench', 'Choose a charm', 'Choose a charm'],
    ['Captain’s station', 'Hear the briefing and browse the log', 'Captain Venn’s log'],
    ['Fleet window', null, 'The colony fleet'],
  ] as const) {
    await go(page, place);
    await page.keyboard.press('e');
    if (action) {
      await expect(panel(page).getByRole('heading', { name: place })).toBeFocused();
      const stops = await panel(page).getByRole('button').count() + 1; // plus the scroll region
      for (let step = 0; step < stops; step++) {
        await page.keyboard.press('Tab');
        if (await button(page, action).evaluate(e => e === document.activeElement)) break;
      }
      await expect(button(page, action)).toBeFocused();
      await page.keyboard.press('Enter');
    }
    await expect(panel(page).getByRole('heading', { name: heading, exact: true })).toBeFocused();
    if (place !== 'Passage window') await expect(panel(page).locator('[aria-live="polite"]')).toHaveCount(1);
    await page.keyboard.press('Tab');
    await expect(button(page, 'Cancel station action')).toBeFocused();
    await dismiss(page);
    await at(page, place);
  }
});
