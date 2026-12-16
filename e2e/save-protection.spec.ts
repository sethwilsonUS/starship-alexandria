import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import {
  chooseTheme, expectInteractionPrompt, interact, launchToShip, moveToEntity, moveToPoint, openMissionPicker,
} from './support/game';

// Use the same Canvas fallback as the expedition and archive journeys.
test.use({ launchOptions: { args: ['--disable-webgl'] } });

const saveKey = 'starship-alexandria-save';
const returning = JSON.stringify({
  version: 7,
  state: {
    schemaVersion: 7, hasSeenHowToPlay: true, collectedFragmentIds: ['inferno-stars'],
    settings: { narrationEnabled: false, masterVolume: 0.35 },
  },
});
const future = JSON.stringify({
  version: 8,
  state: { schemaVersion: 8, collectedFragmentIds: ['future'], settings: { narrationEnabled: false } },
});
const warning = /new progress will be lost on reload/i;

type Failure = 'read' | 'write' | 'pickup' | 'reset';
async function prepare(page: Page, bytes: string | null, failure?: Failure) {
  await page.addInitScript(({ key, bytes, failure }) => {
    // Reload must examine the application's actual bytes, never reseed them.
    if (!sessionStorage.getItem('fixture-ready')) {
      if (bytes !== null) localStorage.setItem(key, bytes);
      localStorage.setItem('other-app', 'keep');
      localStorage.setItem('starship-alexandria-opening', 'seen');
      sessionStorage.setItem('fixture-ready', 'yes');
    }
    const read = Storage.prototype.getItem;
    const write = Storage.prototype.setItem;
    Storage.prototype.getItem = function (name) {
      if (name === key && failure === 'read') throw new DOMException('Denied', 'SecurityError');
      return read.call(this, name);
    };
    Storage.prototype.setItem = function (name, value) {
      if (name === key && (failure === 'write' || (failure === 'pickup' && JSON.parse(value).state.collectedFragmentIds.length > 0)
        || (failure === 'reset' && !JSON.parse(value).state.hasSeenHowToPlay))) {
        throw new DOMException('Full', 'QuotaExceededError');
      }
      write.call(this, name, value);
    };
  }, { key: saveKey, bytes, failure });
}

const stored = (page: Page) => page.evaluate((key) => localStorage.getItem(key), saveKey);

async function changeOptions(page: Page) {
  await page.keyboard.press('o');
  const options = page.getByRole('dialog', { name: 'Options' });
  await expect(options.getByRole('heading', { name: 'Options' })).toBeFocused();
  await expect(options).toContainText(warning);
  await expect(options).not.toContainText('save automatically');
  await expect(options.getByRole('alert')).toHaveCount(0);
  await options.getByRole('slider', { name: 'Master volume' }).fill('0.25');
  await page.keyboard.press('Escape');
  await expect(page.locator('#game-controls')).toBeFocused();
}

