import voiceManifest from '../public/audio/voices/manifest.json';
import { test, expect } from './fixtures';
import {
  chooseTheme,
  interact,
  launchToShip,
  moveToEntity,
  moveToPoint,
  openMissionPicker,
} from './support/game';

type VoiceWindow = typeof window & { playedVoices: HTMLMediaElement[] };

// Keep the longer walk off software WebGL. cast.spec.ts tests portraits with WebGL.
test.use({ launchOptions: { args: ['--disable-webgl'] } });

test('the same survivor speaks through all four stages, with optional playback when narration is off', async ({
  page,
}) => {
  if (process.env.CI) test.setTimeout(240_000);
  // The game uses detached Audio elements. Observe actual playback without
  // faking a successful load or depending on a short-lived button state.
  await page.addInitScript(() => {
    const voices: HTMLMediaElement[] = [];
    (window as VoiceWindow).playedVoices = voices;
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      if (this.src.includes('/audio/voices/npc/')) {
        this.addEventListener('playing', () => voices.push(this), { once: true });
      }
      return play.call(this);
    };
  });

  // This route takes 57 real steps from the pad to Martha, the catalog
  // card and the vault, including both trips back to her.
  await launchToShip(page, { seed: 'cast-2451' });
  const expedition = await chooseTheme(page, await openMissionPicker(page), 'scriptorium');
  const dialogue = page.getByRole('dialog', { name: 'Dialogue' });
  const expected: string[] = [];
  const played = () =>
    page.evaluate(() =>
      (window as VoiceWindow).playedVoices.map((audio) => new URL(audio.currentSrc).pathname),
    );
  const close = async () => {
    await page.keyboard.press('Escape');
    await expect(dialogue).toBeHidden();
    await expect(page.locator('#game-controls')).toBeFocused();
  };
  const listen = async (stage: string, manual = false) => {
    await interact(page);
    await expect(dialogue).toHaveAttribute('data-survivor', 'martha');
    if (manual) {
      const play = dialogue.getByRole('button', { name: 'Play narration' });
      await expect(play).toBeInViewport({ ratio: 1 });
      await expect(dialogue.getByRole('button', { name: 'Continue' })).toBeInViewport({ ratio: 1 });
      expect(await played()).toEqual(expected);
      await play.press('Enter');
      await expect(dialogue.getByRole('button', { name: 'Stop narration' })).toBeInViewport({ ratio: 1 });
    }
    const id = `npc.martha.${stage}.0`;
    const recording = voiceManifest.clips.find((clip) => clip.lineId === id);
    if (!recording) throw new Error(`Missing voice clip for ${id}`);
    expected.push(recording.path);
    await expect.poll(played).toEqual(expected);
    await close();
    await expect
      .poll(() => page.evaluate(() => (window as VoiceWindow).playedVoices.every((audio) => audio.paused)))
      .toBe(true);
  };

  await moveToEntity(page, 'npc', 'adjacent');
  await listen('first-meet');
  await listen('return');
  await moveToEntity(page, 'clue');
  await interact(page);
  await close();
  await moveToEntity(page, 'npc', 'adjacent');
  await listen('return-with-clue');
  await moveToPoint(page, expedition.vault!.position, 'adjacent');
  await interact(page);
  await close();
  await moveToEntity(page, 'npc', 'adjacent');
  await listen('post-vault');

  await page.keyboard.press('KeyO');
  const settings = page.getByRole('dialog', { name: 'Options' });
  const narration = settings.getByRole('checkbox', { name: /Narration/ });
  await narration.press('Space');
  await expect(narration).not.toBeChecked();
  await page.keyboard.press('Escape');
  await expect(settings).toBeHidden();
  await expect(page.locator('#game-controls')).toBeFocused();
  await page.setViewportSize({ width: 512, height: 384 });
  await listen('post-vault', true);
  await page.keyboard.press('KeyO');
  await expect(settings).toBeVisible();
  await expect(narration).not.toBeChecked();
});
