// Re-stage the two reading celebrations and the last walk on the 30 fps
// East Branch edit. Pass the original cut directory as the first argument.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { prepareHope, seedHope } from '../hope.mjs';
import { planPath } from '../../../e2e/support/path.ts';
import { record, start, url } from './camera.mjs';
import { filmCast } from './cast.mjs';

const shots = {
  valley: {
    seed: 269,
    length: 69,
    start: 0,
    duration: 60,
    from: [331, 161, 874],
    to: [497, 216, 542],
    steps: 'ssssss',
    mark: [23, 25],
  },
  prize: {
    seed: 0,
    length: 55,
    start: 36,
    duration: 22,
    from: [326, 156, 882],
    to: [466, 198, 647],
    steps: 'aasaaa',
    mark: [24, 38],
  },
  walkback: {
    seed: 155,
    length: 23,
    start: 0,
    duration: 20,
    from: [272, 152, 896],
    to: [112, 70, 1216],
    steps: 'wwa',
    mark: [11, 10],
  },
};

async function stage(p, id, shot) {
  const keys = p.locator('#game-controls');
  const state = () => p.evaluate(() => window.__STARSHIP_E2E__);
  const wait = (ms) => p.clock.runFor(ms);
  const press = async (k, duration = 430) => {
    await p.keyboard.press(k);
    await wait(duration);
  };
  const walk = async ({ position, blocksMovement }, range = blocksMovement ? 'adjacent' : 'on') => {
    const path = planPath(await state(), position, range);
    await keys.focus();
    for (const { key } of path) await p.keyboard.press(key);
    await wait(130);
  };
  const read = async () => {
    await p.locator('#fragment-label').waitFor({ timeout: 4400 });
    await press('Escape', 1500);
  };
  await p.route('**/*', (route) => {
    const request = new URL(route.request().url());
    return request.origin === url.origin || ['data:', 'blob:'].includes(request.protocol)
      ? route.continue()
      : route.abort();
  });
  await p.clock.install({ time: start });
  if (id === 'valley') {
    const ids = JSON.parse(readFileSync(resolve(process.argv[2], 'fortune/austen-save.json'), 'utf8'));
    await p.addInitScript(
      (collectedFragmentIds) =>
        localStorage.setItem(
          'starship-alexandria-save',
          JSON.stringify({
            version: 7,
            state: {
              schemaVersion: 7,
              collectedFragmentIds,
              hasSeenHowToPlay: true,
              hasSeenSurfaceHints: true,
              settings: { narrationEnabled: false },
            },
          }),
        ),
      ids,
    );
  } else await seedHope(p);
  await p.goto(url.origin + '/?capture=uhd&seed=alexandria-' + shot.seed);
  await p.getByText('Archive synchronized').waitFor();
  await p.getByRole('button', { name: /Resume aboard/ }).click();
  await keys.focus();
  await p.waitForFunction(
    () =>
      window.__STARSHIP_CAPTURE__?.canvas.width === 3840 &&
      window.__STARSHIP_CAPTURE__?.canvas.height === 2160,
  );
  await p.clock.pauseAt(new Date(+start + 120000));
  await wait(450);
  await p.addStyleTag({
    content:
      '.hud,.surface-controls,.hint-bar,.interaction-prompt,.area-label,.location-card,[aria-label="Library Collection"]{opacity:0!important}',
  });
  await press('Enter', 220);
  const card = p.getByRole('article', {
    name: id === 'valley' ? /House of Caravans/ : /Overgrown Athenaeum/,
  });
  if (!(await card.isVisible())) {
    await p.getByRole('button', { name: 'Next page' }).focus();
    await press('Enter', 280);
  }
  await card.getByRole('button', { name: /Beam down$/ }).focus();
  await press('Enter', 440);
  for (let i = 0; i < 200 && !(await p.evaluate(() => window.__STARSHIP_E2E__?.inputReady)); i++)
    await wait(100);
  await keys.focus();
  const s = await state();
  if (!s?.inputReady) throw Error('No landing');
  await filmCast(p, 'surface');

  if (id === 'walkback') {
    await prepareHope(p);
    for (const k of 'dss') await press(k, 220);
    await press('e', 700);
    await read();
    await wait(950);
    await keys.focus();
  } else {
    if (id === 'prize') {
      // Collect the other pages to trigger the actual completed-site pose on Hope.
      for (const entity of s.entities.filter((e) => e.kind === 'fragment' && e.id !== 'fragment-0')) {
        await walk(entity);
        await press('e', 710);
        await read();
      }
      await walk(s.entities.find((e) => e.kind === 'clue'));
      await press('e');
      await press('Escape', 1000);
      await walk(s.vault, 'adjacent');
      await press('e', 740);
      await press('Escape', 1480);
      await press('e', 570);
      await press('r', 640);
      await read();
    }
    const [x, y] = id === 'valley' ? [23, 19] : [29, 37];
    await walk({ position: { x, y } });
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await wait(950);
    for (const k of shot.steps) await press(k, 233);
    await wait(465);
    await press('e', 650);
    await p.locator('#fragment-label').waitFor({ timeout: 4400 });
    const titles = (await p.locator('#fragment-label').allTextContents()).join(' ');
    const complete = Boolean(await p.locator('#area-complete').count());
    console.log(id, titles, complete);
    if (!titles.includes(id === 'valley' ? 'Truth' : 'Hope') || complete !== (id === 'prize'))
      throw Error('Wrong reader');
    await wait(2010);
  }

  // Keep the lens push separate from the game's own victory zoom. Use
  // the same camera coordinates as the HD edit, now before rasterization.
  await p.evaluate(() => {
    const g = window.__STARSHIP_CAPTURE__;
    const { player, camera } = g.scene.getScene('ExploreScene');
    camera.stopFollow();
    let { x, y } = player.container;
    g.events.on('poststep', () => {
      const lens = window.filmLens;
      if (!lens) return;
      x += 0.15 * (player.container.x - x);
      y += 0.15 * (player.container.y - y);
      const zoom = camera.zoom;
      camera.setZoom(zoom * lens.scale);
      camera.centerOn(x + (lens.dx * 2.5) / zoom, y + (lens.dy * 2.5) / zoom);
      g.events.once('postrender', () => camera.setZoom(zoom));
    });
  });
  if (id !== 'walkback') await p.keyboard.press('Escape');
}
async function roll(p, id, shot, errors) {
  await record(p, id, shot.length, errors, async (i) => {
    const t = 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, (i - shot.start) / shot.duration)));
    const [left, top, width] = shot.from.map((v, j) => v + t * (shot.to[j] - v));
    const viewport = id === 'walkback' ? 1440 : 1536;
    await p.evaluate(
      (lens) => {
        window.filmLens = lens;
      },
      {
        scale: 1536 / width,
        dx: left + width / 2 - viewport / 2,
        dy: top + (width * 9) / 32 - 432,
      },
    );
    if (id === 'walkback' && [3, 9, 15].includes(i)) await p.keyboard.press(shot.steps[(i - 3) / 6]);
  });
  const pos = await p.evaluate(() => window.__STARSHIP_E2E__.player);
  console.log(id, pos);
  if (pos.x !== shot.mark[0] || pos.y !== shot.mark[1]) throw Error('Missed end of ' + id);
}

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--use-angle=metal', '--mute-audio'],
});
try {
  for (const id of process.argv.length > 3 ? process.argv.slice(3) : Object.keys(shots)) {
    const p = await browser.newPage({ viewport: { width: 3840, height: 2160 }, reducedMotion: 'reduce' });
    p.setDefaultTimeout(12000);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    try {
      await stage(p, id, shots[id]);
      await roll(p, id, shots[id], errors);
    } catch (e) {
      console.error(
        id,
        e,
        await p
          .locator('body')
          .innerText()
          .then((s) => s.slice(0, 400)),
      );
      process.exitCode = 1;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
