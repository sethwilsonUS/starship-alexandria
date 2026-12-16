import { DEFAULT_FRAGMENT_CATALOG } from '../src/game/expeditions/contentIndex';
import { expect, navigationTest as test } from './fixtures';
import {
  chooseTheme,
  expectAxeClean,
  expectInteractionPrompt,
  interact,
  launchToShip,
  moveToPoint,
  openMissionPicker,
  readSnapshot,
} from './support/game';

test('@cross-browser @smoke onboarding and persistent utilities remain accessible across reload and New Game', async ({ page }) => {
  const guideVoiceRequests: string[] = [];
  const radioRequests: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.includes('/audio/voices/how-to-play/')) guideVoiceRequests.push(path);
    if (path.includes('/audio/voices/') && path.includes('prologue')) radioRequests.push(path);
  });
  await page.goto('/?seed=launch-accessibility');
  const guide = page.getByRole('dialog', { name: 'How to Play' });
  await expect(guide).toBeVisible();
  await expect(guide.getByRole('heading', { name: 'How to Play', level: 1 })).toBeFocused();
  await expect(guide.getByRole('heading', { name: 'Your recovery loop' })).toBeVisible();
  await expect(guide).toContainText('There is no combat, death, or timer');
  await expect(guide.getByRole('status')).toContainText('Archive synchronized');
  await expect(guide.getByRole('button', { name: 'Play narrated guide' })).toBeVisible();
  const openingCall = await guide.locator('blockquote').innerText();
  const playRadio = guide.getByRole('button', { name: 'Play radio call' });
  await expect(playRadio).toBeVisible();
  expect(guideVoiceRequests).toEqual([]);
  expect(radioRequests).toEqual([]);
  await expectAxeClean(page, 'first-run How to Play guide');

  await page.keyboard.press('Escape');
  await expect(guide).toBeVisible();

  await playRadio.focus();
  await page.keyboard.press('Enter');
  await expect(guide.getByText('Playing radio call.')).toBeVisible();
  await expect(guide.getByRole('button', { name: 'Stop radio call' })).toBeFocused();
  expect(radioRequests.length).toBeGreaterThan(0);
  expect(guideVoiceRequests).toEqual([]);

  // Starting the guide replaces the call without waiting for the clip to end.
  const playGuide = guide.getByRole('button', { name: 'Play narrated guide' });
  await playGuide.focus();
  await page.keyboard.press('Enter');
  await expect(guide.getByRole('button', { name: 'Stop narrated guide' })).toBeVisible();
  await expect(guide.getByText('Playing narrated guide.')).toBeVisible();
  await expect(playRadio).toBeVisible();
  await expect.poll(() => guideVoiceRequests.length).toBeGreaterThan(0);
  await guide.getByRole('button', { name: 'Stop narrated guide' }).click();
  await expect(guide.getByRole('button', { name: 'Play narrated guide' })).toBeVisible();

  const begin = guide.getByRole('button', { name: 'Begin recovery mission' });
  await expect(begin).toBeEnabled();
  await begin.focus();
  await page.keyboard.press('Enter');

  await expect(guide).toBeHidden();
  await expect(page.getByRole('button', { name: /Skip film/ })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Dialogue' })).toHaveCount(0);
  await expect(page.locator('#game-controls')).toBeFocused();
  await expect(page.getByRole('region', { name: 'Library Collection' })).toBeVisible();
  await expectAxeClean(page, 'ship library with utility controls');

  const settingsButton = page.getByRole('button', { name: 'Options' });
  await settingsButton.focus();
  await page.keyboard.press('Enter');
  const settings = page.getByRole('dialog', { name: 'Options' });
  await expect(settings).toBeVisible();
  await expect(settings.getByRole('heading', { name: 'Options' })).toBeFocused();
  await expectAxeClean(page, 'Options dialog');

  const reduceMotion = settings.getByRole('radio', { name: 'Reduce motion' });
  await reduceMotion.focus();
  await page.keyboard.press('Space');
  await expect(reduceMotion).toBeChecked();

  const narration = settings.getByRole('checkbox', { name: /Narration/ });
  await narration.focus();
  await page.keyboard.press('Space');
  await expect(narration).not.toBeChecked();

  const volume = settings.getByRole('slider', { name: 'Master volume' });
  await volume.fill('0.35');
  await expect(settings.getByText('35%')).toBeVisible();

  const done = settings.getByRole('button', { name: 'Done' });
  await done.focus();
  await page.keyboard.press('Enter');
  await expect(settings).toBeHidden();
  await expect(settingsButton).toBeFocused();

  const gameControls = page.locator('#game-controls');
  await gameControls.focus();
  await page.keyboard.press('KeyO');
  await expect(settings).toBeVisible();
  await expect(settings.getByRole('heading', { name: 'Options' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(settings).toBeHidden();
  await expect(gameControls).toBeFocused();

  await page.keyboard.press('Shift+/');
  const refresher = page.getByRole('dialog', { name: 'How to Play' });
  await expect(refresher).toBeVisible();
  await expect(refresher.getByRole('heading', { name: 'How to Play', level: 2 })).toBeFocused();
  await expect(refresher).toContainText('Prerecorded guide narration is off in Options');
  await expect(refresher.getByRole('button', { name: /narrated guide/ })).toHaveCount(0);
  await expectAxeClean(page, 'How to Play refresher');
  await refresher.getByText('Radio call transcript').click();
  await expect(refresher.locator('blockquote')).toBeVisible();
  await expect(refresher.locator('blockquote')).toHaveText(openingCall);
  await refresher.getByRole('button', { name: 'Play radio call' }).click();
  await expect(refresher.getByRole('button', { name: 'Stop radio call' })).toBeVisible();
  await expect(refresher.getByText(/Playing radio call/)).toBeVisible();
  await refresher.getByRole('button', { name: 'Stop radio call' }).click();
  await expect(refresher.getByRole('button', { name: 'Play radio call' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(refresher).toBeHidden();
  await expect(page.locator('#game-controls')).toBeFocused();

  const picker = await openMissionPicker(page);
  await page.keyboard.press('Shift+/');
  await page.keyboard.press('KeyO');
  await expect(picker).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'How to Play' })).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: 'Options' })).toHaveCount(0);
  await page.keyboard.press('Escape');

  await page.reload();
  const resumeGate = page.getByRole('dialog', { name: /Welcome back, Archivist/ });
  await expect(resumeGate).toBeVisible();
  await expect(resumeGate.getByRole('checkbox')).toHaveCount(0);
  await expect(resumeGate.getByRole('radio')).toHaveCount(0);
  await expect(resumeGate.getByRole('status')).toContainText('Archive synchronized');
  await expectAxeClean(page, 'returning-player launch gate');

  const resume = resumeGate.getByRole('button', { name: 'Resume aboard Alexandria' });
  await expect(resume).toBeEnabled();
  await expect(resume).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(resumeGate).toBeHidden();
  await expect(page.locator('#game-controls')).toBeFocused();

  await page.getByRole('button', { name: 'Options' }).click();
  const persistedSettings = page.getByRole('dialog', { name: 'Options' });
  await expect(persistedSettings.getByRole('radio', { name: 'Reduce motion' })).toBeChecked();
  await expect(persistedSettings.getByRole('checkbox', { name: /Narration/ })).not.toBeChecked();
  await expect(persistedSettings.getByRole('slider', { name: 'Master volume' })).toHaveValue('0.35');
  await persistedSettings.getByRole('button', { name: 'Done' }).click();

  page.once('dialog', (confirmation) => confirmation.accept());
  await page.getByRole('button', { name: 'Start a new game from the beginning' }).click();
  const resetGuide = page.getByRole('dialog', { name: 'How to Play' });
  await expect(resetGuide).toBeVisible();
  await resetGuide.getByRole('button', { name: 'Begin recovery mission' }).click();
  await page.getByRole('button', { name: 'Options' }).click();
  const resetSettings = page.getByRole('dialog', { name: 'Options' });
  await expect(resetSettings.getByRole('radio', { name: 'Reduce motion' })).toBeChecked();
  await expect(resetSettings.getByRole('checkbox', { name: /Narration/ })).not.toBeChecked();
  await expect(resetSettings.getByRole('slider', { name: 'Master volume' })).toHaveValue('0.35');
});

