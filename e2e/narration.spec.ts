import { expect, test } from './fixtures';
import {
  chooseTheme,
  expectInteractionPrompt,
  interact,
  launchToShip,
  moveToEntity,
  moveToPoint,
  openMissionPicker,
  planPath,
} from './support/game';

type VoiceWindow = typeof window & {
  playedVoices: Array<{ id: string; audio: HTMLMediaElement }>;
  systemSpeech: string[];
};

test.use({ launchOptions: { args: ['--disable-webgl'] } });

test.beforeEach(async ({ page }) => {
  // Detached Audio elements never reach the DOM. Count only local clips the
  // browser actually started playing, excluding preloads and failed decodes.
  await page.addInitScript(() => {
    const log = window as VoiceWindow;
    log.playedVoices = [];
    log.systemSpeech = [];
    window.speechSynthesis.speak = (utterance) => { log.systemSpeech.push(utterance.text); };

    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (this.src.startsWith(location.origin + '/audio/voices/')) {
        this.addEventListener('playing', () => {
          const file = new URL(this.currentSrc).pathname.split('/').pop()!;
          log.playedVoices.push({ id: file.replace(/\.(mp3|ogg)$/, ''), audio: this });
        }, { once: true });
      }
      return play.call(this);
    };
  });
});

test('resume speaks the saved stop once after the audio gate and never starts a conversation', async ({ page }) => {
  await launchToShip(page);
  await page.keyboard.press('k');
  await expect(page.getByRole('dialog')).toContainText('Kit Finch');
  await page.reload();
  const resume = page.getByRole('button', { name: 'Resume aboard Alexandria' });
  await expect(resume).toBeEnabled();
  const played = () => page.evaluate(() => (window as VoiceWindow).playedVoices.map(({ id }) => id));
  expect(await played()).toEqual([]);
  await resume.press('Enter');
  await expect.poll(played).toEqual([
    'nav.ship.rooms.archive', 'nav.ship.stops.kit', 'nav.ship.actions.talkkit', 'nav.ship.controls.interact',
  ]);
  await expect(page.locator('#game-controls')).toBeFocused();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('a failed stop write announces the same warning as the visible alert', async ({ page }) => {
  await launchToShip(page);
  const lastGood = await page.evaluate(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === 'starship-alexandria-save') throw new DOMException('Full', 'QuotaExceededError');
      set.call(this, name, value);
    };
    return localStorage.getItem('starship-alexandria-save');
  });
  await page.keyboard.press('m');
  await page.getByRole('button', { name: 'Walk to Reading desk' }).press('Enter');
  await expect(page.getByRole('alert').filter({ hasText: 'Your last save is unchanged' })).toBeVisible();
  const played = () => page.evaluate(() => (window as VoiceWindow).playedVoices
    .map(({ id }) => id).filter(id => id.startsWith('nav.ship.save.') && id !== 'nav.ship.save.center'));
  await expect.poll(played, { timeout: 30_000 }).toEqual(['nav.ship.save.unchanged', 'nav.ship.save.temporary']);
  expect(await page.evaluate(() => localStorage.getItem('starship-alexandria-save'))).toBe(lastGood);
});

test('a protected save stays silent at the gate, then warns after the floor directions', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('starship-alexandria-save', 'malformed');
    localStorage.setItem('starship-alexandria-opening', 'seen');
  });
  await page.goto('/');
  const start = page.getByRole('button', { name: 'Begin recovery mission' });
  await expect(start).toBeEnabled();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('The original was left untouched');
  const played = () => page.evaluate(() => (window as VoiceWindow).playedVoices.map(({ id }) => id));
  expect(await played()).toEqual([]);
  await start.press('Enter');
  await expect.poll(played, { timeout: 30_000 }).toEqual([
    'nav.ship.save.center', 'story.deck.walk', 'nav.ship.save.unreadable', 'nav.ship.save.temporary',
  ]);
  expect(await page.evaluate(() => localStorage.getItem('starship-alexandria-save'))).toBe('malformed');
});

