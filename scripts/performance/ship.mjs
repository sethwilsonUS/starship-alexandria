// Measure real release controls in a fresh browser context. See docs/PERFORMANCE.md.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { chromium, firefox, webkit, expect } from '@playwright/test';
import { parse } from 'yaml';
import { silenceOutput } from './silence.mjs';

const { values: options } = parseArgs({ options: {
  browser: { type: 'string', default: 'webkit' },
  mode: { type: 'string', default: 'smoke' },
  graphics: { type: 'string', default: 'standard' },
  quiet: { type: 'boolean' }, reduce: { type: 'boolean' }, canvas: { type: 'boolean' },
  complete: { type: 'boolean' },
} });
const { mode, quiet, reduce, canvas, complete, graphics } = options;
const base = new URL(process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:8080');
assert(base.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Use a local production build');
assert(['smoke', 'focus', 'interruptions', 'tour'].includes(mode), 'Unknown mode');
const engine = { chromium, firefox, webkit, chrome: chromium }[options.browser];
assert(engine?.launch, 'Unknown browser');
assert(!canvas || engine === chromium, 'The Canvas switch requires Chromium');
const ids = complete ? parse(readFileSync('public/content/books.yaml', 'utf8')).books.flatMap(
  book => book.fragments.map(f => f.id),
) : [];

function observe({ ids, narration }) {
  if (window !== top) return;
  // Load a v7 save through the same migration as a returning player.
  localStorage.setItem('starship-alexandria-save', JSON.stringify({ version: 7, state: {
    schemaVersion: 7, hasSeenHowToPlay: true, hasSeenSurfaceHints: true,
    collectedFragmentIds: ids, settings: { narrationEnabled: narration, intercomEnabled: true },
  } }));
  const players = new WeakSet();
  const audio = { players: 0, starts: 0, captain: 0 };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    const voice = this.src.startsWith(location.origin + '/audio/voices/');
    if (voice && !players.has(this)) {
      players.add(this);
      audio.players++;
    }
    const captain = this.src.includes('/npc.captain.');
    const promise = play.call(this);
    if (voice) promise.then(() => {
      audio.starts++;
      if (captain) audio.captain++;
    }, () => {});
    return promise;
  };

  let previous, menu, walk, arrival;
  const empty = () => ({ frames: [], menus: [], next: [], walks: [], focus: [] });
  let sample = empty();
  const take = async () => {
    // Finish pending menu samples before handing the row to Playwright.
    if (sample.next.length < sample.menus.length) await new Promise(requestAnimationFrame);
    const old = sample;
    sample = empty();
    previous = undefined;
    return { ...old, audio };
  };
  window.measure = { take, arm: key => { walk = { key }; arrival = false; }, arrived: () => arrival };
  for (const name of ['blur', 'focus']) addEventListener(name, e => {
    if (e.isTrusted) sample.focus.push(name);
  });
  requestAnimationFrame(function frame(time) {
    if (time > previous) sample.frames.push(time - previous);
    previous = time;
    requestAnimationFrame(frame);
  });
  addEventListener('keydown', e => {
    if (e.repeat) return;
    if (e.key === 'm' || e.key === 'i') menu = performance.now();
    if (walk?.key === e.key) walk.start = performance.now();
  }, true);
  new MutationObserver(() => {
    if (menu != null && document.querySelector('[role=dialog]')) {
      const start = menu;
      const { next } = sample;
      menu = null;
      sample.menus.push(performance.now() - start);
      requestAnimationFrame(() => next.push(performance.now() - start));
    }
    if (walk?.start == null) return;
    const action = document.querySelector('#deck-panel [role=status] button');
    if ((action?.getAttribute('aria-label') || action?.textContent)?.includes('Transporter')) {
      sample.walks.push(performance.now() - walk.start);
      walk = undefined;
      arrival = true;
    }
  }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['aria-label'] });
}

