// FILM_URL=http://127.0.0.1:33615 node scripts/visual-polish/delivery.mjs after
// Use build:e2e. One empty browser context per mode, with normal caching and a real clock.
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';

const pass = process.argv[2];
assert.ok(['before', 'after'].includes(pass));
const origin = new URL(process.env.FILM_URL);
assert.equal(origin.hostname, '127.0.0.1');
const viewport = { width: 1920, height: 1080 };
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--use-angle=metal', '--mute-audio'],
});

function summarize(entries) {
  const atlas = /\/ruins\/(neighborhoods|aftermath)(-normal)?\.webp$/;
  const changes = (p) =>
    atlas.test(p) || /\/(archivist-sheet\.webp|(neighborhoods|aftermath)\.json)$/.test(p);
  const image = /\.(webp|png|jpg|svg|avif)$/;
  const total = (rows) => rows.reduce((sum, r) => sum + r.bytes, 0);
  const network = entries.filter((e) => e.transfer && e.status !== 304);
  return {
    entries: entries.length,
    cached: entries.length - network.length,
    encodedBodyBytes: total(network),
    transferSize: entries.reduce((sum, r) => sum + r.transfer, 0),
    imageBytes: total(network.filter((e) => image.test(e.path))),
    atlasBytes: total(network.filter((e) => atlas.test(e.path))),
    changed: network.filter((e) => changes(e.path)).sort((a, b) => a.path.localeCompare(b.path)),
    optional: network.filter((e) => e.path.startsWith('/graphics/')),
  };
}

async function measure(mode, width) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  const cdp = await page.context().newCDPSession(page);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    performance.setResourceTimingBufferSize(3000);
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
  async function snapshot() {
    await page.waitForLoadState('networkidle');
    await cdp.send('HeapProfiler.collectGarbage');
    const heap = await cdp.send('Runtime.getHeapUsage');
    const entries = await page.evaluate(() =>
      [...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')]
        .filter((e) => new URL(e.name).origin === location.origin && e.name.startsWith('http:'))
        .map((e) => ({
          path: new URL(e.name).pathname,
          status: e.responseStatus,
          transfer: e.transferSize,
          bytes: e.encodedBodySize,
        })),
    );
    assert.ok(entries.length < 3000 && entries.length > 20);
    assert.deepEqual(
      entries.filter((e) => e.status >= 400 || /\/film\/|\.scratch|uhd|4k/i.test(e.path)),
      [],
    );
    return { ...summarize(entries), heap };
  }

  try {
    await page.goto(origin.origin + '/?seed=theme-library');
    await page.getByText('Archive synchronized').waitFor();
    const gate = await snapshot();
    const selector = page.locator('#launch-graphics');
    assert.equal(await selector.inputValue(), 'standard');
    if (mode !== 'standard') await selector.selectOption(mode);
    await page.getByRole('button', { name: /Resume aboard/ }).click();
    await page.getByRole('region', { name: 'Library Collection' }).waitFor();
    await page.waitForFunction((w) => document.querySelector('#game-container canvas').width === w, width);
    if (mode !== 'standard') {
      await page.waitForFunction(() =>
        performance
          .getEntriesByType('resource')
          .some((e) => e.name.endsWith('/graphics/deck/deck-sunrise.webp')),
      );
    }
    const deck = await snapshot();
    assert.equal(deck.optional.length, mode === 'standard' ? 0 : 1);
    await page.locator('#game-controls').focus();
    await page.keyboard.press('Space');
    const picker = page.getByRole('dialog', { name: 'Choose the next recovery site' });
    await picker.waitFor();
    const card = picker.getByRole('article', { name: 'East Branch Public Library', exact: true });
    if (!(await card.isVisible())) await picker.getByRole('button', { name: 'Next page' }).click();
    await card.getByRole('button', { name: /Beam down$/ }).click();
    await page.waitForFunction(
      () => window.__STARSHIP_E2E__?.themeId === 'library' && window.__STARSHIP_E2E__.inputReady,
    );
    const library = await snapshot();
    assert.deepEqual(library.optional, deck.optional);
    assert.deepEqual(errors, []);
    return { gate, deck, library };
  } finally {
    await page.close();
  }
}

const report = { chrome: browser.version(), viewport, seed: 'theme-library' };
try {
  for (const [mode, width] of Object.entries({ standard: 1536, enhanced: 1920, ultra: 2560 })) {
    const { gate, deck, library } = (report[mode] = await measure(mode, width));
    console.log(
      mode,
      gate.encodedBodyBytes,
      deck.encodedBodyBytes,
      library.encodedBodyBytes,
      library.atlasBytes,
    );
  }
  const dir = 'artifacts/polish/' + pass;
  mkdirSync(dir, { recursive: true });
  writeFileSync(dir + '/delivery.json', JSON.stringify(report, null, 2) + '\n');
} finally {
  await browser.close();
}
