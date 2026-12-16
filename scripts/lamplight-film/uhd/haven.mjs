// East Branch, from the launch film. Capture actual gameplay in a test browser,
// slowing only the game clock, then pipe each frame directly into ffmpeg.
// From the repo root with a local capture-enabled E2E server running,
// FILM_URL=http://127.0.0.1:33604 node scripts/lamplight-film/uhd/haven.mjs
// Use --tag for the earlier aisle chase or --leap-only for just the long cart hold.
// Add --proof to check blocking and save selected JPEGs without encoding.
import { chromium } from 'playwright';
import { encodeTake } from './camera.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import { filmCast } from './cast.mjs';

const tag = process.argv.includes('--tag');
const leapOnly = process.argv.includes('--leap-only');
const proof = process.argv.includes('--proof');
const url = new URL(process.env.FILM_URL ?? 'http://127.0.0.1:33604');
if (url.hostname !== '127.0.0.1') throw Error('This take requires a local E2E build');
url.search = '?capture=uhd&seed=' + (tag ? 'zoomies-439' : 'theme-library');
const out = '.scratch/uhd';
await mkdir(out, { recursive: true });

async function land(p) {
  const start = new Date('2026-01-01T03:00:00Z');
  await p.clock.install({ time: start });
  await p.addInitScript(() => {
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
      })
    );
  });
  const wait = (t) => p.clock.runFor(t);
  const key = (k) => p.keyboard.press(k);
  await p.goto(url.href);
  await p.getByText('Archive synchronized').waitFor();
  await p.getByRole('button', { name: /Resume aboard Alexandria/ }).click();
  const control = p.locator('#game-controls');
  await control.focus();
  await p.clock.pauseAt(new Date(+start + 120000));
  await wait(450);
  await key('Enter');
  await wait(220);
  const card = p.getByRole('article', { name: /East Branch Public Library/ });
  if (!(await card.isVisible())) {
    await p.getByRole('button', { name: 'Next page' }).focus();
    await key('Enter');
    await wait(340);
  }
  await p.evaluate(() => {
    const g = window.__STARSHIP_CAPTURE__;
    if (g?.canvas.width !== 3840 || g.canvas.height !== 2160) throw Error('Expected a 4K capture canvas');
    window.age = 0;
    g.events.on('poststep', (_time, delta) => {
      if (window.__STARSHIP_E2E__?.themeId === 'library') window.age += Math.min(100, delta);
    });
  });
  await card.getByRole('button', { name: /Beam down$/ }).focus();
  await key('Enter');
  await wait(2800);
  for (let i = 0; i < 80; i++) {
    if (await p.evaluate(() => window.age > 0 && window.__STARSHIP_E2E__.inputReady)) break;
    await wait(100);
  }
  await control.focus();
  await p.addStyleTag({
    content:
      '.hud,.surface-controls,.hint-bar,.interaction-prompt,.area-label,.location-card{opacity:0!important}',
  });
  // Anchor the take to the simulation rather than a particular asset load time.
  const age = await p.evaluate(() => {
    const scene = window.__STARSHIP_CAPTURE__.scene.getScene('ExploreScene');
    const cat = scene.children.list.find((o) => o.texture?.key === 'lamplight-haven');
    if (!cat) throw Error('Missing Haven sprite');
    window.film = { scene, cat };
    return window.age;
  });
  if (tag) {
    const perched = () => p.evaluate(() => window.__STARSHIP_E2E__.havenPerch === 'returnCart');
    for (let i = 0; i < 90 && !(await perched()); i++) await wait(125);
    if (!(await perched())) throw Error('Haven missed the return cart');
    for (let i = 0; i < 5; i++) {
      await key('a');
      await wait(210);
    }
    for (let i = 0; i < 600 && (await perched()); i++) await wait(8);
    if (await perched()) throw Error('Haven stayed on the cart');
    await p.evaluate(() => {
      const { scene, cat } = window.film;
      const { x, y } = window.__STARSHIP_E2E__.player;
      if (x !== 20 || y !== 7 || !cat.visible) throw Error('Missed aisle mark');
      scene.game.loop.sleep();
      scene.game.loop.smoothStep = false;
      scene.camera.stopFollow();
    });
    return;
  }
  if (age < 1 || age > 2967) throw Error('Missed library arrival cue at ' + age + 'ms');
  if (age < 2967) await wait(2967 - Math.round(age));
  await key('a');
  await wait(210);
  await key('a');
  await wait(110);
  for (let i = 0; i < 160; i++) {
    if (await p.evaluate(() => window.film.cat.visible && window.film.cat.y < 617)) break;
    await wait(8);
  }
  console.log(
    'Ready',
    await p.evaluate(() => {
      const { scene, cat } = window.film;
      if (!cat.visible || cat.x !== 2360 || Math.abs(cat.y - 612.66) > 0.1)
        throw Error('Missed first running pose');
      const g = scene.game;
      g.loop.sleep();
      g.loop.smoothStep = false;
      scene.camera.stopFollow();
      return { age: window.age, x: cat.x, y: cat.y, frame: cat.frame.name };
    })
  );
}

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-gpu', '--use-angle=metal', '--disable-background-timer-throttling', '--mute-audio'],
});
const p = await browser.newPage({
  viewport: { width: 3840, height: 2160 },
  deviceScaleFactor: 1,
  reducedMotion: 'no-preference',
});
p.setDefaultTimeout(12000);
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
try {
  await land(p);
  await filmCast(p, 'haven');
  const cdp = await p.context().newCDPSession(p);
  try {
    if (tag) await encoder('tag', 167, (push) => aisle(p, cdp, push));
    else if (leapOnly) await encoder('leap', 345, (push) => take(p, cdp, 0, 625, push));
    else {
      // Advance one continuous game clock, including eight frames of pre-roll
      // and the two hidden behind the insert at the start of the nuzzle.
      await encoder('run', 36, (push) => take(p, cdp, 0, 43, push));
      await encoder('leap', 345, (push) => take(p, cdp, 44, 388, push));
      await encoder('nuzzle', 235, (push) => take(p, cdp, 389, 625, push));
    }
  } finally {
    await cdp.detach();
  }
} catch (e) {
  console.log((await p.locator('body').innerText()).slice(0, 700));
  throw e;
} finally {
  await browser.close();
}

