// Record real gameplay with the E2E seed override and ordinary keyboard input.
// Control the browser clock so screenshot and encoder latency don't alter movement.
import { chromium } from 'playwright';
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import ts from 'typescript';
import { parse } from 'yaml';
import { seedHope, prepareHope } from './hope.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    preview: { type: 'boolean' },
    encode: { type: 'boolean' },
    work: { type: 'string', default: '.asset-cache/nocturne/film/work' },
    url: { type: 'string', default: process.env.PLAYWRIGHT_BASE_URL ?? 'http://localhost:8080' },
  },
});
const routes = {
  harbor: [17, 'RRRR', 'Map of The Drowned Quay'],
  cathedral: [109, '↖↖L↖', 'Imani'],
  theatre: [236, 'RR↗', 'programme folded into a fan'],
  observatory: [49, '↙LL', 'Yuna Park'],
  university: [278, '↖↖L', 'forbidden knowledge'],
  caravan: [27, 'RRRRR', 'Valley of Diamonds'],
};
const seed = {
  ship: 4,
  landing: 4,
  ...Object.fromEntries(Object.entries(routes).map(([name, [n]]) => [name, n])),
  gardens: 155,
};
const destination = [
  'scriptorium',
  'cathedral',
  'university',
  'gardens',
  'harbor',
  'theatre',
  'observatory',
  'caravan',
];
const output = resolve(values.work, values.preview ? 'rehearsal' : 'rushes');
const rate = 30;
const scale = ':in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709:flags=lanczos';
const wide = 'scale=1920:1080' + scale;
// Use real desktop width for the uncropped takes, including the HUD.
const wideSites = new Set(['harbor', 'cathedral', 'theatre', 'observatory', 'university']);
const gallery = 'crop=1376:774:32:34,' + wide;
const centre = 'crop=1216:684:112:70,' + wide;
const expedition = 'crop=1376:774:32:82,' + wide;
// Keep the vault and the books at its feet in one composition. The
// tighter celebration clears the edge of the stall above the carpet.
const chest = 'crop=544:306:520:322,' + wide;
const close = 'crop=608:342:406:282,' + wide;

// Follow the two speakers down to the text box. Keep a 16:9 frame throughout.
function push(start, duration, from, to) {
  const p = '(0.5-0.5*cos(PI*clip((on-' + start + ')/' + duration + ',0,1)))';
  const [x, top, right, bottom] = from.map((a, i) => a + '+(' + (to[i] - a) + ')*' + p);
  const corners = [x, top, right, top, x, bottom, right, bottom].map((n) => "'" + n + "'").join(':');
  return 'perspective=' + corners + ':eval=frame:interpolation=cubic,' + wide;
}
// Keep the same border clear of the hint bar on both sides of the landing cut.
const follow = push(46, 26, [160, 74, 1280, 704], [208, 272, 1232, 848]);
const greeting = push(35, 30, [0, 0, 1536, 864], [256, 272, 1280, 848]);

const takes = {
  ship: [
    ['deck', 131, gallery],
    ['depart', 55, gallery],
  ],
  landing: [
    ['arrive', 72, 'crop=1120:630:160:74,' + wide],
    ['martha', 224, follow],
  ],
  harbor: [
    ['harbor', 72, wide],
    ['map', 69, wide],
  ],
  cathedral: [['cathedral', 94, wide]],
  theatre: [['theatre', 88, wide]],
  observatory: [['observatory', 222, greeting]],
  university: [['university', 88, wide]],
  caravan: [
    ['caravan', 63, expedition],
    ['sinbad', 62, 'crop=1184:666:128:98,' + wide, { still: true }],
    ['valley', 50, close],
    ['locked', 40, chest],
    ['tally', 63, 'crop=1740:978:0:ih-oh,' + wide, { first: 17 }],
    ['unlocked', 51, chest, { first: 4 }],
  ],
  gardens: [
    ['pool', 63, expedition],
    ['poem', 92, 'crop=2240:1260:250:190,' + wide, { still: true }],
    // Leave room for the final-page zoom, then follow him back at the game's scale.
    ['prize', 62, 'crop=896:504:272:152,' + wide],
    ['walkback', 27, push(0, 20, [272, 152, 1168, 656], [112, 70, 1328, 754])],
    // lift.mjs takes over on the reverse angle. Keep the whole JPEG sequence.
    ['home', 45, centre, { first: 4 }],
  ],
};

