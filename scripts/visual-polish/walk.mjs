// Run in the checkout root with Node 26, Playwright, Chrome, FFmpeg and a loopback build:e2e.
// FILM_URL=http://127.0.0.1:33614 node scripts/visual-polish/walk.mjs before [library ...]
import { chromium } from 'playwright';
import { parse } from 'yaml';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { planPath } from '../../e2e/support/path.ts';
const [pass, ...filter] = process.argv.slice(2);
const origin = new URL(process.env.FILM_URL);
assert.equal(origin.hostname, '127.0.0.1');
assert.match(pass, /^[a-z-]+$/);
const root = 'artifacts/polish/' + pass;
mkdirSync(root, { recursive: true });
const sites = parse(readFileSync('public/content/sites.yaml', 'utf8'));
const shelf = parse(readFileSync('public/content/books.yaml', 'utf8')).books.flatMap((b) =>
  b.fragments.map((f) => f.id),
);
const crowded = {
  scriptorium: 'polish-9',
  harbor: 'polish-1',
  theatre: 'polish-15',
  observatory: 'polish-7',
  university: 'zoomies-439',
  caravan: 'winter',
  cathedral: 'polish-18',
  gardens: 'polish-23',
  library: 'zoomies-439',
  school: 'polish-13',
  rec: 'polish-25',
  depot: 'polish-0',
};
const keyframe = new Date('2026-01-01T03:00:00.000Z');
const browser = await chromium.launch({
  channel: 'chrome',
  args: [
    '--mute-audio',
    '--enable-gpu',
    '--use-angle=metal',
    '--disable-background-timer-throttling',
    '--enable-precise-memory-info',
  ],
});

