// Local film camera only. Keep each actor's game pose, masks, transform and
// depth, drawing its current frame directly from the game's vector originals.
import { filmLibrary } from './library.mjs';
import { havenSheet } from '../../lamplight-objects/haven.mjs';
import { sheet } from '../../lamplight-cast/archivist.mjs';
import { keeper } from '../../lamplight-cast/keeper.mjs';
import { bookbinder } from '../../lamplight-cast/bookbinder.mjs';
import { survivor } from '../../lamplight-cast/survivors.mjs';

// Same 96-unit cells and 6-column layout as lamplight-cast/build.cjs.
function companion(draw, deck) {
  const rows = deck ? 7 : 4;
  let art = '';
  for (let i = 0; i < 6 * rows; i++) {
    const x = (i % 6) * 96;
    const y = Math.floor(i / 6) * 96;
    art += '<g transform="translate(' + x + ' ' + y + ')">' + draw(i, deck) + '</g>';
  }
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" width="1152" height="' +
    rows * 192 +
    '" viewBox="0 0 576 ' +
    rows * 96 +
    '" stroke-linejoin="round" stroke-linecap="round">' +
    art +
    '</svg>'
  );
}

// Install once, after the chosen scene has created its cast. Phaser removes
// the temporary textures and camera hooks as the scene shuts down.
export async function filmCast(page, take) {
  if (!['deck', 'surface', 'haven'].includes(take)) throw Error('Unknown cast: ' + take);
  const deck = take === 'deck';
  const sheets = {
    archivist: sheet(deck ? 'deck' : 'lamplight').svg,
  };
  if (deck) {
    sheets.kit = companion(bookbinder, true);
    sheets.felix = companion(keeper, true);
  } else if (take === 'haven') {
    await filmLibrary(page);
    sheets.cat = havenSheet();
  } else {
    const ids = await page.evaluate(() => [
      ...window.__STARSHIP_CAPTURE__.scene.getScene('ExploreScene').survivors.keys(),
    ]);
    sheets.survivors = ids.map((id) => [id, companion((i) => survivor(id, i), false)]);
  }
  await page.evaluate(
    async ({ deck, sheets }) => {
      const game = window.__STARSHIP_CAPTURE__;
      const scene = game.scene.getScene(deck ? 'ShipScene' : 'ExploreScene');
      async function actor(sprite, svg, size, cols = 6, cell = 192) {
        const img = new Image();
        img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
        try {
          await img.decode();
        } finally {
          URL.revokeObjectURL(img.src);
        }
        const key = 'film-' + sprite.texture.key;
        const tex = scene.textures.createCanvas(key, size, size);
        const ctx = tex.getContext();
        let last;
        function render() {
          if (!sprite.scene || !sprite.visible) return;
          const frame = sprite.frame;
          const n = Number(frame.name);
          if (n !== last) {
            ctx.clearRect(0, 0, size, size);
            ctx.drawImage(
              img,
              (n % cols) * cell,
              Math.floor(n / cols) * cell,
              cell,
              cell,
              0,
              0,
              size,
              size
            );
            tex.refresh();
            last = n;
          }
          const w = sprite.displayWidth;
          const h = sprite.displayHeight;
          // Transport scans crop the actor from the top, in source pixels.
          const cut = sprite.isCropped && sprite._crop.y;
          sprite.setTexture(key).setDisplaySize(w, h);
          if (cut) {
            const y = (cut * size) / cell;
            sprite.setCrop(0, y, size, Math.max(1, size - y));
          }
          game.events.once('postrender', () => {
            sprite.setFrame(frame).setDisplaySize(w, h);
            if (cut) sprite.setCrop(0, cut, cell, Math.max(1, cell - cut));
          });
        }
        game.events.on('poststep', render);
        scene.events.once('shutdown', () => {
          game.events.off('poststep', render);
          scene.textures.remove(key);
        });
      }
      if (deck) {
        await actor(scene.archivist.sprite, sheets.archivist, 768, 16);
        await actor(scene.crew[0].sprite, sheets.kit, 768);
        await actor(scene.crew[1].sprite, sheets.felix, 768);
      } else {
        if (sheets.cat) {
          const cat = scene.children.list.find((o) => o.texture?.key === 'lamplight-haven');
          await actor(cat, sheets.cat, 1152, 8, 128);
        }
        await actor(scene.player.bearer.sprite, sheets.archivist, sheets.cat ? 1536 : 768, 16);
        for (const [id, svg] of sheets.survivors ?? [])
          await actor(scene.survivors.get(id).sprite, svg, 768);
      }
    },
    { deck, sheets }
  );
}