// Use the live game's own oscillators and stereo room for the recovery cue.
// Render it offline, at the film rate, to keep it separate from dialogue.
async function recovery(browser, complete) {
  // The room impulse is randomized. Preserve approved PCM when recapturing picture.
  const destination = resolve(output, complete ? 'complete.wav' : 'recovery.wav');
  if (existsSync(destination)) return;
  const page = await browser.newPage();
  try {
    const source = readFileSync(new URL('../../src/game/audio/recoveryChime.ts', import.meta.url), 'utf8');
    await page.addScriptTag({
      content: ts.transpile(source.replace('export function', 'function'), {
        target: ts.ScriptTarget.ES2022,
      }),
    });
    const pcm = await page.evaluate(async (complete) => {
      const context = new OfflineAudioContext(2, 48000 * 5, 48000);
      const cue = createRecoveryChime(context);
      cue.setVolume(0.5);
      cue.play(complete);
      const rendered = await context.startRendering();
      const left = rendered.getChannelData(0);
      const right = rendered.getChannelData(1);
      const stereo = new Float32Array(rendered.length * 2);
      for (let i = 0; i < rendered.length; i++) {
        stereo[i * 2] = left[i];
        stereo[i * 2 + 1] = right[i];
      }
      const bytes = new Uint8Array(stereo.buffer);
      let string = '';
      for (let i = 0; i < bytes.length; i += 16384)
        string += String.fromCharCode(...bytes.subarray(i, i + 16384));
      return btoa(string);
    }, complete);
    mkdirSync(output, { recursive: true });
    execFileSync(
      'ffmpeg',
      [
        '-v',
        'error',
        '-y',
        '-f',
        'f32le',
        '-ar',
        '48000',
        '-ac',
        '2',
        '-i',
        '-',
        '-c:a',
        'pcm_s24le',
        destination,
      ],
      { input: Buffer.from(pcm, 'base64') },
    );
  } finally {
    await page.close();
  }
}

function encode(name, frames, filter, { first = 0, still = false } = {}) {
  const path = resolve(output, name + '.mp4');
  const input = resolve(output, name, (still ? '0000' : '%04d') + '.jpg');
  execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-y',
      '-filter_threads',
      '3',
      '-framerate',
      String(rate),
      ...(still ? ['-loop', '1'] : ['-start_number', String(first)]),
      '-i',
      input,
      '-vf',
      filter + ',setsar=1,format=yuv420p',
      '-frames:v',
      String(frames),
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '12',
      '-threads',
      '4',
      '-colorspace',
      'bt709',
      '-color_primaries',
      'bt709',
      '-color_trc',
      'bt709',
      path,
    ],
    { stdio: 'inherit' },
  );
  const count = execFileSync('ffprobe', [
    '-v',
    'error',
    '-select_streams',
    'v:0',
    '-show_entries',
    'stream=nb_frames',
    '-of',
    'default=nw=1:nk=1',
    path,
  ]);
  if (Number(count) !== frames) throw new Error('Incomplete recording of ' + name);
}

