// Run with Node 26. FILM_URL selects a loopback E2E production build.
// SMOKE=1 tests a single short Ultra trip. ROUNDS=3 balances order across runs.
// The sample is each browser animation tick in which Phaser issued WebGL draws.
// This excludes empty browser ticks and bypasses Phaser's delta smoothing.
// Submission cadence measures the game loop, not a scanout from a physical display.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';

const origin = new URL(process.env.FILM_URL || 'http://127.0.0.1:33604');
assert.equal(origin.hostname, '127.0.0.1');
const smoke = process.env.SMOKE === '1';
const sizes = { standard: [1536, 864], enhanced: [1920, 1080], ultra: [2560, 1440] };
// WITH_FILM=1 includes the separately staged 4K capture deck on compatible hardware.
if (process.env.WITH_FILM === '1') sizes.uhd = [3840, 2160];
const modes = smoke ? [sizes.uhd ? 'uhd' : 'ultra'] : Object.keys(sizes);
const viewport = { width: 1920, height: 1080 };
const rounds = smoke ? 1 : Number(process.env.ROUNDS || 1);
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--use-angle=metal', '--mute-audio'],
});

function summarize(stamps) {
  assert(stamps.length > 2, 'No rendered frames');
  const spans = stamps
    .slice(1)
    .map((t, i) => t - stamps[i])
    .sort((a, b) => a - b);
  const time = stamps.at(-1) - stamps[0];
  const percentile = (p) => +spans[Math.ceil(spans.length * p) - 1].toFixed(2);
  return {
    intervals: spans.length,
    elapsedMs: Math.round(time),
    fps: +((spans.length * 1000) / time).toFixed(2),
    p50Ms: percentile(0.5),
    p95Ms: percentile(0.95),
    p99Ms: percentile(0.99),
    maxMs: percentile(1),
    over25ms: spans.filter((t) => t > 25).length,
    over50ms: spans.filter((t) => t > 50).length,
  };
}

// Longest shortest path across this seeded site. Walk out, then return.
function route({ player, cells, entities, vault }, steps) {
  const id = (x, y) => y * cells[0].length + x;
  const blocked = new Set(entities.filter((e) => e.blocksMovement).map(({ position: p }) => id(p.x, p.y)));
  if (vault) blocked.add(id(vault.position.x, vault.position.y));
  const queue = [{ ...player, path: [] }];
  blocked.add(id(player.x, player.y));
  for (const { x, y, path } of queue) {
    for (const [key, dx, dy] of [
      ['w', 0, -1],
      ['a', -1, 0],
      ['s', 0, 1],
      ['d', 1, 0],
    ]) {
      const i = x + dx,
        j = y + dy;
      if (!cells[j]?.[i]?.walkable || blocked.has(id(i, j))) continue;
      blocked.add(id(i, j));
      queue.push({ x: i, y: j, path: [...path, { key, x: i, y: j }] });
    }
  }
  const out = queue.at(-1).path.slice(0, steps);
  assert(out.length > 0);
  const back = out
    .map(({ key }, index) => ({
      key: { w: 's', a: 'd', s: 'w', d: 'a' }[key],
      x: (out[index - 1] || player).x,
      y: (out[index - 1] || player).y,
    }))
    .reverse();
  return [...out, ...back];
}