test('the transporter reminder plays on consecutive landings at the same pad', async ({ page }) => {
  await launchToShip(page, { seed: 'archive-17' });
  for (const visit of [1, 2]) {
    await chooseTheme(page, await openMissionPicker(page), 'scriptorium');
    await page.waitForFunction(() => window.__STARSHIP_E2E__?.inputReady);
    await page.locator('#game-controls').focus();
    const transporter = await interact(page);
    await transporter.getByRole('button', { name: /Leave anyway/ }).click();
    await expect.poll(() => page.evaluate(() => (window as VoiceWindow).playedVoices
      .filter(({ id }) => id === 'story.deck.pad').length)).toBe(visit);
  }
});

test('the room announces a locked safe before the player reaches it or finds the clue', async ({ page }) => {
  await launchToShip(page, { seed: 'safe-355' });
  const site = await chooseTheme(page, await openMissionPicker(page), 'scriptorium');
  const safe = site.vault!.position;
  const zone = site.cells[safe.y][safe.x].zoneId;
  const entrance = planPath(site, safe, 'adjacent').find(({ to }) => site.cells[to.y][to.x].zoneId === zone)!.to;
  expect(Math.abs(entrance.x - safe.x) + Math.abs(entrance.y - safe.y)).toBeGreaterThan(1);

  const locked = 'nav.vault-locked.archive-safe';
  const cues = () => page.evaluate(() => (window as VoiceWindow).playedVoices
    .map(({ id }) => id).filter(id => id.startsWith('nav.vault-') || id.startsWith('nav.bearing.')));
  await moveToPoint(page, entrance);
  await expect(page.getByRole('log')).toContainText(/a locked archive safe/i);
  await expect.poll(cues).toEqual([locked]);

  // Three more steps put the safe immediately west of the player.
  await moveToPoint(page, { x: safe.x + 1, y: safe.y });
  await expectInteractionPrompt(page, /locked archive safe/i);
  await expect.poll(cues).toEqual([locked, locked, 'nav.bearing.west']);
});

test('recorded choices, books, journals and vault digits play without system speech', async ({ page }) => {
  if (process.env.CI) test.setTimeout(240_000);

  const expectSequence = async (...ids: string[]) => {
    const latest = () => page.evaluate(
      (count) => (window as VoiceWindow).playedVoices.slice(-count).map(({ id }) => id),
      ids.length,
    );
    await expect.poll(latest, { timeout: 30_000 }).toEqual(ids);
  };
  const latestAudio = () => page.evaluateHandle(() => (window as VoiceWindow).playedVoices.at(-1)!.audio);
  const returnToGame = async (key = 'Escape') => {
    await page.keyboard.press(key);
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.locator('#game-controls')).toBeFocused();
  };

  // Nineteen steps from the pad to Milton, the diary and a repeated digit.
  await launchToShip(page, { seed: 'listen-1675' });
  const site = await chooseTheme(page, await openMissionPicker(page), 'scriptorium');
  await moveToPoint(page, site.extraction);
  await expectInteractionPrompt(page, /Transporter pad/i);
  await interact(page);
  await expectSequence('story.transporter.none', 'story.choice.y.leave-anyway', 'story.choice.n.keep-searching');
  await returnToGame('n');

  await moveToEntity(page, 'fragment');
  const reader = await interact(page);
  await expect(reader).toContainText('The Invocation');
  await expectSequence('book.paradise-lost-book-1');
  // Follow the original element so restarting with a fresh one fails this check.
  const book = await latestAudio();
  const elapsed = () => book.evaluate((audio) => audio.currentTime);
  await expect.poll(elapsed).toBeGreaterThan(0.3);
  await reader.getByRole('button', { name: 'Pause narration' }).press('Enter');
  expect(await book.evaluate((audio) => audio.paused)).toBe(true);
  const bookmark = await elapsed();
  await reader.getByRole('button', { name: 'Resume narration' }).press('Enter');
  await expect.poll(elapsed).toBeGreaterThan(bookmark);
  await returnToGame();
  expect(await book.evaluate((audio) => audio.paused)).toBe(true);
  await expect.poll(elapsed).toBe(0);

  await moveToEntity(page, 'journal');
  const diary = await interact(page);
  const entry = 'story.journal-diary-1.0';
  await expect(diary).toContainText('March 14');
  await expectSequence(entry);
  const firstRead = await latestAudio();
  await expect.poll(() => firstRead.evaluate((audio) => audio.currentTime)).toBeGreaterThan(0.3);
  await diary.getByRole('button', { name: 'Stop narration' }).press('Enter');
  expect(await firstRead.evaluate((audio) => audio.paused)).toBe(true);
  await diary.getByRole('button', { name: 'Play narration' }).press('Enter');
  await expectSequence(entry, entry);
  // Honour the recorded Space instruction when a keyboard user has
  // just replayed a journal line, even with focus on the playback button.
  await expectSequence(entry, 'story.controls.continue');
  await expect(diary.getByRole('button', { name: 'Continue' })).toBeFocused();
  await page.keyboard.press('Space');
  await expect(diary).toContainText('March 15');
  await expectSequence('story.journal-diary-1.1');
  await returnToGame();

  await moveToEntity(page, 'clue');
  const clue = await interact(page);
  const code = clue.locator('.dialogue-box__code');
  await expect(code).toHaveText(/^\d-\d-\d-\d\.$/);
  const digits = (await code.innerText()).slice(0, -1).split('-');
  await expectSequence(
    'story.vault.scriptorium.clue.0.0',
    ...digits.map((digit) => 'nav.number.' + digit),
    'story.controls.continue',
  );
  await returnToGame();
  await page.keyboard.press('i');
  const summary = page.getByRole('dialog', { name: 'Dialogue' });
  await expect(summary).toContainText('Area explored');
  const text = await summary.innerText();
  const remaining = text.match(/(\d+) book fragments? remaining/i);
  const count = text.match(/Collection progress: (\d+) of (\d+)/i);
  const percent = text.match(/Area explored: (\d+) percent/i);
  expect(remaining && count && percent).toBeTruthy();
  await expectSequence(
    'nav.remaining.' + remaining![1],
    'nav.inside',
    'nav.collection',
    'nav.number.' + count![1],
    'nav.total.' + count![2],
    'nav.explored',
    'nav.number.' + percent![1],
    'nav.percent',
    'story.controls.close',
  );
  await returnToGame();
  expect(await page.evaluate(() => (window as VoiceWindow).systemSpeech)).toEqual([]);
});