// Leave Oz on the map so Sinbad is an ordinary find. Keep the vault reward.
async function prepareValley(p, roll) {
  const key = (k) => p.keyboard.press(k);
  const wait = (ms) => p.clock.runFor(ms);
  async function walk(route, x, y) {
    await p.locator('#game-controls').focus();
    for (const [, direction, count] of route.matchAll(/([wasd])(\d*)/g)) {
      for (let i = 0; i < Number(count || 1); i++) await key(direction);
    }
    await wait(100);
    const here = await p.evaluate(() => window.__STARSHIP_E2E__.player);
    if (here.x !== x || here.y !== y)
      throw new Error('Caravan detour missed ' + x + ',' + y + ' at ' + JSON.stringify(here));
  }
  async function interact(button) {
    await key(button);
    await wait(button === 'Escape' ? 1350 : 400);
  }
  await p.emulateMedia({ reducedMotion: 'reduce' });
  await wait(100);
  async function reveal(name, frames) {
    await p.emulateMedia({ reducedMotion: 'no-preference' });
    await wait(600);
    const events = await roll(name, frames, { 12: () => key('e'), 17: () => key('Space') });
    const line = events.at(-1).status.text;
    const expected = { locked: 'ivory wheels', tally: 'tally', unlocked: 'turn the wheels' }[name];
    if (!line?.includes(expected)) throw new Error('Missed ' + name + ' dialogue');
    await p.emulateMedia({ reducedMotion: 'reduce' });
    await wait(120);
  }
  await walk('a s25 d3 s6 d8 s', 36, 41);
  await reveal('locked', 49);
  await interact('Escape');
  await walk('a w a7 w6 a3 w25 d', 26, 9);
  await walk('a5 s3 a16 s2 a', 4, 14);
  // The actual narrow layout gives the four digits their own line.
  await p.setViewportSize({ width: 580, height: 864 });
  await wait(350);
  await reveal('tally', 80);
  await p.setViewportSize({ width: 1440, height: 864 });
  await wait(350);
  await interact('Escape');
  await walk('d10 s14 d7 s d7 s5 d2 s4 d5 w d s4', 36, 41);
  await reveal('unlocked', 75); // Revisit for the coffer's page.
  await interact('Escape');
  await interact('e');
  await interact('r');
  await p.locator('#fragment-label').waitFor({ timeout: 3000 });
  await interact('Escape');
  await walk('a w a7 w6 a3 w25 d', 26, 9);
  await p.emulateMedia({ reducedMotion: 'no-preference' });
  await wait(500);
}

// A stretched or partially loaded desktop can still produce 1920 × 1080
// exports. Check the drawing buffer and the actual deck before recording.
async function checkDesktop(p) {
  const fits = await p.locator('#game-container canvas').evaluate((canvas) => {
    const box = canvas.getBoundingClientRect();
    return (
      canvas.width === innerWidth &&
      canvas.height === innerHeight &&
      box.width === innerWidth &&
      box.height === innerHeight &&
      box.x === 0 &&
      box.y === 0
    );
  });
  if (!fits) throw new Error('Game canvas did not fill the desktop at capture scale');
  const dock = await p.getByRole('region', { name: 'Library Collection' }).boundingBox();
  if (!dock || dock.y < 754) throw new Error('Deck controls overlap the frame');
}

