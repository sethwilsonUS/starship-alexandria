// Match the 30 fps accessible cut by playing the game on a deterministic
// clock. Capture the DOM and the WebGL canvas at the same physical size.
import { chromium } from 'playwright';
import sharp from 'sharp';
import { objectArt } from '../../lamplight-objects/pickups.mjs';
import { planPath } from '../../../e2e/support/path.ts';
import { record, start, url } from './camera.mjs';
import { filmCast } from './cast.mjs';

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--use-angle=metal', '--mute-audio'],
});
async function film() {
  const p = await browser.newPage({
    viewport: { width: 1536, height: 864 },
    deviceScaleFactor: 2.5,
    reducedMotion: 'reduce',
  });
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on('pageerror', (error) => errors.push(error.message));
  const key = (k) => p.keyboard.press(k);
  const wait = (ms) => p.clock.runFor(ms);
  const state = () => p.evaluate(() => window.__STARSHIP_E2E__);
  const controls = p.locator('#game-controls');
  async function roll(id, length, first) {
    await record(
      p,
      id,
      length,
      errors,
      async (i) => {
        if (i === 12) await key('e');
        if (i === 17) await key('Space');
      },
      first,
    );
    const text = await p.locator('#dialogue-text').innerText();
    console.log(id, length, text);
    if (!text.includes({ locked: 'ivory wheels', tally: 'tally', unlocked: 'turn the wheels' }[id]))
      throw Error('Missed ' + id);
  }
  try {
    await p.clock.install({ time: start });
    await p.addInitScript(() =>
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
      ),
    );

    // Re-rasterize the coffer artwork before Phaser loads either state.
    for (const id of ['vault-caravan', 'vault-caravan-open']) {
      const body = await sharp(Buffer.from(objectArt(id)), { density: 288 })
        .png()
        .toBuffer();
      await p.route('**/lamplight/objects/' + id + '.png', (r) =>
        r.fulfill({ body, contentType: 'image/png' }),
      );
    }
    const seed = 'alexandria-27';
    await p.goto(url.origin + '/?capture=uhd&seed=' + seed);
    await p.getByText('Archive synchronized').waitFor();
    await p.getByRole('button', { name: /Resume aboard/ }).click();
    await controls.focus();
    await p.waitForFunction(
      () =>
        window.__STARSHIP_CAPTURE__?.canvas.width === 3840 &&
        window.__STARSHIP_CAPTURE__?.canvas.height === 2160,
    );
    await p.clock.pauseAt(new Date(+start + 120000));
    await wait(450);
    await p.addStyleTag({
      content: `
      .hud,.surface-controls,.hint-bar,.interaction-prompt,.area-label,.location-card,[aria-label="Library Collection"]{opacity:0!important}

      .game-world {filter:none!important}
      .dialogue-box{opacity:0}
      body.tally .dialogue-box{opacity:1;width:86%;top:50%;bottom:auto;transform:translateY(-50%);padding:4rem}
      .dialogue-box .dialogue-box__text{font-size:3.1rem;text-align:center;line-height:1.4;padding:0;margin:0;text-wrap:balance}
      .dialogue-box__code{display:block;margin:1.2rem 0 0;font-size:4.8rem}
      .dialogue-box__actions,.dialogue-box__hint,.dialogue-box__close{display:none!important}
    `,
    });
    await key('Enter');
    await wait(220);
    const card = p.getByRole('article', { name: /House of Caravans/ });
    if (!(await card.isVisible())) {
      await p.getByRole('button', { name: 'Next page' }).focus();
      await key('Enter');
      await wait(260);
    }
    await card.getByRole('button', { name: /Beam down$/ }).focus();
    await key('Enter');
    for (let i = 0; i < 250 && !(await state())?.inputReady; i++) await wait(100);
    await controls.focus();
    const s = await state();
    if (!s?.inputReady) throw Error('No landing');
    await filmCast(p, 'surface');

    if (s.vault?.position.x !== 36 || s.vault.position.y !== 42) throw Error('Coffer moved');
    async function reveal(id, x, y, length, first) {
      await controls.focus();
      // Approach the chest from the north so the Archivist faces the lock.
      const approach = id === 'tally' ? { x, y } : { x, y: y - 1 };
      for (const step of planPath(await state(), approach, 'on')) await key(step.key);
      if (id !== 'tally') await key('s');
      await wait(220);
      const pos = (await state()).player;
      if (pos.x !== x || pos.y !== y) throw Error('Walk missed ' + id + ' at ' + JSON.stringify(pos));
      await p.evaluate((isTally) => {
        document.body.classList.toggle('tally', isTally);
        const { player, camera } = window.__STARSHIP_CAPTURE__.scene.getScene('ExploreScene');
        // The studio take cropped a 544 x 306 area, 72 right and 43 down.
        // Frame it in camera here so the actor and chest draw at full size.
        camera.stopFollow().setZoom(isTally ? 2.5 : 3840 / 544);
        camera.centerOn(player.container.x + 72, player.container.y + 43);
      }, id === 'tally');
      await p.emulateMedia({ reducedMotion: 'no-preference' });
      await wait(600);
      await roll(id, length, first);
      await p.emulateMedia({ reducedMotion: 'reduce' });
      await wait(120);
      await key('Escape');
      await wait(1350);
    }
    await reveal('locked', 36, 41, 40, 0);
    await reveal('tally', 4, 14, 63, 17);
    await reveal('unlocked', 36, 41, 51, 4);
  } finally {
    await p.close();
  }
}
try {
  await film();
} finally {
  await browser.close();
}
