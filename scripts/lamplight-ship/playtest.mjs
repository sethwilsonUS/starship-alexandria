// Isolated Phaser scene with the real textures and scene lifecycle.
// Each count here is synthetic and never touches storage or game progression.
import { chromium } from '@playwright/test';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
const snapshots = process.env.SHIP_PREVIEW;
const source = fs.readFileSync(path.join(root, 'src/game/lamplight/ship.ts'), 'utf8');
const code = ts.transpile(source, { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2021 });
const browser = await chromium.launch({ channel: process.env.SHIP_BROWSER, headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 864 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 180));
  });
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url());
    const p = url.pathname;
    if (url.host !== 'ship.invalid') return route.abort();
    if (p === '/')
      return route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: '<!doctype html><style>body{margin:0}</style><body></body>',
      });
    if (p === '/orbit.mjs')
      return route.fulfill({
        status: 200,
        contentType: 'text/javascript',
        path: path.join(root, 'src/game/lamplight/orbit.mjs'),
      });
    if (p === '/ship.js') return route.fulfill({ status: 200, contentType: 'text/javascript', body: code });
    if (p === '/phaser.js') return route.fulfill({ status: 200, path: require.resolve('phaser') });
    if (/^\/lamplight\/ship\/[a-z-]+\.(webp|png)$/.test(p))
      return route.fulfill({ status: 200, path: path.join(root, 'public', p) });
    return route.abort();
  });
  await page.goto('http://ship.invalid/');
  await page.addScriptTag({ url: '/phaser.js' });
  await page.evaluate(async (canvas) => {
    const { createShip, preloadShip } = await import('/ship.js');
    const state = { animated: false, count: 0, newlyReceived: 0, visits: 0 };
    window.controls = state;
    class Studio extends Phaser.Scene {
      preload() {
        preloadShip(this, state.count);
      }
      create() {
        state.deck = createShip(
          this,
          { collected: state.count, total: 1000 },
          () => state.animated,
          state.newlyReceived,
        );
        state.scene = this;
        state.visits++;
        state.inspect = () => {
          const children = this.children.list;
          const books = children.filter((o) => o.texture?.key === 'meridian-folios' && o.visible);
          const inFlight = books.some((b) => b.scaleX > 1.95);
          const hasLayer = (name) => children.find((o) => o.texture?.key.startsWith('meridian-' + name));
          return {
            number: books.length,
            label: children.find((o) => o.type === 'Text')?.text,
            frames: books.map((x) => x.frame.name),
            sky: hasLayer('orbit-')?.x,
            skyTexture: hasLayer('orbit-')?.texture.key,
            deckTexture: hasLayer('deck-')?.texture.key,
            wren: hasLayer('wren')?.frame.name,
            reflection: hasLayer('earthshine')?.frame.name,
            kettle: hasLayer('steam')?.frame.name,
            plates: this.textures.getTextureKeys().filter((key) => /^meridian-(deck|orbit)-/.test(key))
              .length,
            manuscript: Boolean(hasLayer('case')),
            wings: !hasLayer('wings') ? 0 : hasLayer('wings').isCropped ? 1 : 2,
            bridge: Boolean(hasLayer('bridge')),
            dome: Boolean(hasLayer('crown')),
            count: children.length,
            track: books.map((b) => [b.x, b.y, b.scaleX, b.alpha, b.rotation]),
            sparkle: children.filter((o) => o.texture?.key.startsWith('meridian-halo') && o.alpha > 0.55)
              .length,
            inFlight,
            subscriptions: this.events.listeners('update').length,
          };
        };
      }
    }
    new Phaser.Game({
      type: canvas ? Phaser.CANVAS : Phaser.AUTO,
      width: 1440,
      height: 864,
      scene: Studio,
      render: { roundPixels: false, antialias: true },
      banner: false,
    });
  }, process.env.SHIP_CANVAS === '1');
  await page.waitForFunction(() => window.controls?.visits === 1);
  const read = () => page.evaluate(() => window.controls.inspect());
  const setBay = (i) => page.evaluate((i) => window.controls.deck.setBay(i), i);
  const shot = async (name) => {
    if (snapshots) await page.screenshot({ path: path.join(snapshots, name + '.png') });
  };
  const waitFrames = () =>
    page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))));
  const open = async (count, animated, newlyReceived) => {
    const next = await page.evaluate(
      ({ count, animated, newlyReceived }) => {
        const s = window.controls;
        Object.assign(s, { count, animated, newlyReceived });
        s.scene.scene.restart();
        return s.visits + 1;
      },
      { count, animated, newlyReceived },
    );
    await page.waitForFunction((n) => window.controls.visits === n, next);
  };
  const initial = await read();
  assert.equal(initial.number, 0);
  assert.equal(initial.skyTexture, 'meridian-orbit-sunrise');
  assert.equal(initial.deckTexture, 'meridian-deck-sunrise');
  const masks = await page.evaluate(() => {
    const { scene } = window.controls;
    const webgl = 'gl' in scene.game.renderer;
    const lights = scene.children.list.filter((o) => o.texture?.key.startsWith('meridian-halo'));
    const colors = new Map(lights.map((light) => [light.tint, light.texture]));
    const samples = [...colors].map(([tint, texture]) => {
      const { data } = texture.getContext().getImageData(64, 64, 1, 1);
      return { rgb: [...data].slice(0, 3), expected: webgl ? 0xffffff : tint };
    });
    return { webgl, samples, count: new Set(lights.map((light) => light.texture)).size };
  });
  assert(masks.samples.length > 1);
  assert.equal(masks.count, masks.webgl ? 1 : masks.samples.length);
  for (const { rgb, expected } of masks.samples) {
    // Unpremultiplying the almost opaque center can round a channel by one.
    assert(rgb.every((value, i) => Math.abs(value - ((expected >> (16 - 8 * i)) & 255)) <= 1));
  }
  await waitFrames();
  await shot('shelf-0');
  for (const [count, lastBay, lastFill] of [
    [1, 1, 1],
    [3, 1, 3],
    [6, 1, 6],
    [7, 1, 7],
    [9, 1, 9],
    [11, 1, 11],
    [12, 1, 12],
    [21, 1, 21],
    [22, 2, 1],
    [42, 2, 21],
    [43, 3, 1],
    [84, 4, 21],
    [104, 5, 20],
    [105, 5, 21],
    [147, 7, 21],
    [155, 8, 8],
    [999, 48, 12],
    [1000, 48, 13],
  ]) {
    await open(count, false, 1);
    const s = await read();
    assert.equal(s.subscriptions, initial.subscriptions);
    assert.equal(s.number, lastFill);
    const phase = ['sunrise', 'day', 'sunset', 'night'][Math.floor(count / 3) % 4];
    assert.equal(s.skyTexture, 'meridian-orbit-' + phase);
    const gallery = count >= 105 ? 'rose-' : count >= 42 ? 'orrery-' : count >= 12 ? 'garden-' : '';
    assert.equal(s.deckTexture, 'meridian-deck-' + gallery + phase);
    assert.equal(s.plates, 2);
    assert.equal(s.wren, 0);
    assert.equal(s.manuscript, count >= 7);
    assert.equal(s.wings, count >= 42 ? 2 : count >= 21 ? 1 : 0);
    assert.equal(s.bridge, count >= 84);
    assert.equal(s.dome, count >= 147);
    assert(s.count - initial.count <= 50, 'Shelf paging should not instantiate every old binding');
    assert.equal(s.label, lastBay > 1 ? 'BAY ' + ('0' + lastBay).slice(-2) : undefined);
    await waitFrames();
    assert.deepEqual(await read(), s, 'Reduced motion should never move a book or the sky');
    await shot('shelf-' + count);
    await setBay(-1000);
    const first = await read();
    assert.equal(first.number, Math.min(count, 21));
    if (lastBay > 1) {
      assert.equal(first.label, 'BAY 01');
      await setBay(1);
      assert.notDeepEqual((await read()).frames, first.frames);
    }
    await setBay(1000);
    assert.deepEqual(await read(), s);
    console.log(count + ' fragments → bay ' + lastBay + ' carries ' + lastFill + ' volumes.');
  }
  // Watch a complete performance at 20 fps with identical timing on
  // hardware and software renderers. Reduced motion must freeze all layers.
  const sequence = await page.evaluate(() => {
    const c = window.controls;
    const step = () => {
      c.scene.events.emit('update', 0, 50);
      return c.inspect();
    };
    c.animated = true;
    const performance = Array.from({ length: 600 }, step);
    c.animated = false;
    const frozen = step();
    return {
      poses: [...new Set(performance.map((item) => item.wren))].length,
      steam: [...new Set(performance.map((item) => item.kettle))].length,
      floor: [...new Set(performance.map((item) => item.reflection))].length,
      rest: performance.at(-1).wren,
      motionStopped: JSON.stringify(frozen) === JSON.stringify(step()),
    };
  });
  assert.deepEqual(sequence, { poses: 96, steam: 48, floor: 24, rest: 0, motionStopped: true });
  await open(22, true, 1);
  await page.waitForFunction(() => window.controls.inspect().inFlight);
  const midway = await read();
  assert(midway.sparkle > 6);
  await shot('arrival');
  await page.waitForFunction(() => window.controls.inspect().track[0][2] === 1);
  const landed = await read();
  assert.deepEqual(landed.track[0], [720, 300, 1, 1, 0]);
  assert.notEqual(landed.sky, midway.sky);
  await open(1000, true, 3);
  await page.waitForFunction(() => window.controls.inspect().inFlight);
  await setBay(0);
  const paged = await read();
  assert(paged.track.every(([, , scale, alpha, angle]) => scale === 1 && alpha === 1 && angle === 0));
  await setBay(47);
  assert.equal((await read()).number, 13);
  await open(999, true, 1);
  await page.waitForFunction(() => window.controls.inspect().inFlight);
  await page.evaluate(() => {
    window.controls.animated = false;
  });
  await waitFrames();
  const stopped = await read();
  assert(!stopped.inFlight);
  assert.equal(stopped.number, 12);
  await waitFrames();
  assert.deepEqual(await read(), stopped);
  await page.evaluate(() => {
    window.controls.deck.destroy();
    window.controls.deck.destroy();
  });
  assert.equal((await read()).sky, undefined);
  assert.deepEqual(errors, []);
  console.log('Arrival arc, sparkles, mid-flight paging, reduced motion, restart and cleanup passed.');
} finally {
  await browser.close();
}
