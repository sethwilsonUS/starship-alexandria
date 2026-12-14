// Record real gameplay with the E2E seed override and ordinary keyboard input.
// Control the browser clock so screenshot and encoder latency don't alter movement.
import { chromium } from 'playwright';
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import ts from 'typescript';
import { parse } from 'yaml';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    preview: { type: 'boolean' },
    encode: { type: 'boolean' },
    work: { type: 'string', default: '.asset-cache/deluge/films' },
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
const full = 'scale=1800:1080' + scale + ',pad=1920:1080:60:0:0x050f1e';
const centre = 'crop=1216:684:112:70,' + wide;
const expedition = 'crop=1376:774:32:82,' + wide;
const chest = 'crop=576:324:432:282,' + wide;
const close = 'crop=672:378:384:214,' + wide;

// Follow the two speakers down to the text box and the returning volume
// up to the shelf. Keep the same aspect ratio through each camera move.
function push(start, duration, from, to) {
  const p = '(0.5-0.5*cos(PI*clip((on-' + start + ')/' + duration + ',0,1)))';
  const [x, top, right, bottom] = from.map((a, i) => a + '+(' + (to[i] - a) + ')*' + p);
  const corners = [x, top, right, top, x, bottom, right, bottom].map((n) => "'" + n + "'").join(':');
  return 'perspective=' + corners + ':eval=frame:interpolation=cubic,' + wide;
}
const follow = push(46, 26, [144, 72, 1296, 720], [208, 272, 1232, 848]);
const greeting = 'pad=1536:864:48:0:0x050f1e,' + push(35, 30, [0, 0, 1536, 864], [256, 272, 1280, 848]);
const shelving = push(59, 57, [112, 70, 1328, 754], [370, 166, 1010, 526]);

const takes = {
  ship: [
    ['deck', 116, centre],
    ['depart', 55, centre],
  ],
  landing: [
    ['arrive', 72, 'crop=1152:648:144:72,' + wide],
    ['martha', 224, follow],
  ],
  harbor: [
    ['harbor', 72, full],
    ['map', 69, full],
  ],
  cathedral: [['cathedral', 94, full]],
  theatre: [['theatre', 88, full]],
  observatory: [['observatory', 222, greeting]],
  university: [['university', 88, full]],
  caravan: [
    ['caravan', 63, expedition],
    ['sinbad', 62, full, { still: true }],
    // A wider, static crop leaves the whole move to the game's camera.
    ['valley', 65, 'crop=896:504:272:152,' + wide],
    ['locked', 40, chest],
    ['tally', 63, 'crop=1740:978:0:1120,' + wide, { first: 17 }],
    ['unlocked', 51, chest, { first: 4 }],
  ],
  gardens: [
    ['pool', 63, expedition],
    ['poem', 81, 'crop=2240:1260:250:190,' + wide, { still: true }],
    ['prize', 62, close],
    ['home', 138, shelving, { first: 6 }],
  ],
};

// Use the live game's own oscillators and stereo room for the recovery cue.
// Render it offline, at the film rate, to keep it separate from dialogue.
async function recovery(browser, complete) {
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
        resolve(output, complete ? 'complete.wav' : 'recovery.wav'),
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

// In alexandria-27, recover the other page and the coffer reward before
// recording the last find. Ordinary key taps with reduced motion off camera.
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
  await walk('d10 s14 d7 s d7 s5 d2 s4 d5 w', 35, 37);
  await interact('e');
  await p.locator('#fragment-label').waitFor({ timeout: 3000 });
  await interact('Escape');
  await walk('d s4', 36, 41);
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

async function capture(browser, site) {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 864 },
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
    await p.goto(values.url + '/?seed=alexandria-' + seed[site]);
    await p.getByText('Archive synchronized').waitFor();
    await p.getByRole('button', { name: 'Begin recovery mission' }).click();
    await controls.focus();
    await p.clock.pauseAt(new Date(start.getTime() + 120000));
    await p.clock.runFor(450);
    if (site === 'ship') {
      await roll('deck', 116, {
        52: () => p.keyboard.down('d'),
        84: () => p.keyboard.up('d'),
      });
    }
    await key(site === 'ship' ? 'e' : 'Enter');
    await p.clock.runFor(180);
    const index = Math.max(0, destination.indexOf(site));
    if (index >= 4) {
      await p.getByRole('button', { name: 'Sites 5–8' }).focus();
      await key('Enter');
      await p.clock.runFor(250);
    }
    await p
      .getByRole('button', { name: /Lock coordinates/ })
      .nth(index % 4)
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
      if (site === 'caravan' && !(await p.locator('#area-complete').count()))
        throw new Error('The Valley must be the last page');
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
        const { npcs } = parse(readFileSync(new URL('../../public/content/npcs.yaml', import.meta.url), 'utf8'));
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
      await roll('pool', 63, press('RDD', 9));
      await recover('poem', 'Hope', 'prize', 62);
      await controls.focus();
      await roll(null, 39, { ...press('UUL', 3), 28: () => key('e') });
      await p.clock.runFor(2500);
      await key('y');
      await roll('home', 144);
      if (!(await p.locator('body').innerText()).match(/1\s*\/\s*155/))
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
  if (browser && (!positionals.length || positionals.includes('gardens'))) await recovery(browser, false);
  if (browser && (!positionals.length || positionals.includes('caravan'))) await recovery(browser, true);
  for (const site of positionals.length ? positionals : Object.keys(seed)) {
    if (!Object.hasOwn(seed, site)) throw new Error('Unknown setup ' + site);
    if (browser) await capture(browser, site);
    if (!values.preview) for (const take of takes[site]) encode(...take);
  }
} finally {
  await browser?.close();
}