// Distinguish allocated texture sizes from the size of compressed downloads.
// Estimate the base mip level only. No strong references to game objects.
function instrument({ ids }) {
  localStorage.setItem(
    'starship-alexandria-save',
    JSON.stringify({
      version: 7,
      state: {
        schemaVersion: 7,
        collectedFragmentIds: ids,
        hasSeenHowToPlay: true,
        hasSeenSurfaceHints: true,
        settings: { narrationEnabled: false },
      },
    }),
  );
  const sizes = new WeakMap();
  let texels = 0,
    high = 0;
  const proto = WebGLRenderingContext.prototype;
  for (const name of ['texImage2D', 'deleteTexture']) {
    const orig = proto[name];
    proto[name] = function (...args) {
      const result = orig.apply(this, args);
      if (name === 'deleteTexture') {
        texels -= sizes.get(args[0]) || 0;
        sizes.delete(args[0]);
      } else if (args[0] === this.TEXTURE_2D && args[1] === 0) {
        const obj = this.getParameter(this.TEXTURE_BINDING_2D);
        const n = args.length === 6 ? args[5].width * args[5].height : args[3] * args[4];
        if (obj && Number.isFinite(n)) {
          texels += n - (sizes.get(obj) || 0);
          sizes.set(obj, n);
          high = Math.max(texels, high);
        }
      }
      return result;
    };
  }
  // Resource timing is mocked under the controlled clock. Measure transfers
  // in an independent browser with the system clock (delivery.mjs).
  window.usage = () => ({ baseTextureBytes: texels * 4, peakTextureBytes: high * 4 });
}
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
function walkPlan(world) {
  const props = world.entities.filter((e) => e.kind === 'prop' && e.blocksMovement);
  const busy = props
    .map((e) => {
      const behind = { ...e.position, y: e.position.y - 1 };
      try {
        const path = planPath(world, behind);
        const near = world.entities.filter((f) => cheb(behind, f.position) <= 2).length;
        return {
          id: e.id,
          behind,
          path,
          near,
          score: near * 3 - Math.max(0, path.length - 16) - Math.abs(path.length - 9) * 0.3,
        };
      } catch {
        return null;
      }
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);
  return busy[0] || { path: planPath(world, world.entities.find((e) => e.kind === 'fragment').position) };
}
async function visit(site, seed, id, mode, count = 0) {
  const dir = root + '/' + id;
  if (process.env.SKIP && existsSync(dir + '.json')) return;
  const p = await browser.newPage({
    viewport: { width: 1536, height: 864 },
    deviceScaleFactor: 1,
    reducedMotion: 'no-preference',
  });
  const cdp = await p.context().newCDPSession(p);
  const errors = [];
  p.on('pageerror', (err) => errors.push(err.message));
  p.setDefaultTimeout(13500);
  const key = (k) => p.keyboard.press(k);
  const tick = (ms) => p.clock.runFor(ms);
  const snap = () => p.evaluate(() => window.__STARSHIP_E2E__);
  const player = () => p.evaluate(() => window.__STARSHIP_E2E__?.player);
  const controls = p.locator('#game-controls');
  const image = async (quality) =>
    Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality })).data, 'base64');
  const report = { site, seed, id, mode, count, frames: {} };
  async function still(name) {
    report.frames[name] = await p.evaluate(() => {
      const s = window.__STARSHIP_E2E__,
        c = document.querySelector('#game-container canvas');
      return {
        at: s?.player,
        zoom: s?.cameraZoom,
        midStep: s?.playerMidStep,
        perch: s?.havenPerch,
        buffer: [c.width, c.height],
        focus: document.activeElement.id,
        prompt: document.querySelector('.interaction-prompt')?.innerText,
      };
    });
    writeFileSync(dir + '-' + name + '.jpg', await image(97));
  }
  async function clip(name, n, each) {
    const enc = spawn(
      'ffmpeg',
      [
        '-nostdin',
        '-v',
        'error',
        '-y',
        '-filter_threads',
        '2',
        '-f',
        'image2pipe',
        '-framerate',
        '30',
        '-c:v',
        'mjpeg',
        '-i',
        'pipe:0',
        '-vf',
        'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
        '-c:v',
        'libx264',
        '-threads',
        '3',
        '-crf',
        '15',
        '-preset',
        'veryfast',
        '-colorspace',
        'bt709',
        '-color_trc',
        'bt709',
        '-color_primaries',
        'bt709',
        '-movflags',
        'faststart',
        dir + '-' + name + '.mp4',
      ],
      { stdio: ['pipe', 'ignore', 'inherit'] },
    );
    const finish = once(enc, 'close');
    try {
      for (let i = 0; i < n; i++) {
        await each(i);
        await tick(Math.round(((i + 1) * 1000) / 30) - Math.round((i * 1000) / 30));
        if (!enc.stdin.write(await image(92))) await once(enc.stdin, 'drain');
      }
    } finally {
      enc.stdin.end();
      assert.equal((await finish)[0], 0);
    }
  }
  const stepTime = (s, to) => (s.cells[to.y][to.x].surface === 'water' ? 12 : 7);
  async function walk(world, path) {
    for (const { key: direction, to } of path) {
      await key(direction);
      await tick(stepTime(world, to) * 33);
      assert.deepEqual(await player(), to, JSON.stringify({ id, direction, to, actual: await player() }));
    }
  }
  async function stop() {
    assert.deepEqual(errors, []);
    writeFileSync(dir + '.json', JSON.stringify(report, null, 2));
    console.log(
      id,
      seed,
      report.frames.approach?.prompt ?? mode,
      (report.surface ?? report.deck).baseTextureBytes,
    );
  }
  try {
    await p.clock.install({ time: keyframe });
    await p.addInitScript(instrument, { ids: shelf.slice(0, count) });
    await p.goto(origin.origin + '/?seed=' + seed);
    await p.getByText('Archive synchronized').waitFor();
    if (mode !== 'standard') await p.locator('#launch-graphics').selectOption(mode);
    await p.getByRole('button', { name: /Resume aboard/ }).click();
    await controls.focus();
    await p.clock.pauseAt(new Date(+keyframe + 120000));
    await tick(900);
    report.deck = await p.evaluate(() => window.usage());
    if (site === 'ship') {
      await still('deck');
      if ([0, 105].includes(count)) {
        await clip('crew', 87, async (i) => {
          if (i === 5) await p.keyboard.down('w');
          if (i === 16) {
            await p.keyboard.up('w');
            await p.keyboard.down('a');
          }
          if (i === 30) await still('behind');
          if (i === 44) {
            await p.keyboard.up('a');
            await p.keyboard.down('s');
          }
          if (i === 64) await p.keyboard.up('s');
        });
        await still('desk');
      }
      return await stop();
    }
    await key('Enter');
    await tick(240);
    const card = p.getByRole('article', { name: sites[site].title, exact: true });
    if (!(await card.isVisible())) {
      await p.getByRole('button', { name: 'Next page' }).focus();
      await key('Enter');
      await tick(300);
    }
    await card.getByRole('button', { name: /Beam down$/ }).focus();
    await key('Enter');
    if (id === 'library' || id === 'observatory') {
      await tick(1000);
      await still('depart');
    } else await tick(1750);
    let i = 0;
    while (!(await p.evaluate(() => !!window.__STARSHIP_E2E__)) && ++i < 270) await tick(50);
    if (!(await player())) throw Error('No landing');
    await tick(496);
    await still('beam');
    await tick(2020);
    await controls.focus();
    const s = await snap();
    assert.equal(s.seed, seed);
    assert.equal(s.inputReady, true);
    report.surface = await p.evaluate(() => window.usage());
    report.world = createHash('sha256')
      .update(
        JSON.stringify([
          s.player,
          s.vault,
          s.cells,
          s.entities.filter((e) => e.kind !== 'prop' || e.blocksMovement),
        ]),
      )
      .digest('hex');
    await still('arrival');
    const plan = (report.plan = walkPlan(s));
    await walk(s, plan.path.slice(0, -6));
    const cues = new Map();
    let f = 7;
    for (const step of plan.path.slice(-6)) {
      cues.set(f, step.key);
      f += stepTime(s, step.to);
    }
    await clip('walk', f + 14, async (n) => {
      if (cues.has(n)) await key(cues.get(n));
    });
    if (plan.behind) assert.deepEqual(await player(), plan.behind);
    await still('crowd');
    if (!process.env.SHORT) {
      const target = s.entities.find((e) => e.kind === (id === site ? 'npc' : 'fragment'));
      const path = planPath(
        { ...s, player: await player() },
        target.position,
        target.kind === 'npc' ? 'adjacent' : 'on',
      );
      report.target = target;
      await walk(s, path);
      await tick(400);
      await still('approach');
      await key('e');
      await tick(800);
      await still('interact');
      report.dialog = await p.getByRole('dialog').allTextContents();
    }
    await stop();
  } catch (err) {
    await still('error').catch(() => {});
    console.error(id, errors, err.message, (await p.locator('body').innerText()).slice(0, 240));
    process.exitCode = 1;
  } finally {
    await p.close();
  }
}
try {
  const run = (id, ...args) =>
    !filter.length || filter.includes(id) ? visit(args[0], args[1], id, args[2], args[3]) : null;
  for (const pages of [0, 105, 3, 6, 9, 12, 15, 18, 21, 42, 45, 48, 51, 108, 111, 114])
    await run('deck' + pages, 'ship', 'deck-' + pages, pages === 105 ? 'ultra' : 'standard', pages);
  for (const [site, seed] of Object.entries(crowded)) {
    await run(site, site, 'theme-' + site, 'standard');
    await run(site + '-b', site, seed, site === 'library' ? 'enhanced' : 'ultra');
  }
} finally {
  await browser.close();
}