const percentile = (list, fraction) => {
  assert(list.length, 'Empty timing sample');
  return Math.round(list.toSorted((a, b) => a - b)[Math.ceil(list.length * fraction) - 1] * 10) / 10;
};
function summarize(rows) {
  const values = key => rows.flatMap(row => row[key]);
  const frames = values('frames');
  const menus = values('menus');
  const next = values('next');
  assert.equal(next.length, menus.length, 'Missing next frame after menu');
  return {
    fps: Math.round(10000 * frames.length / frames.reduce((a, b) => a + b, 0)) / 10,
    frame95: percentile(frames, .95), menus: menus.length,
    menu95: menus.length ? percentile(menus, .95) : null, next95: next.length ? percentile(next, .95) : null,
    walkMedians: rows[0].walks.map((_, i) => percentile(rows.map(row => row.walks[i]), .5)),
    audio: rows.at(-1).audio,
  };
}

const browser = await engine.launch({
  channel: options.browser === 'chrome' ? 'chrome' : undefined,
  args: engine === chromium ? ['--mute-audio', ...(canvas ? ['--disable-webgl'] : [])] : undefined,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2,
    reducedMotion: reduce ? 'reduce' : 'no-preference',
  });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(silenceOutput);
  const button = name => page.getByRole('button', { name, exact: true });
  const key = name => page.keyboard.press(name);
  const wait = ms => page.waitForTimeout(ms);
  const controls = page.locator('#game-controls');
  const ready = async () => {
    await page.locator('.game-world[data-transport=false]:not([inert])').waitFor();
    await expect(controls).toBeFocused();
  };
  const take = () => page.evaluate(() => window.measure.take());
  const visit = async name => {
    await key('m');
    await expect(page.getByRole('tab', { name: 'Here' })).toBeFocused();
    await key('ArrowRight');
    await button('Go to ' + name).press('Enter');
    await ready();
    await expect(page.locator('#deck-panel')).toContainText(name);
  };
  const desk = () => visit('Reading desk');
  const cross = async held => {
    if (!held) {
      await key('m');
      await button('Walk to Transporter').focus();
    }
    await page.evaluate(key => window.measure.arm(key), held ? 'ArrowRight' : 'Enter');
    if (held) await page.keyboard.down('ArrowRight');
    else await key('Enter');
    try {
      await page.waitForFunction(() => window.measure.arrived());
    } finally {
      if (held) await page.keyboard.up('ArrowRight');
    }
    await ready();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  };

  await page.goto('about:blank');
  assert(await page.evaluate(() => {
    const player = new Audio();
    player.muted = false;
    return player.muted;
  }), 'Test output must be muted');
  await page.addInitScript(observe, { ids, narration: !quiet });
  await page.goto(new URL('/?seed=motion-animated-beam', base).href);
  const resume = button('Resume aboard Alexandria');
  await expect(resume).toBeEnabled({ timeout: 45000 });
  assert(await page.evaluate(() => document.hasFocus()), 'Test page must have focus');
  if (graphics !== 'standard') await page.getByRole('combobox', { name: 'Graphics' }).selectOption(graphics);
  await resume.press('Enter');
  await ready();
  const renderer = await page.locator('#game-container canvas').evaluate(c => {
    if ('__readShip' in window) throw Error('Build without the test bridge to measure the live mixer');
    return c.getContext('2d') ? 'Canvas' : 'WebGL';
  });
  console.log(JSON.stringify({ ...options, version: browser.version(), renderer, fragments: ids.length }));
  if (canvas) assert.equal(renderer, 'Canvas');
  if (mode === 'smoke') {
    await page.getByRole('button', { name: 'Ship directory' }).click();
    await page.getByRole('tab', { name: 'Whole ship' }).click();
    await button('Go to Reading desk').click();
    await ready();
  } else await desk();
  await wait(5200);
  await take();
  const runs = [];
  const start = performance.now();
  if (mode === 'focus') {
    for (const held of [true, false]) {
      const ordinary = [], refocused = [];
      for (let i = 0; i < 6; i++) {
        await desk();
        if (i % 2) {
          // Generate trusted blur and focus without switching the user's apps.
          await page.evaluate(() => {
            const frame = document.createElement('iframe');
            frame.id = 'focus-target';
            frame.style.cssText = 'position:fixed;inset:0;width:12px;height:12px';
            document.body.append(frame);
            frame.contentWindow.focus();
          });
          await wait(280);
          await controls.focus();
          await page.evaluate(() => document.getElementById('focus-target').remove());
        }
        // Keep setup and the time spent out of focus out of the walk metrics.
        assert.deepEqual((await take()).focus, i % 2 ? ['blur', 'focus'] : []);
        await cross(held);
        const row = await take();
        assert.equal(row.walks.length, 1);
        assert.deepEqual(row.focus, []);
        (i % 2 ? refocused : ordinary).push(row);
      }
      const normal = summarize(ordinary), recovery = summarize(refocused);
      console.log(JSON.stringify({ held, normal, recovery }));
      assert(Math.abs(recovery.walkMedians[0] / normal.walkMedians[0] - 1) <= .1, 'Check focus recovery');
    }
  } else if (mode === 'interruptions') {
    for (let i = 0; i < 57; i++) {
      for (let j = 0; j < 8; j++) {
        await visit(j % 2 ? 'Reading desk' : 'Passage window');
        await wait(210);
      }
      await key('i');
      await page.getByRole('dialog').waitFor();
      await key('Escape');
      await ready();
      runs.push(await take());
    }
    const result = summarize(runs);
    console.log(JSON.stringify(result));
    assert.equal(result.menus, 513);
    if (!quiet) assert(result.audio.starts > 0 && result.audio.players <= 2, 'Check voice reuse');
  } else {
    do {
      for (const name of ['Passage window', 'Folding table', 'Pantry counter', 'Fitting bench',
        'Red’s workbench', 'Captain’s station', 'Fleet window', 'Reading desk']) {
        await visit(name);
        await wait(160);
        if (name === 'Pantry counter' || name === 'Captain’s station') {
          await key('e');
          await page.getByRole('button', { name: /^Talk to/ }).first().press('Enter');
          await wait(450);
          await key('Escape');
          await ready();
        }
      }
      await key('i');
      await page.getByRole('dialog').waitFor();
      await key('Escape');
      await ready();
      await cross(true);
      await desk();
      await cross(false);
      await desk();
      if (mode === 'tour') await wait(5400);
      const row = await take();
      assert.equal(row.walks.length, 2);
      assert.equal(row.menus.length, 12);
      runs.push(row);
      console.log(JSON.stringify({ lap: runs.length, ...summarize([row]) }));
    } while (mode === 'tour' && (performance.now() - start < 360000 || runs.length < 10));
    if (mode === 'tour') {
      const early = summarize(runs.slice(0, 5)), late = summarize(runs.slice(-5));
      console.log(JSON.stringify({ early, late, seconds: (performance.now() - start) / 1000 }));
      for (const i of [0, 1]) {
        assert(late.walkMedians[i] <= early.walkMedians[i] * 1.1, 'Check sustained walking speed');
      }
      // A late delay of a full additional frame warrants a repeat on the same hardware.
      for (const key of ['menu95', 'next95']) {
        assert(late[key] <= early[key] + early.frame95, 'Check sustained ' + key);
      }
      if (!quiet) {
        await expect.poll(() => page.evaluate(async () => (await window.measure.take()).audio.captain), {
          timeout: 120000,
        }).toBeGreaterThan(0);
      }
    }
    await key('Space');
    const site = page.getByRole('article', { name: 'The Ruined Scriptorium', exact: true });
    await site.getByRole('button', { name: 'Beam down' }).press('Enter');
    const pad = page.getByRole('status', { name: /Transporter pad/i });
    await pad.waitFor();
    await page.locator('.game-world[data-transport=false]:not([inert])').waitFor();
    await controls.focus();
    await wait(reduce ? 200 : 1300);
    await key('d');
    await pad.waitFor({ state: 'hidden' });
    await wait(300);
    await key('a');
    await pad.waitFor();
    await wait(300);
    await ready();
    await key('e');
    const dialogue = page.getByRole('dialog', { name: 'Dialogue', exact: true });
    const leave = dialogue.getByRole('button', { name: /Leave anyway|^Yes$/ });
    if (!reduce) {
      await dialogue.getByText('Press Space to skip').or(leave).first().waitFor();
      const reveal = button('Show full line');
      await reveal.evaluateAll(buttons => buttons[0]?.click());
    }
    await leave.press('Enter');
    await expect(page.locator('#deck-panel')).toContainText('Transporter', { timeout: 20000 });
    await ready();
    console.log(JSON.stringify({ returned: true, audio: (await take()).audio }));
  }
  const { audio } = await take();
  if (!quiet) assert(audio.starts > 0, 'No narration started');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
