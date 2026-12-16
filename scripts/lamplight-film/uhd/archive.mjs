// Match the 30 fps accessible cut by playing the game on a deterministic
// clock. Capture the DOM and the WebGL canvas at the same physical size.
import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { planPath } from '../../../e2e/support/path.ts';
import { record, start, url } from './camera.mjs';
import { filmCast } from './cast.mjs';

const takes = {
  ship: { seed: 4, site: 'Ruined Scriptorium' },
  martha: {
    seed: 25,
    site: 'Ruined Scriptorium',
    start: [37, 37],
    walk: 'sssaas',
    end: [35, 41],
    length: 224,
    pace: 7,
    talk: 57,
  },
  harbor: {
    seed: 9,
    site: 'Drowned Quay',
    start: [31, 23],
    walk: 'ddddddd',
    end: [38, 23],
    length: 72,
    pace: 7,
  },
  cathedral: {
    seed: 467,
    site: 'Cathedral of the Last Canticle',
    start: [26, 9],
    walk: 'wwwa',
    end: [25, 6],
    length: 59,
  },
  lockers: {
    seed: 'continuity-school',
    site: 'Maple Street Middle School',
    start: [8, 8],
    walk: 'ddsssss',
    end: [10, 13],
    length: 63,
    cue: 13,
  },
  theatre: {
    seed: 80,
    site: 'Last Opera House',
    start: [28, 33],
    walk: 'aaqqa',
    end: [23, 31],
    length: 57,
  },
  observatory: {
    seed: 728,
    site: 'Aurora Observatory',
    start: [25, 16],
    walk: 'ded',
    end: [28, 15],
    length: 222,
    cue: 10,
    talk: 47,
  },
  rec: {
    seed: 'theme-rec',
    site: 'Riverside Rec Center',
    start: [22, 24],
    walk: 'ddddddd',
    end: [29, 24],
    length: 88,
    pace: 10,
    cue: 13,
  },
  university: {
    seed: 254,
    site: 'Shattered Collegium',
    start: [12, 8],
    walk: 'aqqa',
    end: [8, 6],
    length: 48,
  },
  depot: {
    seed: 'continuity-depot',
    site: 'Union Station',
    start: [34, 8],
    walk: 'ddddddw',
    end: [40, 7],
    length: 61,
    cue: 13,
  },
  caravan: {
    seed: 269,
    site: 'House of Caravans',
    start: [23, 19],
    walk: 'ssssss',
    end: [23, 25],
    length: 65,
    pace: 7,
  },
  pool: {
    seed: 0,
    site: 'Overgrown Athenaeum',
    start: [29, 37],
    walk: 'aasaaa',
    end: [24, 38],
    length: 63,
    pace: 7,
  },
};
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--use-angle=metal', '--mute-audio'],
});
async function film(name) {
  const t = takes[name];
  const deck = name === 'ship';
  const p = await browser.newPage({
    viewport: { width: 1536, height: 864 },
    deviceScaleFactor: 2.5,
    reducedMotion: deck ? 'no-preference' : 'reduce',
  });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on('pageerror', (error) => errors.push(error.message));
  const key = (k) => p.keyboard.press(k);
  const wait = (ms) => p.clock.runFor(ms);
  const state = () => p.evaluate(() => window.__STARSHIP_E2E__);
  const controls = p.locator('#game-controls');
  async function roll(id, length, cues = {}) {
    await record(p, id, length, errors, (frame) => cues[frame]?.());
    const s = await state();
    console.log(id, length, s?.player, await p.locator('#dialogue-text').allTextContents());
    if (id === name && t.end && (s.player.x !== t.end[0] || s.player.y !== t.end[1]))
      throw Error('Missed end of ' + id);
  }
  try {
    await p.clock.install({ time: start });
    await p.addInitScript(() =>
      localStorage.setItem(
        'starship-alexandria-save',
        JSON.stringify({
          version: 7,
          state: {
            schemaVersion: 7,
            collectedFragmentIds: [],
            hasSeenHowToPlay: true,
            hasSeenSurfaceHints: true,
            settings: { narrationEnabled: false },
          },
        }),
      ),
    );
    if (deck)
      await p.route('**/graphics/deck/deck-sunrise.webp', (r) =>
        r.fulfill({ path: resolve('.scratch/deck/4k.webp') }),
      );
    const seed = typeof t.seed === 'number' ? 'alexandria-' + t.seed : t.seed;
    await p.goto(url.origin + '/?capture=uhd&seed=' + seed);
    await p.getByText('Archive synchronized').waitFor();
    await p.getByRole('button', { name: /Resume aboard/ }).click();
    await controls.focus();
    await p.waitForFunction(
      () =>
        window.__STARSHIP_CAPTURE__?.canvas.width === 3840 &&
        window.__STARSHIP_CAPTURE__?.canvas.height === 2160,
    );
    if (deck)
      await p.waitForFunction(
        () =>
          window.__STARSHIP_CAPTURE__.textures.get('detail-meridian-deck-sunrise').source[0].width === 5840,
      );
    await p.clock.pauseAt(new Date(+start + 120000));
    await wait(450);
    await p.addStyleTag({
      content: `
      .hud,.surface-controls,.hint-bar,.interaction-prompt,.area-label,.location-card,[aria-label="Library Collection"]{opacity:0!important}
      .dialogue-box__actions,.dialogue-box__hint,.dialogue-box__close,.speaker>span{display:none!important}
      .dialogue-box[data-survivor]{bottom:8%;padding:1.8rem 2rem 1.3rem}
      .dialogue-box[data-survivor] .dialogue-box__text{text-wrap:balance;font-size:1.65rem;line-height:1.35}
    `,
    });
    if (deck) {
      await filmCast(p, 'deck');
      await wait(7750);
      await roll('deck', 131, { 67: () => p.keyboard.down('d'), 99: () => p.keyboard.up('d') });
    }
    await key(deck ? 'e' : 'Enter');
    await wait(220);
    const card = p.getByRole('article', { name: new RegExp(t.site) });
    if (!(await card.isVisible())) {
      await p.getByRole('button', { name: 'Next page' }).focus();
      await key('Enter');
      await wait(260);
    }
    await card.getByRole('button', { name: /Beam down$/ }).focus();
    await key('Enter');
    if (deck) {
      await roll('depart', 55);
      for (let i = 0; i < 220 && !(await state()); i++) await wait(16);
      if (!(await state())) throw Error('No arrival');
      await filmCast(p, 'surface');
      await roll('arrive', 72);
      return;
    }
    for (let i = 0; i < 300 && !(await state())?.inputReady; i++) await wait(100);
    await controls.focus();
    const s = await state();
    if (!s?.inputReady) throw Error('No landing');
    await filmCast(p, 'surface');
    const [x, y] = t.start;
    for (const step of planPath(s, { x, y }, 'on')) await key(step.key);
    await wait(210);
    const pos = (await state()).player;
    if (pos.x !== x || pos.y !== y) throw Error('Missed start ' + JSON.stringify(pos));
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await wait(1450);
    const commands = {};
    let at = t.cue ?? 8;
    for (const k of t.walk) {
      const stroke = { q: 'w+a', e: 'w+d' }[k] ?? k;
      commands[at] = () => key(stroke);
      at += t.pace ?? (stroke.includes('+') ? 8 : 6);
    }
    if (t.talk) {
      commands[t.talk] = () => key('e');
      commands[t.talk + 9] = () => key('Space');
    }
    await roll(name, t.length, commands);
    if (t.talk && !(await p.locator('#dialogue-text').count())) throw Error('Missing conversation');
    if (name === 'harbor') {
      await key('e');
      await wait(430);
      await key('Escape');
      await wait(450);
      await controls.focus();
      await key('m');
      await wait(450);
      const map = p.getByRole('dialog', { name: 'Area Map' });
      await roll('map', 69, {
        12: () =>
          map
            .getByRole('button', { name: /lantern room/i })
            .first()
            .focus(),
      });
    }
  } finally {
    await p.close();
  }
}
try {
  for (const name of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(takes)) {
    try {
      await film(name);
    } catch (e) {
      console.error(name, e);
      process.exitCode = 1;
    }
  }
} finally {
  await browser.close();
}
