// Opt-in release diagnostic. See docs/EXPEDITION_MEMORY.md for interpretation.
import assert from 'node:assert/strict';
import { parseArgs } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium, firefox, webkit, expect } from '@playwright/test';
import { silenceOutput } from './silence.mjs';

const { values } = parseArgs({
  options: {
    browser: { type: 'string', default: 'webkit' },
    trips: { type: 'string', default: '100' },
    gc: { type: 'boolean' },
    quiet: { type: 'boolean' },
    'full-motion': { type: 'boolean' },
  },
});
const engines = { chromium, firefox, webkit };
assert(Object.hasOwn(engines, values.browser), 'Choose chromium, firefox or webkit');
const trips = Number(values.trips);
assert(Number.isSafeInteger(trips) && trips > 0, 'Expected a positive integer for --trips');
const motion = Boolean(values['full-motion']);
const narration = !values.quiet;
const origin = new URL(process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:8080');
assert(origin.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname), 'Use a local release server');
const emit = data => console.log(JSON.stringify(data));

// All probes live in the ephemeral browser, never the production bundle. Weak
// references let us observe collection without keeping retired objects alive.
function installProbes(narration) {
  if (window !== top) return;
  localStorage.setItem('starship-alexandria-opening', 'seen');
  localStorage.setItem('starship-alexandria-save', JSON.stringify({
    version: 7,
    state: {
      schemaVersion: 7, hasSeenHowToPlay: true, hasSeenSurfaceHints: true,
      collectedFragmentIds: ['inferno-stars'], settings: { narrationEnabled: narration, masterVolume: 0.6 },
    },
  }));

  const players = new Set();
  window.Audio = new Proxy(window.Audio, {
    construct(target, args, newTarget) {
      const player = Reflect.construct(target, args, newTarget);
      players.add(new WeakRef(player));
      return player;
    },
  });

  // Phaser schedules the next loop before the current play ends. Short room
  // cues share the backend, so group outstanding starts by buffer duration.
  const buffers = new Map();
  if (window.AudioBufferSourceNode) {
    const { start } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const seconds = Math.round(this.buffer?.duration ?? 0);
      start.apply(this, args);
      buffers.set(seconds, (buffers.get(seconds) ?? 0) + 1);
      this.addEventListener('ended', () => {
        const count = buffers.get(seconds) - 1;
        if (count) buffers.set(seconds, count);
        else buffers.delete(seconds);
      }, { once: true });
    };
  }

  const canvases = new Set();
  const seen = new WeakSet();
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (...args) {
    if (!seen.has(this)) {
      canvases.add(new WeakRef(this));
      seen.add(this);
    }
    return getContext.apply(this, args);
  };
  function remaining(refs) {
    const live = [];
    for (const ref of refs) {
      const value = ref.deref();
      if (value) live.push(value);
      else refs.delete(ref);
    }
    return live;
  }

  // Net texture handles count explicit disposal only. The driver can delay
  // release or reclaim objects when the page loses its graphics context.
  let textures = 0;
  const tracked = new WeakSet();
  for (const type of [window.WebGLRenderingContext, window.WebGL2RenderingContext]) {
    if (!type) continue;
    const { createTexture, deleteTexture } = type.prototype;
    type.prototype.createTexture = function () {
      const texture = createTexture.call(this);
      if (texture && !tracked.has(texture)) {
        tracked.add(texture);
        textures++;
      }
      return texture;
    };
    type.prototype.deleteTexture = function (texture) {
      deleteTexture.call(this, texture);
      if (tracked.delete(texture)) textures--;
    };
  }

  // Time each movement key to the appearance or disappearance of the
  // accessible pad prompt. This includes the intentional step animation.
  const atPad = () => Boolean(document.querySelector('.interaction-prompt[aria-label*="transporter pad" i]'));
  let pending;
  const steps = [];
  const nextFrames = [];
  addEventListener('keydown', event => {
    if (event.code === 'KeyD' || event.code === 'KeyA') {
      const time = event.timeStamp;
      pending = { time, onPad: atPad() };
      requestAnimationFrame(() => nextFrames.push(performance.now() - time));
    }
  }, true);
  new MutationObserver(() => {
    if (pending && atPad() !== pending.onPad) {
      steps.push(performance.now() - pending.time);
      pending = undefined;
    }
  }).observe(document, { subtree: true, childList: true, attributeFilter: ['aria-label'] });

  window.sampleExpedition = () => {
    const live = remaining(canvases);
    return {
      stepsMs: steps.splice(0),
      nextFrameMs: nextFrames.splice(0),
      nodesInDocument: document.getElementsByTagName('*').length,
      players: remaining(players).length,
      unfinishedSourcesBySeconds: Object.fromEntries(buffers),
      canvases: live.length,
      canvasPixels: live.reduce((sum, canvas) => sum + canvas.width * canvas.height, 0),
      netTextures: textures,
    };
  };
}

