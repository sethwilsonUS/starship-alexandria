// Run from the repo root with the local E2E build. All assets come from the checkout.
// node scripts/lamplight-film/uhd/reader.mjs [austen|poem|title] [--proof]
import { chromium } from 'playwright';
import { encodeTake } from './camera.mjs';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const dir = resolve('.scratch/uhd');
mkdirSync(dir + '/reader', { recursive: true });
const url = new URL(process.env.FILM_URL || 'http://127.0.0.1:33604');
if (url.hostname !== '127.0.0.1') throw Error('Use a local E2E build');
url.search = '?capture=uhd&seed=269';
const proof = process.argv.includes('--proof');
const tasks = process.argv.slice(2).filter(arg => arg !== '--proof');
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio', '--enable-gpu', '--use-angle=metal'] });

const errors = [];
function checkPage() {
  if (errors.length) throw Error(errors.join(' '));
}

async function reader(poem) {
  // Both plates are the live reader. Restore just the relevant fragment so the
  // camera does not have to play through a whole expedition to film each insert.
  const p = await browser.newPage({
    viewport: poem ? { width: 1440, height: 864 } : { width: 1552, height: 738 },
    deviceScaleFactor: poem ? 4 : 3,
    reducedMotion: 'no-preference',
  });
  p.on('pageerror', e => errors.push(e.message));
  p.setDefaultTimeout(15000);
  await p.route('**/*', route => {
    const request = new URL(route.request().url());
    return ['data:', 'blob:'].includes(request.protocol) || request.origin === url.origin
      ? route.continue() : route.abort();
  });
  await p.addInitScript(id => {
    localStorage.setItem('starship-alexandria-save', JSON.stringify({
      version: 7, state: {
        schemaVersion: 7, collectedFragmentIds: [id], hasSeenHowToPlay: true,
        settings: { narrationEnabled: id !== 'dickinson-hope', musicEnabled: false,
          sfxEnabled: false, ambienceEnabled: false },
      },
    }));
  }, poem ? 'dickinson-hope' : 'pride-prejudice-truth');
  await p.goto(url.href);
  await p.getByText('Archive synchronized').waitFor();
  await p.getByRole('button', { name: 'Resume aboard Alexandria' }).click();
  await p.getByRole('region', { name: 'Library Collection' }).waitFor();
  await p.locator('#game-controls').focus();
  await p.keyboard.press('l');
  await p.getByRole('combobox', { name: 'Filter books' }).selectOption('recovered');
  const label = poem ? 'Hope' : 'A Truth Universally Acknowledged';
  await p.getByRole('button', { name: 'Read ' + label, exact: true }).press('Enter');
  const book = p.locator('article[role=dialog]');
  await book.locator('img').evaluate(el => el.decode());
  const increase = book.getByRole('button', { name: 'Increase reading text size' });
  for (let n = 0; n < (poem ? 2 : 4); n++) await increase.click({ force: true });
  await p.mouse.move(0, 0);
  await book.getByText(poem ? '150%' : '200%').waitFor();
  if (!poem) await book.getByRole('button', { name: 'Pause narration' }).waitFor();
  await p.evaluate(() => document.fonts.ready);
  return p;
}

function encode(name, frames, filters, capture) {
  const args = proof ? null : [
    '-v', 'error', '-y', '-filter_threads', '3', '-framerate', '30',
    '-f', 'image2pipe', '-vcodec', 'png', '-i', 'pipe:0',
    '-vf', filters + 'scale=3840:2160:out_range=tv:out_color_matrix=bt709:flags=lanczos,setsar=1,format=yuv420p,'
      + 'setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709',
    '-frames:v', String(frames), '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-threads', '4',
    '-crf', '12', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
  ];
  return encodeTake(name, frames, args, errors, capture);
}

async function austen() {
  const p = await reader(false);
  // A 3x reader raster supplies at least one source pixel per output pixel
  // throughout the approved push from 1312x738 to 1280x720 CSS pixels.
  const bytes = await p.screenshot({ clip: { x: 120, y: 0, width: 1312, height: 738 } });
  await p.close();
  checkPage();
  if (proof) return writeFileSync(dir + '/reader/austen.png', bytes);
  const ease = '(0.5-0.5*cos(PI*clip(on/225,0,1)))';
  const x = '48*' + ease;
  const y = '27*' + ease;
  const r = '3936-' + x;
  const b = '2214-' + y;
  const corners = [x, y, r, y, x, b, r, b].map(n => "'" + n + "'").join(':');
  await encode('austen', 183, 'loop=loop=182:size=1:start=0,format=gbrp,perspective='
    + corners + ':eval=frame:interpolation=cubic,', push => push(bytes));
}