function ride(i) {
  const ease = (s, n) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, (i - s) / n)));
  const stop = 60,
    n = 15,
    linear = Math.min(i, stop - n) - 8,
    u = Math.max(0, Math.min(1, (i - stop + n) / n));
  const center = 2330 - 9.25 * (linear + n * u * (1 - u * 0.5)) - 69.375 * ease(29, 26);
  if (i >= 389)
    return {
      cx: 1841 + 8 * ease(390, 118),
      cy: 486 - 8 * ease(394, 100),
      width: 476,
      trim: 1 - ease(391, 54),
    };
  return {
    cx: center - 5 * ease(113, 165),
    // As the cart fills the frame, follow the near boot a little lower.
    // Hold space below the full cyan oval without losing the tips of the ears.
    cy: 480 + 9 * ease(33, 22) + ease(113, 165) + 11.5 * ease(135, 124),
    width: 244 + 59 * ease(29, 24) - 53 * ease(113, 165) + 5 * ease(135, 124) + 9 * ease(315, 78),
    trim: 0,
  };
}

function tick(frame) {
  // Hold the final contact a further two frames without repeating images.
  const k = frame <= 602 ? frame : 602 + ((frame - 602) * 21) / 23;
  const step = 1000 / 39.5;
  return Math.round(
    k <= 69 ? k * step : k <= 389 ? 69 * step + (k - 69) * 24.7 : 69 * step + 320 * 24.7 + (k - 389) * 10.3
  );
}

function encoder(name, length, capture) {
  const args = proof ? null : [
    '-y',
    '-loglevel',
    'error',
    '-filter_threads',
    '3',
    '-f',
    'image2pipe',
    '-framerate',
    '30',
    '-vcodec',
    'mjpeg',
    '-i',
    'pipe:0',
    '-an',
    '-vf',
    'sidedata=mode=delete:type=ICC_PROFILE,' +
      'scale=3840:2160:in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=lanczos,setsar=1,format=yuv420p,' +
      'setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709',
    '-c:v',
    'libx264',
    '-crf',
    '11',
    '-preset',
    'veryfast',
    '-threads',
    '4',
    '-color_primaries',
    'bt709',
    '-colorspace',
    'bt709',
    '-color_trc',
    'bt709',
    '-movflags',
    '+faststart',
  ];
  return encodeTake('ad-' + name, length, args, errors, capture);
}