const browser = await engines[values.browser].launch({
  args: values.browser === 'chromium' ? ['--mute-audio'] : undefined,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: motion ? 'no-preference' : 'reduce',
  });
  page.setDefaultTimeout(20000);
  page.on('pageerror', error => { console.error(error); process.exitCode = 1; });
  await page.addInitScript(silenceOutput);
  await page.addInitScript(installProbes, narration);
  await page.goto(new URL('/?seed=motion-animated-beam', origin).href);
  const button = (name, root = page) => root.getByRole('button', { name });
  const controls = page.locator('#game-controls');
  const deck = page.locator('#deck-panel');
  const ready = page.locator('.game-world[data-transport=false]:not([inert])');
  const pad = page.getByRole('status', { name: /transporter pad/i });
  const key = name => page.keyboard.press(name);
  const sample = () => page.evaluate(() => window.sampleExpedition());
  const heap = values.browser === 'chromium' ? await page.context().newCDPSession(page) : null;

  async function checkpoint(trip, stage) {
    if (values.gc && trip) await page.requestGC();
    const data = await sample();
    if (heap) {
      const { usedSize, backingStorageSize } = await heap.send('Runtime.getHeapUsage');
      const { jsEventListeners } = await heap.send('Memory.getDOMCounters');
      Object.assign(data, { heapBytes: usedSize, backingBytes: backingStorageSize, jsEventListeners });
    }
    emit({ stage, trip, ...data });
  }

  const launch = button(/Resume aboard/);
  await expect(launch).toBeEnabled({ timeout: 20000 });
  await launch.press('Enter');
  await expect(controls).toBeFocused();
  await key('m');
  await page.getByRole('tab', { name: 'Whole ship' }).press('Enter');
  await button('Go to Transporter').press('Enter');
  await expect(deck).toContainText('Transporter');
  const bridge = await page.evaluate(() => '__readShip' in window);
  assert(!bridge, 'Use the release build without the test bridge');
  await delay(700);
  emit({ browser: values.browser, version: browser.version(), trips, motion, narration, gc: Boolean(values.gc) });
  await checkpoint(0, 'launch');
  for (let trip = 1; trip <= trips; trip++) {
    const start = performance.now();
    await key('Space');
    const picker = page.getByRole('dialog', { name: 'Choose the next recovery site' });
    const site = picker.getByRole('article', { name: 'The Ruined Scriptorium', exact: true });
    await button(/Beam down$/, site).press('Enter');
    await pad.waitFor();
    await ready.waitFor();
    await controls.focus();
    await delay(motion ? 1200 : 170);
    for (const direction of ['d', 'a', 'd', 'a']) {
      await key(direction);
      await delay(motion ? 300 : 120);
      await pad.waitFor({ state: direction === 'd' ? 'hidden' : 'visible' });
    }
    await expect(controls).toBeFocused();
    await key('e');
    const dialogue = page.getByRole('dialog', { name: 'Dialogue', exact: true });
    const leave = button(/Leave anyway|^Yes$/, dialogue);
    // Skip the typewriter in a full-motion run so throughput does not depend
    // on how quickly the browser can animate a hundred characters.
    if (motion) {
      await dialogue.getByText('Press Space to skip').or(leave).first().waitFor();
      const reveal = button('Show full line', dialogue);
      if (await reveal.isVisible()) await reveal.press('Enter');
    }
    await leave.press('Enter');
    await expect(deck).toContainText('Transporter', { timeout: 20000 });
    await expect(controls).toBeFocused();
    // Deck labels can reappear before the return beam releases the controls.
    await ready.waitFor();
    await delay(430);
    const tripMs = performance.now() - start;
    const data = await sample();
    assert.equal(data.stepsMs.length, 4, 'Missing movement response on trip ' + trip);
    emit({ stage: 'return', trip, tripMs, ...data });
    if (trip === 1 || trip % 25 === 0 || trip === trips) await checkpoint(trip, 'sample');
    if (trip % 25 === 0 && trip < trips) {
      await delay(8000);
      emit({ stage: 'rest', trip, ...await sample() });
    }
  }
  await delay(15000);
  emit({ stage: 'idle', trip: trips, ...await sample() });
  await checkpoint(trips, 'final');
} finally {
  await browser.close();
}
