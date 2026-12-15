import { expect, test } from './fixtures';
import { launchToShip } from './support/game';

test.use({ launchOptions: { args: ['--disable-webgl'] } });

type ArchiveWindow = typeof window & { recordings: HTMLMediaElement[] };

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const recordings = (window as ArchiveWindow).recordings = [] as HTMLMediaElement[];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (this.src.includes('/audio/voices/story/')) {
        this.addEventListener('playing', () => recordings.push(this), { once: true });
      }
      return play.call(this);
    };
  });
});

test('archive notes and keepsakes play on request even when automatic narration is off', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('starship-alexandria-save', JSON.stringify({
      version: 7,
      state: {
        schemaVersion: 7,
        hasSeenHowToPlay: true,
        collectedFragmentIds: ['inferno-stars'],
        exploration: { collectedArtifacts: ['artifact-locket', 'artifact-drawing'] },
        settings: { narrationEnabled: false },
      },
    }));
  });
  await launchToShip(page, { returning: true });
  await page.keyboard.press('l');
  const archive = page.getByRole('dialog', { name: 'The Alexandria Archives' });
  const active = () => page.evaluate(() => (window as ArchiveWindow).recordings
    .filter((audio) => !audio.paused)
    .map((audio) => audio.currentSrc.split('/').pop()!.replace(/\.(mp3|ogg)$/, '')));

  const note = archive.getByRole('button', { name: 'Play archivist’s note' });
  await expect(note).toBeVisible();
  await expect.poll(active).toEqual([]);
  await note.press('Enter');
  await expect.poll(active).toEqual(['story.archive.inferno']);
  await archive.getByRole('button', { name: 'Read The Stars Again' }).press('Enter');
  await expect(archive).toBeHidden();
  await expect.poll(active).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(note).toBeVisible();

  await archive.getByRole('tab', { name: /Curiosities/ }).press('Enter');
  const locket = archive.getByRole('button', { name: 'Play description of Tarnished Locket' });
  await locket.press('Enter');
  await expect.poll(active).toEqual(['story.artifact-locket']);
  const examine = archive.getByRole('button', { name: 'Examine Tarnished Locket' });
  await examine.press('Enter');
  await expect(archive.getByRole('button', { name: 'Open locket' })).toBeVisible();
  await expect.poll(active).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(examine).toBeFocused();
  await locket.press('Enter');
  await expect.poll(active).toEqual(['story.artifact-locket']);
  await archive.getByRole('button', { name: "Play description of Child's Drawing" }).press('Enter');
  await expect.poll(active).toEqual(['story.artifact-drawing']);
  await expect(locket).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(archive).toBeHidden();
  await expect.poll(active).toEqual([]);
});

test('a new player can listen to the empty cabinet hint and stop it with Space', async ({ page }) => {
  await launchToShip(page);
  await page.keyboard.press('l');
  await page.getByRole('tab', { name: /Curiosities/ }).press('Enter');
  const hint = page.getByRole('button', { name: 'Play keepsake hint' });
  await hint.press('Space');
  const audio = () => page.evaluate(() => (window as ArchiveWindow).recordings.at(-1)?.paused);
  await expect.poll(audio).toBe(false);
  await page.getByRole('button', { name: 'Stop keepsake hint' }).press('Space');
  await expect.poll(audio).toBe(true);
  await expect(hint).toBeFocused();
});