async function take(p, cdp, first, last, push) {
  const acts = { 4: 'a', 12: 'a', 20: 'a', 28: 'w', 36: 'd', 402: 'e' };
  const samples = [8, 22, 43, 58, 66, 76, 135, 180, 215, 248, 278, 315, 388, 391, 440, 499, 550, 625];
  for (let i = first; i <= last; i++) {
    if (errors.length) throw Error(errors.join(' '));
    if (acts[i]) await p.keyboard.press(acts[i]);
    const ms = tick(i) - tick(i - 1);
    if (i) await p.clock.runFor(ms);
    const state = await p.evaluate(
      ({ ms, cx, cy, width, trim }) => {
        const { scene, cat } = window.film;
        const g = scene.game,
          c = scene.camera;
        c.setZoom(c.width / width);
        c.centerOn(cx, cy);
        g.events.once('poststep', () => {
          // Ease out of the original nuzzle crop within the camera itself.
          const visible = c.width / c.zoom;
          c.setZoom(c.zoom / (1 - (trim * 188) / 1920));
          c.centerOn(cx - (trim * 34 * visible) / 1920, cy - (trim * 38.875 * visible) / 1920);
        });
        g.loop.step(g.loop.lastTime + ms);
        return [
          cat.x,
          cat.y,
          cat.frame.name,
          c.zoom,
          c.midPoint.x,
          c.midPoint.y,
          window.__STARSHIP_E2E__.player,
        ];
      },
      { ...ride(i), ms: i ? ms : 0 }
    );
    if (i === 76 && (state[0] !== 1880 || state[1] !== 499)) throw Error('Haven missed the cart');
    if (i === 499 && state[2] !== 58) throw Error('Missed petting cue');
    if (samples.includes(i))
      console.log(
        i,
        state.map((x) => (typeof x === 'number' ? Math.round(x * 10) / 10 : JSON.stringify(x))).join(' ')
      );
    if (leapOnly && (i < 44 || i > 388)) continue;
    if (i < 8 || i === 389 || i === 390 || (proof && !samples.includes(i))) continue;
    const frame = Buffer.from(
      (await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 100 })).data,
      'base64'
    );
    if (proof) await writeFile(out + '/haven-' + i + '.jpg', frame);
    else await push(frame);
  }
}

// Match the described cut's 60 Hz game cues without duplicating frames.
// Move the game camera along the old 1280 × 800 editorial crop.
async function aisle(p, cdp, push) {
  const points = [
    [0, 1],
    [75, 61],
    [118, 104],
    [132, 114],
    [144, 132],
    [166, 154],
  ];
  const samples = [0, 10, 23, 46, 69, 84, 92, 110, 115, 120, 132, 138, 142, 150, 161, 166];
  let last = 0;
  for (let i = 0; i <= 166; i++) {
    if (errors.length) throw Error(errors.join(' '));
    const j = points.findIndex(([end]) => i <= end && end > 0);
    const [a, t] = points[j - 1],
      [b, u] = points[j];
    // The reference camera picks up the descending paws just after takeoff.
    const at = 58 + Math.round(((t + ((u - t) * (i - a)) / (b - a)) * 1000) / 60);
    const ms = at - last;
    last = at;
    await p.clock.runFor(ms);
    const motion = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, (i - 68) / 80)));
    const width = 628 - 205 * motion;
    const cx = 1640 + (294 + 167 * motion + width / 2 - 640) * 1.125;
    const cy = 600 + (108 + 158 * motion + (width * 9) / 32 - 400) * 1.125;
    const state = await p.evaluate(
      ({ cx, cy, width, ms }) => {
        const { scene, cat } = window.film;
        const c = scene.camera,
          g = scene.game;
        c.setZoom(c.width / width);
        c.centerOn(cx, cy);
        g.loop.step(g.loop.lastTime + ms);
        return [
          cat.x,
          cat.y,
          cat.frame.name,
          c.midPoint.x,
          c.midPoint.y,
          document.querySelector('.interaction-prompt')?.innerText,
        ];
      },
      { cx, cy, width: width * 1.125, ms }
    );
    if (i === 138 && !state.at(-1)?.includes('Haven nips')) throw Error('Missed the heel tap');
    if (samples.includes(i)) console.log(i, at, state);
    if (proof && !samples.includes(i)) continue;
    const bytes = Buffer.from(
      (await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 100 })).data,
      'base64'
    );
    if (proof) await writeFile(out + '/tag-' + String(i).padStart(3, '0') + '.jpg', bytes);
    else await push(bytes);
  }
}