test('inventory starts its recorded summary automatically and stops when closed', async ({ page }) => {
  await launchToShip(page);
  await page.keyboard.press('i');
  const played = () => page.evaluate(() => (window as VoiceWindow).playedVoices
    .filter(({ id }) => id.startsWith('nav.ship.inventory.')).map(({ id }) => id));
  await expect.poll(played, { timeout: 30_000 }).toEqual([
    'nav.ship.inventory.intro', 'nav.ship.inventory.emptypack',
    'nav.ship.inventory.emptygear', 'nav.ship.inventory.emptyfinds',
  ]);
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => (window as VoiceWindow).playedVoices
    .every(({ id, audio }) => !id.startsWith('nav.ship.inventory.') || audio.paused))).toBe(true);
});

test('inventory reads the pack, charm and identified find on request with automatic narration off', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('starship-alexandria-save', JSON.stringify({
      version: 8,
      state: {
        schemaVersion: 8, collectedFragmentIds: [], hasSeenHowToPlay: true,
        settings: { narrationEnabled: false },
        inventory: {
          pack: [null, null, null, null, null, { id: 'soup', quantity: 2 }],
          equipped: { weapon: null, armor: null, charm: 'book-clasp' },
          thimble: 'identified',
        },
      },
    }));
  });
  await launchToShip(page, { returning: true });
  await page.keyboard.press('i');
  const inventory = page.getByRole('dialog', { name: 'Inventory' });
  await expect(inventory).toContainText('Kit’s thimble');
  const played = () => page.evaluate(() => (window as VoiceWindow).playedVoices
    .map(({ id }) => id).filter(id => id.startsWith('nav.ship.inventory.') || id.startsWith('nav.number.')));
  const play = inventory.getByRole('button', { name: 'Play narration' });
  await expect(play).toBeVisible();
  expect(await played()).toEqual([]);
  await play.press('Enter');
  await expect.poll(played, { timeout: 45_000 }).toEqual([
    'nav.ship.inventory.intro', 'nav.number.1', 'nav.ship.inventory.pack', 'nav.ship.inventory.slot', 'nav.number.6',
    'nav.ship.inventory.soup', 'nav.ship.inventory.quantity', 'nav.number.2',
    'nav.ship.inventory.charm', 'nav.ship.inventory.book-clasp', 'nav.ship.inventory.finds', 'nav.ship.inventory.identified',
  ]);
  await inventory.getByRole('button', { name: 'Stop narration' }).press('Space');
  await expect(play).toBeFocused();
  expect(await page.evaluate(() => (window as VoiceWindow).systemSpeech)).toEqual([]);
});