async function poem() {
  const p = await reader(true);
  // Reuse the illustrated cover at its exact game position. Step its SVG
  // clock explicitly for the same gust and chirp as the 96-frame edit.
  await p.addStyleTag({ content:
    'header[data-performance=dickinson] :is(#illustration-description,button){display:none!important}' });
  await p.locator('header[data-performance=dickinson] > img').evaluate((img, xml) => {
    const doc = new DOMParser().parseFromString(xml, 'image/svg+xml');
    const bird = document.importNode(doc.documentElement, true);
    if (!bird.querySelector('animateTransform')) throw Error('Missing animated bird');
    const box = img.getBoundingClientRect();
    const cover = img.parentElement.getBoundingClientRect();
    img.style.visibility = 'hidden';
    Object.assign(bird.style, {
      display: 'block', position: 'absolute', maxWidth: 'none', margin: '0',
      width: box.width + 'px', height: box.height + 'px',
      top: (box.top - cover.top) + 'px', left: (box.left - cover.left) + 'px',
    });
    img.parentElement.appendChild(bird);
    bird.pauseAnimations();
    window.dickinson = bird;
  }, readFileSync('public/fifth/reader/dickinson.svg', 'utf8'));
  await encode('poem', 96, '', async push => {
    for (let i = 0; i < 96; i++) {
      checkPage();
      if (proof && ![0, 48, 95].includes(i)) continue;
      await p.evaluate(t => window.dickinson.setCurrentTime(t), 0.406 + i * 3.44 / 95);
      const bytes = await p.screenshot({ clip: { x: 125, y: 95, width: 1120, height: 630 } });
      if (proof) writeFileSync(dir + '/reader/poem-' + i + '.png', bytes);
      else await push(bytes);
    }
    await p.close();
  });
}

// Rebuild the lockup from the game's vector mark and type. The star center
// stays at (1920, 568) in UHD so the original glint follows the music cue.
async function title() {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 2 });
  page.on('pageerror', e => errors.push(e.message));
  const font = path => 'url(data:font/woff2;base64,' + readFileSync('public/fonts/' + path + '.woff2', 'base64') + ')';
  const emblem = readFileSync('public/lamplight/emblem.svg', 'utf8');
  const serif = font('literata/Literata-Latin-Variable');
  const ui = font('atkinson-hyperlegible/AtkinsonHyperlegible-Bold');
  await page.setContent(`<!doctype html>
    <style>
      @font-face { font-family: Reading; font-weight: 200 900; src: ${serif} }
      @font-face { font-family: Screen; font-weight: 700; src: ${ui} }
      body {
        height: 100vh; margin: 0; color: #e6f5f6; font: 700 40px/1 Screen; text-align: center;
        background:
          radial-gradient(ellipse 175px 145px at 50% 29%, #83d4d928, transparent),
          radial-gradient(ellipse 1160px 685px at 50% 45%, #132f49, #08192d 50%, #020815);
      }
      canvas { position:absolute; inset:0; width:100%; height:100%; }
      div { position:absolute; inset-inline:0; }
      svg { width: 184px; height: 184px; position:absolute; left:868px; top:218px; }
      .class { top:455px; color:#b6f4f0; font-size:72px; letter-spacing:38px; padding-left:38px; }
      .name {
        top:551px; color:#ffe7b1; font:400 184px/1 Reading; letter-spacing:-3px;
        text-shadow:0 4px #77361a, 0 12px 48px #020615eb;
      }
      .url { top:819px; display:flex; justify-content:center; align-items:center; gap:27px; }
      .url::before,.url::after { content:''; width:110px; height:2px; background:#deb570; }
    </style>
    <canvas width="3840" height="2160"></canvas>
    ${emblem}
    <div class="class">STARSHIP</div>
    <div class="name">Alexandria</div>
    <div class="url">starship-alexandria.vercel.app</div>`);
  await page.evaluate(async () => {
    await document.fonts.ready;
    const c = document.querySelector('canvas').getContext('2d');
    let seed = 269;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 345; n++) {
      const x = rand() * c.canvas.width;
      const y = rand() * c.canvas.height;
      const center = Math.hypot((x - 1920) / 1920, (y - 1080) / 1080);
      if (center < 0.52 && rand() < 0.86) continue;
      c.beginPath();
      c.arc(x, y, 0.9 + rand() ** 2 * 3.6, 0, 2 * Math.PI);
      c.fillStyle = 'rgba(208, 233, 255, ' + (0.07 + 0.54 * rand() ** 2) + ')';
      c.fill();
    }
  });
  const bytes = await page.screenshot();
  await page.close();
  checkPage();
  writeFileSync(dir + '/title.png', bytes);
}

try {
  for (const shot of tasks.length ? tasks : ['title', 'austen', 'poem']) await ({ austen, poem, title })[shot]();
} finally {
  await browser.close();
}
