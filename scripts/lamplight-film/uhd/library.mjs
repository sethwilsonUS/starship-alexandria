// The Haven camera can fill the UHD frame with just three floor tiles.
// Keep this Cycles pass on the editing machine and preserve the current
// scene's anchor, world dimensions, contact shadow, depth and live lights.
import { readFile } from 'node:fs/promises';

export async function filmLibrary(page) {
  const src = '.scratch/detail/film';
  const frames = JSON.parse(await readFile(src + '.json', 'utf8'));
  const passes = await Promise.all(['.png', '-normal.png'].map((suffix) => readFile(src + suffix, 'base64')));
  await page.evaluate(async ({ frames, passes }) => {
    const scene = window.__STARSHIP_CAPTURE__.scene.getScene('ExploreScene');
    const [color, normal] = await Promise.all(passes.map(async (data) => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + data;
      await image.decode();
      return image;
    }));
    const key = 'film-library';
    const atlas = scene.textures.addImage(key, color, normal);
    if (!atlas?.dataSource[0]) throw Error('Missing East Branch film textures');
    for (const [name, { left, top, w, h, density }] of Object.entries(frames)) {
      atlas.add(name, 0, left, top, w * density, h * density);
    }
    let carts = 0;
    for (const obj of scene.children.list) {
      if (obj.texture?.key !== 'lamplight-neighborhoods' && obj.texture?.key !== 'lamplight-ruins') continue;
      const name = obj.frame.name;
      if (!Object.hasOwn(frames, name)) continue;
      const { displayWidth, displayHeight, originX, originY } = obj;
      obj.setTexture(key, name).setOrigin(originX, originY).setDisplaySize(displayWidth, displayHeight);
      if (name === 'returnCart') carts++;
    }
    if (carts !== 1) throw Error('Expected one East Branch cart. Found ' + carts);
    scene.events.once('shutdown', () => scene.textures.remove(key));
  }, { frames, passes });
}
