import type { Page } from '@playwright/test';
import { DEFAULT_FRAGMENT_CATALOG, EXPEDITION_THEMES } from '../src/game/expeditions/contentIndex';
import { expect, test } from './fixtures';
import {
  chooseTheme, expectInteractionPrompt, findDestinationCard, interact, launchToShip, moveToEntity, moveToPoint, openMissionPicker,
} from './support/game';

// Keep the keyboard circuits short on software CI. The visual suite covers WebGL.
test.use({ launchOptions: { args: ['--disable-webgl'] } });
type VoiceWindow = typeof window & { played: string[] };

const petEvents = (page: Page) =>
  page.evaluate(() => window.__launchEvents!.filter(({ name }) => name === 'haven_petted'));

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
    const card = await findDestinationCard(picker, site);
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
      school: ['the seventh-grade wing', /yearbook/, 'journal-school-yearbook'],
      library: ['the circulation desk', /Haven, assistant branch manager/, 'journal-library-haven'],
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
      expect(await petEvents(page)).toEqual([]);
      await page.keyboard.press('e');
      await expect(page.getByRole('log', { name: 'Game event log' }))
        .toContainText('Haven leans into your hand and purrs.');
      await expectPlayed('nav.petted');
      expect(await petEvents(page)).toEqual([{ name: 'haven_petted' }]);
      expect(await page.evaluate(() => window.__STARSHIP_E2E__?.cameraZoom)).toBe(1);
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
      expect(await petEvents(page)).toEqual([{ name: 'haven_petted' }]);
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
      const station = await findDestinationCard(complete, site);
      await expect(station.getByRole('button', { name: 'Union Station, 0 fragments, last visited. Beam down' })).toBeVisible();
    } else {
      await expect(page.getByRole('tab', { name: /^Library 1\// })).toBeVisible();
    }
  });
}

test('petting Haven frames both faces and releases the camera without moving the player @motion', async ({ page }) => {
  await launchToShip(page, { seed: 'theme-library' });
  const arrival = await chooseTheme(page, await openMissionPicker(page), 'library');
  // Wait beside the cart, his first stop even on a slow renderer.
  const spot = { x: arrival.player.x - 2, y: arrival.player.y - 1 };
  await moveToPoint(page, spot);
  await page.waitForFunction(() => window.__STARSHIP_E2E__?.havenPerch === 'returnCart');
  await expectInteractionPrompt(page, /Pet Haven/);
  await page.keyboard.press('e');
  await page.waitForFunction(() => window.__STARSHIP_E2E__!.cameraZoom > 1.7);
  expect(await page.evaluate(() => window.__STARSHIP_E2E__!.player)).toEqual(spot);
  await page.waitForFunction(() => window.__STARSHIP_E2E__!.cameraZoom === 1);
  expect(await petEvents(page)).toEqual([{ name: 'haven_petted' }]);
  await moveToPoint(page, arrival.extraction);
  await expectInteractionPrompt(page, /transporter pad/i);
});

test('clicking Haven then walking away releases the close-up during the step @motion', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-01-01T06:00:00Z') });
  await launchToShip(page, { seed: 'theme-library' });
  const arrival = await chooseTheme(page, await openMissionPicker(page), 'library');
  const spot = { x: arrival.player.x - 4, y: arrival.player.y - 1 };
  await moveToPoint(page, spot);
  await page.waitForFunction(() => window.__STARSHIP_E2E__?.havenPerch === 'returnCart');
  await expectInteractionPrompt(page, /Pet Haven/);
  await page.clock.pauseAt(new Date('2026-01-01T07:00:00Z'));
  await page.clock.runFor(450);
  // The cart is one tile east. Aim at the cat, above the handles.
  const point = await page.locator('#game-container canvas').evaluate((canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect();
    const { cameraZoom, playerScreenY } = window.__STARSHIP_E2E__!;
    return {
      x: rect.left + rect.width * (0.5 + 80 * cameraZoom / canvas.width),
      y: rect.top + rect.height * (playerScreenY - 44 * cameraZoom) / canvas.height,
    };
  });
  const world = () => page.evaluate(() => window.__STARSHIP_E2E__!);
  await page.mouse.click(point.x, point.y);
  await page.clock.runFor(1000);
  const stroke = await world();
  expect(stroke.player).toEqual(spot);
  expect(stroke.cameraZoom).toBeGreaterThan(1.7);
  await page.keyboard.press('a');
  await page.clock.runFor(80);
  const step = await world();
  expect(step.playerMidStep).toBe(true);
  expect(step.cameraZoom).toBeGreaterThan(1);
  expect(step.cameraZoom).toBeLessThan(stroke.cameraZoom);
  await page.clock.runFor(360);
  expect(await world()).toMatchObject({
    player: { x: spot.x - 1, y: spot.y }, playerMidStep: false, cameraZoom: 1,
  });
  expect(await petEvents(page)).toEqual([{ name: 'haven_petted' }]);
});

test('Haven settles on the returns cart and leaves navigation alone @motion', async ({ page }) => {
  await launchToShip(page, { seed: 'theme-library' });
  const arrival = await chooseTheme(page, await openMissionPicker(page), 'library');
  expect(arrival.motionEnabled).toBe(true);
  await page.waitForFunction(() => window.__STARSHIP_E2E__?.havenPerch === 'returnCart');
  expect(await page.evaluate(() => window.__STARSHIP_E2E__?.player)).toEqual(arrival.player);
  await moveToEntity(page, 'journal');
  await expectInteractionPrompt(page, /Haven, assistant branch manager/);
});