async function measure(mode, round) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  page.setDefaultTimeout(25000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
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
    );
  });
  const film = mode === 'uhd';
  if (film) {
    await page.route('**/graphics/deck/deck-sunrise.webp', (route) =>
      route.fulfill({ path: resolve('.scratch/deck/4k.webp') }),
    );
  }
  await page.goto(origin.origin + '/?seed=alexandria-728' + (film ? '&capture=uhd' : ''));
  await page.getByText('Archive synchronized').waitFor();
  const selector = page.locator('#launch-graphics');
  if (!film) {
    assert.equal(await selector.inputValue(), 'standard');
    if (mode !== 'standard') await selector.selectOption(mode);
  }
  const gpu = await page.evaluate(() => {
    const canvas = document.querySelector('#game-container canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl || gl.isContextLost()) throw Error('No WebGL');
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    const b = (window._bench = {
      draws: [],
      detail: window.__STARSHIP_CAPTURE__?.textures.exists('detail-meridian-deck-sunrise') ?? false,
      lost: false,
      hidden: false,
      buffer: () => [gl.drawingBufferWidth, gl.drawingBufferHeight],
      uploaded: () =>
        performance.getEntriesByType('resource').some((x) => x.name.includes('/graphics/deck/')),
    });
    canvas.addEventListener('webglcontextlost', () => (b.lost = true));
    document.addEventListener('visibilitychange', () => (b.hidden ||= document.hidden));
    const texture = gl.texImage2D;
    gl.texImage2D = function (...args) {
      const image = args.at(-1);
      const value = texture.apply(this, args);
      if (
        (image?.width === 3942 && image?.height === 2214) ||
        (image?.width === 5840 && image?.height === 3280)
      )
        b.detail = true;
      return value;
    };
    // One sample per animation frame regardless of how many passes the scene uses.
    const draw = gl.drawElements;
    gl.drawElements = function (mode, count, type, offset) {
      draw.call(this, mode, count, type, offset);
      const t = document.timeline.currentTime;
      if (t !== b.draws.at(-1)) b.draws.push(t);
    };
    return {
      version: gl.getParameter(gl.VERSION),
      renderer: debug && gl.getParameter(debug.UNMASKED_RENDERER_WEBGL),
    };
  });
  assert.match(gpu.renderer, /Metal/i);
  const start = () =>
    page.evaluate(() => {
      window._bench.draws.length = 0;
    });
  const stop = async () => {
    const current = await page.evaluate(() => {
      const b = window._bench;
      return { draws: b.draws, buffer: b.buffer(), lost: b.lost, hidden: b.hidden || document.hidden };
    });
    assert.deepEqual(current.buffer, sizes[mode]);
    assert(!current.lost && !current.hidden);
    return summarize(current.draws);
  };
  await page.getByRole('button', { name: /Resume aboard/ }).click();
  await page.getByRole('region', { name: 'Library Collection' }).waitFor();
  await page.locator('#game-controls').focus();
  await page.waitForFunction(([w, h]) => window._bench.buffer().join() === [w, h].join(), sizes[mode]);
  if (mode !== 'standard') await page.waitForFunction(() => window._bench.detail);
  await page.waitForTimeout(smoke ? 250 : 1800);
  const detail = await page.evaluate(() => window._bench.detail && window._bench.uploaded());
  assert.equal(detail, mode !== 'standard');
  await page.evaluate(() => {
    const hint = document.querySelector('#deck-panel [role=status]');
    const stations = (window._bench.stations = []);
    new MutationObserver(() => stations.push(hint.textContent)).observe(hint, {
      subtree: true,
      characterData: true,
      childList: true,
    });
  });
  await start();
  for (let i = 0; i < (smoke ? 1 : 3); i++) {
    for (const [key, duration] of [
      ['d', 640],
      ['a', 1280],
      ['d', 640],
    ]) {
      await page.keyboard.down(key);
      await page.waitForTimeout(duration);
      await page.keyboard.up(key);
    }
  }
  const ship = await stop();
  const hints = await page.evaluate(() => window._bench.stations);
  assert(
    hints.some((x) => /Talk to/.test(x)),
    'No deck movement',
  );
  await page.keyboard.press('Space');
  const picker = page.getByRole('dialog', { name: 'Choose the next recovery site' });
  await picker.waitFor();
  const card = picker.getByRole('article', { name: /Aurora Observatory/ });
  if (!(await card.isVisible())) await picker.getByRole('button', { name: 'Next page' }).click();
  const beam = card.getByRole('button', { name: /Beam down$/ });
  await beam.focus();
  await start();
  await page.keyboard.press('Enter');
  await page.waitForFunction(
    () => window.__STARSHIP_E2E__?.themeId === 'observatory' && window.__STARSHIP_E2E__.inputReady,
  );
  const transit = await stop();
  const snapshot = await page.evaluate(() => window.__STARSHIP_E2E__);
  assert(snapshot.motionEnabled);
  const path = route(snapshot, smoke ? 3 : 24);
  await page.locator('#game-controls').focus();
  await page.waitForTimeout(smoke ? 100 : 750);
  await start();
  for (const step of path) {
    await page.keyboard.press(step.key);
    await page.waitForFunction(
      ({ x, y }) => {
        const p = window.__STARSHIP_E2E__?.player;
        return p?.x === x && p?.y === y;
      },
      step,
      { timeout: 5000 },
    );
  }
  const surface = await stop();
  const steps = await page.evaluate(() => window.__STARSHIP_E2E__.animatedStepsCompleted);
  assert.equal(steps, path.length);
  assert.deepEqual(errors, []);
  await page.close();
  console.log(
    JSON.stringify({
      round,
      mode,
      smoke,
      chrome: browser.version(),
      gpu,
      viewport,
      buffer: sizes[mode],
      detail,
      ship,
      transit,
      site: snapshot.themeId,
      seed: snapshot.seed,
      steps,
      surface,
    }),
  );
}
try {
  for (let i = 0; i < rounds; i++) {
    for (let j = 0; j < modes.length; j++) await measure(modes[(j + i) % modes.length], i + 1);
  }
} finally {
  await browser.close();
}
