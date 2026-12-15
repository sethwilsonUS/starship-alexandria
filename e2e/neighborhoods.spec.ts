import { DEFAULT_FRAGMENT_CATALOG, EXPEDITION_THEMES } from '../src/game/expeditions/contentIndex';
import { expect, test } from './fixtures';
import {
  chooseTheme, expectInteractionPrompt, interact, launchToShip, moveToEntity, moveToPoint, openMissionPicker,
} from './support/game';

// Keep the keyboard circuits short on software CI. The visual suite covers WebGL.
test.use({ launchOptions: { args: ['--disable-webgl'] } });
type VoiceWindow = typeof window & { played: string[] };

const trips = [
  { site: 'school', seed: 'paperback-76', person: 'dot', excerpt: 'treasure-island-inn' },
  { site: 'library', seed: 'paperback-45', person: 'walter', excerpt: 'holmes-goose' },
  { site: 'rec', seed: 'paperback-275', person: 'denise', excerpt: 'willows-toad' },
  { site: 'depot', seed: 'paperback-100', person: 'benji', excerpt: 'time-machine-arrival' },
] as const;

for (const { site, seed, person, excerpt } of trips) {
  const { title } = EXPEDITION_THEMES[site];
  test(`${title} matches the preview and brings a voiced page back without a vault`, async ({ page }) => {
    // Only count local recordings that reached playback, including detached Audio elements.
    await page.addInitScript(() => {
      const played: string[] = [];
      (window as VoiceWindow).played = played;
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        if (this.src.startsWith(location.origin + '/audio/voices/')) {
          this.addEventListener('playing', () => {
            const file = new URL(this.currentSrc).pathname.split('/').pop()!;
            played.push(file.replace(/\.(mp3|ogg)$/, ''));
          }, { once: true });
        }
        return play.call(this);
      };
    });
    const expectPlayed = (id: string) =>
      expect.poll(() => page.evaluate(() => (window as VoiceWindow).played)).toContain(id);
    const close = async () => {
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toBeHidden();
      await expect(page.locator('#game-controls')).toBeFocused();
    };

    // An older shelf can finish the collection with a single loose page at Booked Solid.
    const lastPage = site === 'depot';
    if (lastPage) {
      const shelf = DEFAULT_FRAGMENT_CATALOG.map(({ id }) => id).filter((id) => id !== excerpt);
      await page.addInitScript((collectedFragmentIds) => {
        const key = 'starship-alexandria-save';
        if (localStorage.getItem(key)) return;
        localStorage.setItem(key, JSON.stringify({
          version: 6,
          state: { schemaVersion: 6, collectedFragmentIds, hasSeenWelcome: true, hasSeenSurfaceHints: true },
        }));
      }, shelf);
    }
    await launchToShip(page, { seed, returning: lastPage });
    const picker = await openMissionPicker(page);
    await picker.getByRole('button', { name: /Beam down$/ }).first().press('PageDown');
    const card = picker.getByRole('article', { name: title });
    const count = await card.getByText(/^\d+ fragments?$/).innerText();
    await expect(card.getByRole('button', { name: `${title}, ${count}. Beam down` })).toBeVisible();
    const world = await chooseTheme(page, picker, site);
    const pages = world.entities.filter((e) => e.kind === 'fragment').length;
    expect(count).toBe(pages === 1 ? '1 fragment' : `${pages} fragments`);
    if (lastPage) expect(pages).toBe(1);
    else expect(pages).toBeGreaterThanOrEqual(2);
    const hud = page.getByRole('banner', { name: 'Game status' });
    await expect(hud).toContainText(`${pages} left here`);

    await moveToEntity(page, 'npc', 'adjacent');
    const conversation = await interact(page);
    await expect(conversation).toHaveAttribute('data-survivor', person);
    await expectPlayed(`npc.${person}.first-meet.0`);
    await close();

    const entries = {
      school: ['the locker hall', /yearbook/, 'journal-school-yearbook'],
      library: ['the returns desk', /Haven, assistant branch manager/, 'journal-library-haven'],
      depot: ['Booked Solid', /Under the cash tray/, 'journal-depot-cashbox'],
    } as const;
    if (site !== 'rec') {
      const [room, title, journal] = entries[site];
      await moveToEntity(page, 'journal');
      await expect(hud).toContainText(room);
      await expectInteractionPrompt(page, title);
      await interact(page);
      await expectPlayed('story.' + journal + '.0');
      await close();
    }

    if (site === 'library') {
      // Haven is beside the journal. Crossing his tile on the way to Walter
      // can play the invitation earlier, so require it again after reading.
      await expectInteractionPrompt(page, /Pet Haven/);
      await expect.poll(() => page.evaluate(() => {
        const { played } = window as VoiceWindow;
        return played.slice(played.lastIndexOf('story.journal-library-haven.0') + 1);
      })).toContain('nav.pet');
      await page.keyboard.press('e');
      await expect(page.getByRole('log', { name: 'Game event log' }))
        .toContainText('Haven leans into your hand and purrs.');
      await expectPlayed('nav.petted');
      await expect(page.getByRole('dialog')).toBeHidden();
      await expect(page.locator('#game-controls')).toBeFocused();
      await expect(hud).toContainText(`${pages} left here`);
    }

    await moveToEntity(page, 'fragment');
    if (lastPage) await expect(hud).toContainText('Booked Solid');
    const reader = await interact(page);
    await expectPlayed('book.' + excerpt);
    if (lastPage) await expect(reader).toHaveAccessibleDescription(/All fragments recovered in this area/);
    await close();
    await expect(hud).toContainText(`${pages - 1} left here`);

    if (site === 'library') {
      // On the way back from the shelves, use the on-screen prompt at the
      // same spot. Petting Haven must not consume him or reopen the journal.
      const desk = world.entities.find((entry) => entry.id === 'journal-library-haven')!;
      await moveToPoint(page, desk.position);
      const prompt = await expectInteractionPrompt(page, /Pet Haven/);
      await prompt.getByRole('button', { name: /Pet Haven/ }).click();
      await expect.poll(() => page.evaluate(() =>
        (window as VoiceWindow).played.filter((id) => id === 'nav.petted').length,
      )).toBe(2);
      await expect(page.locator('#game-controls')).toBeFocused();
    }

    await moveToPoint(page, world.extraction);
    const pad = await interact(page);
    await expect(pad).toContainText(lastPage ? 'thoroughly explored' : `still hold ${pages - 1}`);
    await page.keyboard.press('y');
    if (lastPage) {
      await expect(page.getByRole('dialog')).toContainText('The final fragment is aboard');
      await launchToShip(page, { seed, returning: true });
      await expect(page.getByRole('button', { name: /Epilogue/ })).toBeVisible();
      const complete = await openMissionPicker(page);
      await complete.getByRole('button', { name: /Beam down$/ }).first().press('PageDown');
      await expect(complete.getByRole('button', { name: 'Union Station, 0 fragments, last visited. Beam down' })).toBeVisible();
    } else {
      await expect(page.getByRole('tab', { name: /^Library 1\// })).toBeVisible();
    }
  });
}

test('Haven settles on the returns cart and leaves navigation alone @motion', async ({ page }) => {
  await launchToShip(page, { seed: 'theme-library' });
  const arrival = await chooseTheme(page, await openMissionPicker(page), 'library');
  expect(arrival.motionEnabled).toBe(true);
  await page.waitForFunction(() => window.__STARSHIP_E2E__?.havenPerch === 'returnCart');
  expect(await page.evaluate(() => window.__STARSHIP_E2E__?.player)).toEqual(arrival.player);
  await moveToEntity(page, 'journal');
  await expectInteractionPrompt(page, /Haven, assistant branch manager/);
});