for (const [label, bytes, failure] of [
  ['blocked reads', returning, 'read'],
  ['full storage at startup', returning, 'write'],
  ['an unsupported save', future, undefined],
  ['full storage on pickup', null, 'pickup'],
] as const) {
  test('temporary play survives ' + label + ' through reading, returning and reloading', async ({ page }) => {
    await prepare(page, bytes, failure);
    await page.goto('/?seed=lamplight-823');
    const gate = page.getByRole('dialog');
    const resume = failure === 'write';
    const start = gate.getByRole('button', { name: resume ? /Resume aboard/ : /Begin recovery/ });
    await expect(start).toBeEnabled();
    if (failure !== 'pickup') {
      await expect(gate.getByRole('alert')).toContainText(warning);
      if (!failure) await expect(gate.getByRole('alert')).toContainText('original was left untouched');
    } else {
      await expect(gate.getByRole('alert')).toHaveCount(0);
    }
    await start.press('Enter');
    const controls = page.locator('#game-controls');
    await expect(controls).toBeFocused();
    const world = await chooseTheme(page, await openMissionPicker(page), 'library');
    await moveToEntity(page, 'fragment');
    await expectInteractionPrompt(page, /Book fragment/i);
    const lastGood = failure === 'pickup' ? await stored(page) : bytes;
    const reader = await interact(page);
    await expect(reader.getByRole('button', { name: 'Close reading view' })).toBeFocused();
    await expect(reader.getByRole('link', { name: /Project Gutenberg/ })).toBeVisible();
    if (failure === 'pickup') await expect(reader.getByRole('alert')).toContainText(warning);
    else await expect(reader.getByRole('alert')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(controls).toBeFocused();
    await moveToPoint(page, world.extraction);
    await expectInteractionPrompt(page, /Transporter pad/i);
    const transporter = await interact(page);
    await transporter.getByRole('button', { name: /Yes|Leave anyway/ }).press('Enter');
    await expect(page.getByRole('tab', { name: resume ? /^Library 2\// : /^Library 1\// })).toBeVisible();
    await expect(page.getByRole('alert').filter({ hasText: warning })).toHaveCount(0);
    await controls.focus();
    await changeOptions(page);
    await changeOptions(page);
    if (failure !== 'read') expect(await stored(page)).toBe(lastGood);
    const events = await page.evaluate(() => window.__launchEvents ?? []);
    expect(events.filter(({ name }) => name === 'save_warning')).toEqual([{ name: 'save_warning' }]);
    expect(events.filter(({ name }) => name === 'first_recovery')).toEqual(resume ? [] : [
      { name: 'first_recovery', properties: { entry: 'begin', site: 'library' } },
    ]);
    await page.reload();
    await expect(page.getByRole('button', { name: resume || failure === 'pickup' ? /Resume aboard/ : /Begin recovery/ })).toBeEnabled();
    if (failure !== 'read') expect(await stored(page)).toBe(lastGood);
  });
}

test('a malformed save stays untouched through entry, cancellation and reload', async ({ page }) => {
  const bytes = '{"version":7,"state":';
  await page.addInitScript(() => {
    Object.defineProperty(window, '__launchEvents', { get() { throw new Error('analytics blocked'); } });
  });
  await prepare(page, bytes);
  await launchToShip(page);
  await changeOptions(page);
  page.once('dialog', (dialog) => dialog.dismiss());
  await page.getByRole('button', { name: 'Start a new game from the beginning' }).click();
  await page.reload();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('original was left untouched');
  expect(await stored(page)).toBe(bytes);
});

test('a migrated title and preferences survive another normal resume on deck', async ({ page }) => {
  await prepare(page, JSON.stringify({
    version: 4, state: {
      player: { id: 'archivist', name: 'Reader', currentMapId: 'old-expedition' },
      library: [{ id: 'inferno-stars' }], hasSeenWelcome: true, settings: { ttsEnabled: false },
    },
  }));
  await launchToShip(page, { returning: true });
  await page.reload();
  await page.getByRole('button', { name: /Resume aboard/ }).click();
  await expect(page.getByRole('tab', { name: /^Library 1\// })).toBeVisible();
  await page.keyboard.press('o');
  await expect(page.getByRole('checkbox', { name: /Narration/ })).not.toBeChecked();
  await page.keyboard.press('Escape');
  await page.keyboard.press('l');
  await page.getByRole('button', { name: 'Read The Stars Again' }).press('Enter');
  await expect(page.getByRole('button', { name: 'Close reading view' })).toBeFocused();
  expect(await page.evaluate(() => (window.__launchEvents ?? []).filter(event => event.name === 'save_warning'))).toEqual([]);
  expect(JSON.parse((await stored(page))!)).toMatchObject({
    version: 7, state: { collectedFragmentIds: ['inferno-stars'], settings: { narrationEnabled: false } },
  });
});

test('cancel keeps the unreadable original and confirmed New Game preserves only the options', async ({ page }) => {
  await prepare(page, future);
  await launchToShip(page);
  const reset = page.getByRole('button', { name: 'Start a new game from the beginning' });
  page.once('dialog', (dialog) => dialog.dismiss());
  await reset.click();
  expect(await stored(page)).toBe(future);
  page.once('dialog', (dialog) => dialog.accept());
  await reset.click();
  await expect(page.getByRole('button', { name: /Begin recovery/ })).toBeEnabled();
  expect(JSON.parse((await stored(page))!)).toMatchObject({
    version: 7, state: { collectedFragmentIds: [], settings: { narrationEnabled: false } },
  });
  await expect(page.getByRole('alert').filter({ hasText: warning })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('other-app'))).toBe('keep');
});

test('a failed confirmed reset retains the original collection and keeps play open', async ({ page }) => {
  await prepare(page, returning, 'reset');
  await launchToShip(page, { returning: true });
  const before = await stored(page);
  const messages: string[] = [];
  page.on('dialog', async (dialog) => {
    messages.push(dialog.message());
    await dialog.accept();
  });
  await page.getByRole('button', { name: 'Start a new game from the beginning' }).click();
  expect(messages).toEqual([expect.stringContaining('Start a new game?'), expect.stringContaining('New Game failed')]);
  await expect(page.getByRole('tab', { name: /^Library 1\// })).toBeVisible();
  expect(await stored(page)).toBe(before);
});

test('@production-controls shared debug links cannot grant, reset or expose test controls', async ({ page }) => {
  test.skip(
    process.env.PLAYWRIGHT_PRODUCTION_CHECK !== '1' || !process.env.PLAYWRIGHT_BASE_URL,
    'Run against an ordinary production build with PLAYWRIGHT_PRODUCTION_CHECK=1 and PLAYWRIGHT_BASE_URL.',
  );
  await prepare(page, returning);
  await page.goto('/?debug&debug-log=1&seed=debug&e2e=1');
  for (let visit = 0; visit < 2; visit++) {
    if (visit) await page.reload();
    await page.getByRole('button', { name: /Resume aboard/ }).click();
    await expect(page.getByRole('tab', { name: /^Library 1\// })).toBeVisible();
    await expect(page.locator('.debug-panel, .accessible-log--visible')).toHaveCount(0);
    expect(await page.evaluate(() => '__STARSHIP_E2E__' in window)).toBe(false);
    const before = await stored(page);
    page.once('dialog', (dialog) => dialog.dismiss());
    await page.getByRole('button', { name: 'Start a new game from the beginning' }).click();
    expect(await stored(page)).toBe(before);
    await page.locator('#game-controls').focus();
    await page.keyboard.press('l');
    await expect(page.getByRole('button', { name: 'Read The Stars Again' })).toBeVisible();
    await page.keyboard.press('Escape');
    const picker = await openMissionPicker(page);
    await picker.getByRole('button', { name: /^East Branch Public Library,/ }).press('Enter');
    await expect(page.getByRole('log')).toContainText('Arrived at East Branch Public Library');
    await expect(page.locator('.debug-panel, .accessible-log--visible')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Get All Fragments|Clear All localStorage|Reset Game Progress/ })).toHaveCount(0);
    expect(await page.evaluate(() => '__STARSHIP_E2E__' in window)).toBe(false);
    expect(await page.evaluate(() => localStorage.getItem('other-app'))).toBe('keep');
  }
});