test('the directory yields to a guided arrival, which yields to conversation', async ({ page }) => {
  await launchToShip(page);
  const heard = () => page.evaluate(() => (window as VoiceWindow).playedVoices.map(({ id }) => id));
  await page.keyboard.press('m');
  const directory = page.getByRole('dialog', { name: 'Ship directory' });
  await expect.poll(heard).toContain('nav.ship.descriptions.archive');
  const directions = await page.evaluateHandle(() => (window as VoiceWindow).playedVoices.at(-1)!.audio);
  await directory.getByRole('button', { name: 'Walk to Kit’s bench' }).press('Enter');
  await expect.poll(() => directions.evaluate((audio) => audio.paused)).toBe(true);
  await expect.poll(heard).toContain('nav.ship.actions.talkkit');
  const spoken = await heard();
  expect(spoken).toContain('nav.ship.stops.kit');
  expect(spoken).not.toContain('story.deck.kit');
  const arrival = await page.evaluateHandle(() => (window as VoiceWindow).playedVoices.at(-1)!.audio);
  await page.keyboard.press('e');
  await expect(page.getByRole('dialog')).toContainText('Kit Finch');
  await expect.poll(() => arrival.evaluate((audio) => audio.paused)).toBe(true);
  expect(await page.evaluate(() => (window as VoiceWindow).systemSpeech)).toEqual([]);
});

test('passage directions cancel on arrival and the window description can be replayed', async ({ page }) => {
  await launchToShip(page);
  const room = 'nav.ship.rooms.passage';
  const view = 'nav.ship.views.passage';
  const walk = async (name: string) => {
    await page.keyboard.press('m');
    await page.getByRole('button', { name: 'Walk to ' + name }).press('Enter');
    await expect(page.locator('#deck-panel').getByRole('button', { name: new RegExp(name) })).toBeVisible();
  };
  const timesPlayed = (line: string) => page.evaluate((cue) =>
    (window as VoiceWindow).playedVoices.filter(({ id }) => id === cue).length, line);
  await walk('Glass passage door');
  await page.keyboard.press('e');
  await expect.poll(() => timesPlayed(room)).toBe(1);
  await page.keyboard.press('e');
  await expect.poll(() => page.evaluate(() => (window as VoiceWindow).playedVoices.at(-1)?.id))
    .toBe('nav.ship.rooms.archive');
  await page.keyboard.press('e');
  await expect.poll(() => timesPlayed(room)).toBe(2);
  await walk('Passage window');
  await expect.poll(() => timesPlayed('nav.ship.controls.interact')).toBeGreaterThan(0);
  await page.keyboard.press('e');
  await page.getByRole('button', { name: 'Watch the ships', exact: true }).press('Enter');
  await expect.poll(() => timesPlayed(view)).toBe(1);
  const dialog = page.getByRole('dialog', { name: 'Dialogue' });
  await dialog.getByRole('button', { name: 'Stop narration' }).press('Enter');
  await dialog.getByRole('button', { name: 'Play narration' }).press('Enter');
  await expect.poll(() => timesPlayed(view)).toBe(2);
  await page.keyboard.press('Escape');
  await expect(page.locator('#game-controls')).toBeFocused();
  await expect.poll(() => page.evaluate(() => (window as VoiceWindow).playedVoices
    .filter(({ audio }) => !audio.paused).map(({ id }) => id))).toEqual([]);
  expect(await page.evaluate(() => (window as VoiceWindow).systemSpeech)).toEqual([]);
});