test('@cross-browser @smoke reaches a themed surface without relying on the E2E bridge', async ({ page }) => {
  await launchToShip(page, { seed: 'remote-smoke' });
  const picker = await openMissionPicker(page);
  const cathedral = picker.getByRole('article').filter({ hasText: 'Cathedral of the Last Canticle' });
  const depart = cathedral.getByRole('button', { name: /Beam down$/ });
  await depart.focus();
  await page.keyboard.press('Enter');
  await expect(picker).toBeHidden();
  await expect(page.getByRole('log', { name: 'Game event log' })).toContainText(
    'Arrived at Cathedral of the Last Canticle',
  );
});

test('mission picker traps focus, is data-driven, and restores focus on Escape', async ({ page }) => {
  await launchToShip(page, { seed: 'picker-focus' });
  const picker = await openMissionPicker(page);

  await expect(picker.locator('article')).toHaveCount(6);
  await expect(picker.getByRole('heading', { name: 'The Ruined Scriptorium' })).toBeVisible();
  await expect(picker.getByRole('heading', { name: 'Cathedral of the Last Canticle' })).toBeVisible();
  await expect(picker.getByRole('heading', { name: 'East Branch Public Library' })).toBeVisible();
  await expect(picker.getByRole('heading', { name: 'The Overgrown Athenaeum' })).toBeVisible();
  await expect(picker.getByRole('status')).toHaveText('Page 1 of 2');
  await expect(picker.getByRole('button', { name: 'Previous page' })).toBeDisabled();
  const first = picker.getByRole('button', { name: /^East Branch Public Library, [2-4] fragments\. Beam down$/ });
  await expect(first).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(picker.getByRole('button', { name: /^The Overgrown Athenaeum,/ })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(picker.getByRole('button', { name: /^Union Station,/ })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(picker.getByRole('button', { name: /^The Last Opera House,/ })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(picker.getByRole('button', { name: 'Hide notes for The Last Opera House' })).toBeInViewport();
  const opera = picker.getByRole('article', { name: 'The Last Opera House' });
  await expect(opera.getByText('Objective', { exact: true })).toBeInViewport();
  await expectAxeClean(page, 'mission picker');
  await picker.getByRole('button', { name: 'Next page' }).click();
  await expect(picker.getByRole('status')).toHaveText('Page 2 of 2');
  await expect(picker.getByRole('button', { name: 'Next page' })).toBeDisabled();
  await expect(picker.getByRole('button', { name: /^The Aurora Observatory,/ })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(picker.getByRole('button', { name: /^Maple Street Middle School,/ })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(picker.getByRole('button', { name: /^Riverside Rec Center,/ })).toBeFocused();
  await expectAxeClean(page, 'second destination page');
  await page.keyboard.press('PageUp');
  await expect(first).toBeFocused();

  for (let index = 0; index < 10; index += 1) {
    await page.keyboard.press(index % 2 === 0 ? 'Tab' : 'Shift+Tab');
    const focusInside = await page.evaluate(() => {
      const active = document.activeElement;
      return Boolean(active?.closest('[role="dialog"]'));
    });
    expect(focusInside).toBe(true);
  }

  const repeatProtection = await picker.evaluate((dialog) => {
    const controls = Array.from(dialog.querySelectorAll<HTMLElement>('button:enabled, [href], input, summary'));
    const first = controls[0];
    const last = controls.at(-1);
    if (!first || !last) throw new Error('Mission picker has no focusable controls');

    last.focus();
    const forward = new KeyboardEvent('keydown', {
      key: 'Tab',
      repeat: true,
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(forward);
    const forwardStayedInside = dialog.contains(document.activeElement);

    first.focus();
    const backward = new KeyboardEvent('keydown', {
      key: 'Tab',
      shiftKey: true,
      repeat: true,
      bubbles: true,
      cancelable: true,
    });
    document.dispatchEvent(backward);

    return {
      forwardPrevented: forward.defaultPrevented,
      forwardStayedInside,
      backwardPrevented: backward.defaultPrevented,
      backwardStayedInside: dialog.contains(document.activeElement),
    };
  });
  expect(repeatProtection).toEqual({
    forwardPrevented: true,
    forwardStayedInside: true,
    backwardPrevented: true,
    backwardStayedInside: true,
  });

  await page.keyboard.press('Escape');
  await expect(picker).toBeHidden();
  await expect(page.locator('#game-controls')).toBeFocused();
});

test('the picker holds its fragment count through a page turn and an unseeded landing', async ({ page }) => {
  await launchToShip(page, { seed: '' });
  const picker = await openMissionPicker(page);
  // Move past East Branch to a destination whose total includes a vault.
  await expect(picker.getByRole('button', { name: /^East Branch Public Library,/ })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  const scriptorium = picker.getByRole('article', { name: 'The Ruined Scriptorium' });
  const count = scriptorium.getByText(/^\d+ fragments$/);
  await expect(scriptorium.getByRole('button', { name: /Beam down$/ })).toBeFocused();
  const preview = await count.innerText();
  const opened = await page.evaluate(() => Date.now());
  await page.keyboard.press('PageDown');
  await picker.getByRole('button', { name: 'Previous page' }).click();
  await expect(count).toHaveText(preview);

  const world = await chooseTheme(page, picker, 'scriptorium');
  expect(world.seed).toMatch(/^earth-expedition-\d+$/);
  expect(Number(world.seed.slice('earth-expedition-'.length))).toBeLessThanOrEqual(opened);
  const loose = world.entities.filter((entity) => entity.kind === 'fragment').length;
  expect(preview).toBe((loose + 1) + ' fragments');
});

for (const remaining of [1, 0]) {
  test(`the transporter reports ${remaining} remaining on a nearly complete shelf`, async ({ page }) => {
    const ids = DEFAULT_FRAGMENT_CATALOG.map(({ id }) => id);
    await page.addInitScript((collectedFragmentIds) => {
      localStorage.setItem('starship-alexandria-save', JSON.stringify({
        version: 7,
        state: {
          schemaVersion: 7, collectedFragmentIds, hasSeenHowToPlay: true, hasSeenSurfaceHints: true,
        },
      }));
    }, ids.slice(0, ids.length - remaining));
    await launchToShip(page, { returning: true });
    const picker = await openMissionPicker(page);
    const copy = remaining ? '1 fragment' : '0 fragments';
    await expect(picker.getByText(copy, { exact: true })).toHaveCount(6);
    await expect(picker.getByRole('button', { name: 'East Branch Public Library, ' + copy + '. Beam down' })).toBeFocused();
  });
}

test('narrow destination cards, notes and page controls stay within the viewport width', async ({ page }) => {
  await launchToShip(page, { seed: 'picker-narrow' });
  await page.setViewportSize({ width: 320, height: 480 });
  const picker = await openMissionPicker(page);
  await expect(picker.getByRole('button', { name: /^East Branch Public Library,/ })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(picker.getByRole('button', { name: /^The Ruined Scriptorium,/ })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(picker.getByRole('button', { name: /^Cathedral of the Last Canticle,/ })).toBeFocused();
  await page.keyboard.press('Tab');
  const notes = picker.getByRole('button', { name: 'Field notes for Cathedral of the Last Canticle' });
  await expect(notes).toBeFocused();
  await page.keyboard.press('Space');
  await expect(picker.getByText('A hymn held under fallen stone')).toBeVisible();
  const toggle = picker.getByRole('button', { name: /^Hide notes for Cathedral/ });
  await expect(toggle).toBeFocused();
  await expect(toggle).toBeInViewport();
  expect(await picker.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.keyboard.press('PageDown');
  await expect(picker.getByRole('button', { name: /^The Aurora Observatory,/ })).toBeFocused();
  expect(await picker.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('content load failure presents a keyboard-operable retry and recovers', async ({ page, browserErrors }) => {
  let failedOnce = false;
  await page.route('**/content/books.yaml', async (route) => {
    if (!failedOnce) {
      failedOnce = true;
      await route.fulfill({ status: 503, contentType: 'text/plain', body: 'Temporary archive outage' });
      return;
    }
    await route.continue();
  });

  await page.goto('/?seed=content-retry');
  const gate = page.getByRole('dialog', { name: 'How to Play' });
  await expect(gate.getByRole('alert')).toContainText('Archive loading failed');
  expect(await page.evaluate(() => window.__launchEvents?.map(({ name }) => name)))
    .toEqual(['game_load_started', 'game_load_failed']);
  const retry = gate.getByRole('button', { name: 'Retry synchronization' });
  await retry.focus();
  await page.keyboard.press('Enter');

  const recoveredGate = page.getByRole('dialog', { name: 'How to Play' });
  await expect(recoveredGate.getByRole('status')).toContainText('Archive synchronized');
  await expect(recoveredGate.getByRole('button', { name: /Begin recovery mission/ })).toBeEnabled();

  const expectedFailure = /Failed to load content|Failed to load resource.*503/i;
  for (let index = browserErrors.length - 1; index >= 0; index -= 1) {
    if (expectedFailure.test(browserErrors[index])) browserErrors.splice(index, 1);
  }
});

test('legacy saves are migrated and recalled safely to the ship', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('starship-alexandria-save', JSON.stringify({
      version: 4,
      state: {
        player: {
          id: 'legacy-archivist',
          name: 'Legacy Archivist',
          currentMapId: 'dangerous-old-expedition',
          position: { x: 41, y: 41 },
        },
        library: [{ id: 'unknown-fragment', text: 'stale excerpt body' }],
        exploration: {
          visitedMaps: ['old-map'],
          discoveredNPCs: [],
          readJournals: ['vault-clue-global'],
          totalFragmentsFound: 1,
          collectedArtifacts: [],
        },
        hasSeenWelcome: true,
        settings: { ttsEnabled: false },
      },
    }));
  });

  await launchToShip(page, { seed: 'legacy-save', returning: true });
  const library = page.getByRole('region', { name: 'Library Collection' });
  await expect(library).toBeVisible();
  await expect(library.getByRole('tab', { name: /^Library 0\/\d+$/ })).toBeVisible();
  await expect(page.getByRole('banner', { name: 'Game status' })).toContainText('Starship Alexandria - Library Deck');
});

test('Surprise Me never immediately repeats the previous destination', async ({ page }) => {
  await launchToShip(page, { seed: 'surprise-no-repeat' });
  let picker = await openMissionPicker(page);
  const first = await chooseTheme(page, picker, 'scriptorium');

  await moveToPoint(page, first.extraction);
  await expectInteractionPrompt(page, /Transporter pad/i);
  const transporter = await interact(page);
  const leave = transporter.getByRole('button', { name: /Leave anyway|Yes/ });
  await expect(leave).toBeVisible();
  await leave.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: 'Library Collection' })).toBeVisible();

  const newExpedition = page.getByRole('button', { name: 'New expedition. Enter to choose a site on Earth.', exact: true });
  await newExpedition.focus();
  await page.keyboard.press('Enter');
  picker = page.getByRole('dialog', { name: 'Choose the next recovery site' });
  await expect(picker).toBeVisible();
  const surprise = picker.getByRole('button', { name: /Surprise me/ });
  await surprise.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => {
    return Boolean((window as Window & { __STARSHIP_E2E__?: unknown }).__STARSHIP_E2E__);
  });
  expect((await readSnapshot(page)).themeId).not.toBe('scriptorium');
});