async function capture(browser, site) {
  const p = await browser.newPage({
    viewport: { width: wideSites.has(site) ? 1536 : 1440, height: 864 },
    reducedMotion: 'no-preference',
    deviceScaleFactor: site === 'caravan' ? 3 : site === 'gardens' ? 2 : 1,
  });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 256));
  });
  const key = (k) => p.keyboard.press(k);
  function press(sequence, frame) {
    const actions = {};
    const keys = {
      U: 'ArrowUp',
      D: 'ArrowDown',
      L: 'ArrowLeft',
      R: 'ArrowRight',
      '↘': 's+d',
      '↙': 's+a',
      '↗': 'w+d',
      '↖': 'w+a',
    };
    for (const direction of sequence) {
      const input = keys[direction];
      actions[frame] = () => key(input);
      frame += input.includes('+') ? 8 : 6;
    }
    return actions;
  }
  const controls = p.locator('#game-controls');
  async function roll(name, frames, actions = {}) {
    const events = [];
    // Suppress the initial offer to leave while the shot dissolves in.
    // Restore the live prompt as soon as the Archivist steps off the pad.
    // This keeps the water, weather and character motion running on cue.
    let padMask =
      wideSites.has(name) || name === 'pool' || name === 'caravan'
        ? await p.addStyleTag({ content: '.interaction-prompt { opacity: 0 !important; }' })
        : null;
    if (name) mkdirSync(resolve(output, name), { recursive: true });
    for (let i = 0; i < frames; i++) {
      if (errors.length) throw new Error(errors.join('\n'));
      if (actions[i]) await actions[i]();
      await p.clock.runFor(Math.round(((i + 1) * 1000) / rate) - Math.round((i * 1000) / rate));
      if (!name) continue;
      const status = await p.evaluate(() => {
        const snap = window.__STARSHIP_E2E__;
        return {
          player: snap?.player,
          surface: snap?.cells[snap.player.y][snap.player.x]?.surface,
          ready: snap?.inputReady,
          moves: snap?.animatedStepsCompleted,
          prompt: document.querySelector('.interaction-prompt')?.innerText,
          text: document.querySelector('#dialogue-text')?.innerText,
          title: document.querySelector('h2')?.innerText,
        };
      });
      const previous = events.at(-1)?.status;
      if (JSON.stringify(previous) !== JSON.stringify(status)) {
        events.push({ frame: i, status });
      }
      if (padMask && !status.prompt?.includes('Transporter pad')) {
        await padMask.evaluate((node) => node.remove());
        padMask = null;
      }
      if (values.preview && i % 12 && i !== frames - 1) continue;
      await p.screenshot({
        path: resolve(output, name, String(i).padStart(4, '0') + '.jpg'),
        scale: name === 'tally' || name === 'poem' ? 'device' : 'css',
        type: 'jpeg',
        quality: 97,
        timeout: 12000,
      });
    }
    if (name) {
      if (await p.locator('#resume-title').count()) throw new Error('Page reloaded while recording ' + name);
      console.log(name, frames, events.at(-1)?.status);
      writeFileSync(resolve(output, name + '.json'), JSON.stringify(events, null, 2) + '\n');
      return events;
    }
  }
  try {
    const start = new Date('2026-01-01T03:00:00Z');
    await p.clock.install({ time: start });
    // Record the source gameplay without playing the finished opening over it.
    await p.addInitScript(() => localStorage.setItem('starship-alexandria-opening', 'seen'));
    if (site === 'gardens') await seedHope(p);
    await p.goto(values.url + '/?seed=alexandria-' + seed[site]);
    await p.getByText('Archive synchronized').waitFor();
    await p
      .getByRole('button', {
        name: site === 'gardens' ? 'Resume aboard Alexandria' : 'Begin recovery mission',
      })
      .click();
    await controls.focus();
    await p.clock.pauseAt(new Date(start.getTime() + 120000));
    await p.clock.runFor(450);
    await checkDesktop(p);
    if (site === 'ship') {
      // Film only the canvas for the radio call. Keep the HTML controls in
      // layout so the camera and keyboard still behave exactly as in play.
      await p.addStyleTag({
        content: '.hud, [aria-label="Library Collection"] { opacity: 0 !important; }',
      });
      // Join the clockwork wren partway through its first turn. Its
      // salute anticipates the Archivist stepping off the compass.
      await p.clock.runFor(7750);
      // Keep the sky and the crew moving during the fifteen frames
      // that used to be a still. The footfalls stay on the score.
      await roll('deck', 131, {
        67: () => p.keyboard.down('d'),
        99: () => p.keyboard.up('d'),
      });
    }
    await key(site === 'ship' ? 'e' : 'Enter');
    await p.clock.runFor(180);
    const index = Math.max(0, destination.indexOf(site));
    if (index >= 6) {
      await p.getByRole('button', { name: 'Next page' }).focus();
      await key('Enter');
      await p.clock.runFor(250);
    }
    await p
      .getByRole('button', { name: /Beam down$/ })
      .nth(index % 6)
      .focus();
    await key('Enter');
    if (site === 'ship') {
      await roll('depart', 55);
      return;
    }
    if (site === 'landing') {
      await roll(null, 81);
      await roll('arrive', 72);
    } else {
      await roll(null, 174);
    }
    const dismiss = p.getByRole('button', { name: 'Got it' });
    if (await dismiss.count()) {
      await dismiss.focus();
      await key('Enter');
    }
    await controls.focus();
    async function recover(pageName, title, reaction, frames) {
      await key('e');
      await p.clock.runFor(600);
      const page = p.locator('article[role=dialog]');
      await page.locator('img').evaluate((el) => el.decode(), null, { timeout: 5000 });
      if (!(await page.innerText()).includes(title)) throw new Error('Missed ' + title);
      if (Boolean(await p.locator('#area-complete').count()) !== (pageName === 'poem'))
        throw new Error('Only Hope may complete an area');
      if (pageName === 'poem') {
        const increase = page.getByRole('button', { name: 'Increase reading text size' });
        for (let i = 0; i < 2; i++) await increase.click({ force: true });
        await p.clock.runFor(180);
        if (!(await page.innerText()).includes('150%')) throw new Error('Missed the reader close-up');
      }
      await roll(pageName, 1);
      await p.clock.runFor(2400);
      await key('Escape');
      await roll(reaction, frames);
    }
    if (site === 'landing') {
      await roll('martha', 224, { ...press('↘↘RR', 7), 57: () => key('e') });
      if (!(await p.locator('#dialogue-text').count())) throw new Error('Missed Martha');
    } else if (Object.hasOwn(routes, site)) {
      const [, directions, goal] = routes[site];
      if (site === 'caravan') await prepareValley(p, roll);
      const actions = press(directions, 12);
      if (site === 'observatory') {
        actions[47] = () => key('e');
        actions[57] = () => key('Space');
      }
      const events = await roll(site, takes[site][0][1], actions);
      if (!events.some((e) => e.status.prompt?.includes(goal))) throw new Error('Missed ' + goal);
      if (site === 'observatory') {
        const { npcs } = parse(
          readFileSync(new URL('../../public/content/npcs.yaml', import.meta.url), 'utf8'),
        );
        const greeting = npcs.find((npc) => npc.id === 'yuna').firstMeet[0].text;
        if (events.at(-1).status.text !== greeting) throw new Error('Missed Dr. Park’s greeting');
      }
      if (site === 'harbor') {
        await key('e');
        await p.clock.runFor(400);
        await key('Escape');
        await p.clock.runFor(300);
        await controls.focus();
        await key('m');
        await p.clock.runFor(380);
        await p.getByRole('dialog', { name: 'Area Map' }).waitFor();
        await roll('map', 80, { 13: () => key('ArrowUp'), 22: () => key('ArrowUp') });
        if (!(await p.locator('button:focus').innerText()).includes('lantern room'))
          throw new Error('Map route missing');
      }
      if (site === 'caravan') await recover('sinbad', goal, 'valley', 65);
    } else if (site === 'gardens') {
      await prepareHope(p);
      await roll('pool', 63, press('RDD', 9));
      await recover('poem', 'Hope', 'prize', 62);
      await controls.focus();
      await roll('walkback', 27, press('UUL', 3));
      await roll(null, 12, { 1: () => key('e') });
      await p.clock.runFor(2500);
      await key('y');
      await roll('home', 144);
      if (!(await p.locator('body').innerText()).match(/\b19\s*\/\s*155/))
        throw new Error('Book did not reach the shelf');
    }
  } finally {
    await p.close();
  }
}

if (values.preview && values.encode) throw new Error('Rehearsal frames cannot be encoded');
const browser = values.encode
  ? null
  : await chromium.launch({
      args: ['--enable-gpu', '--disable-background-timer-throttling'],
    });
try {
  if (browser && !values.preview) {
    if (!positionals.length || positionals.includes('caravan')) await recovery(browser, false);
    if (!positionals.length || positionals.includes('gardens')) await recovery(browser, true);
  }
  for (const site of positionals.length ? positionals : Object.keys(seed)) {
    if (!Object.hasOwn(seed, site)) throw new Error('Unknown setup ' + site);
    if (browser) await capture(browser, site);
    if (!values.preview) for (const take of takes[site]) encode(...take);
  }
} finally {
  await browser?.close();
}
