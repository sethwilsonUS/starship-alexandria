import type Phaser from 'phaser';
import type { GeneratedExpedition, ThemeId } from '@/game/expeditions/types';
import { SeededRandom } from '@/game/expeditions/rng';
import { center, type RuinLight } from './scenery';

const light: Record<ThemeId, [color: string, strength: number, angle: number]> = {
  scriptorium: ['#aad9ff', 0.29, -0.43],
  cathedral: ['#d6bfff', 0.31, 0.35],
  university: ['#ffd78e', 0.36, -0.53],
  gardens: ['#90e6d6', 0.29, -0.31],
  harbor: ['#88dfff', 0.2, 0.27],
  theatre: ['#ffd19f', 0.23, -0.18],
  observatory: ['#97efff', 0.24, 0.3],
  caravan: ['#ffd682', 0.21, -0.42],
  school: ['#ffc06b', 0.27, -0.5],
  library: ['#ffe69c', 0.25, 0.36],
  rec: ['#9af8ff', 0.27, -0.18],
  depot: ['#9ca9ff', 0.23, 0.41],
};

function shadow(ctx: CanvasRenderingContext2D, rng: SeededRandom, theme: ThemeId) {
  ctx.fillStyle = '#03091e';
  if (theme === 'gardens' || theme === 'university' || theme === 'school') {
    ctx.globalAlpha = 0.55;
    for (let j = 0; j < 95; j++) {
      const x = rng.int(-250, 230);
      const y = rng.int(-160, 160);
      if (Math.abs(x - y * 0.3) < 101) continue;
      ctx.beginPath();
      ctx.ellipse(x, y, rng.int(12, 46), rng.int(5, 36), rng.next() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // The remnants of a crossing beam, broken just above the walkway.
    ctx.globalAlpha = 0.67;
    for (const x of [-166, -112, 124, 164]) {
      ctx.fillRect(x, -230, rng.int(7, 28), rng.int(263, 492));
    }
    ctx.fillRect(-250, -129, 167, 15);
    ctx.fillRect(71, 21, 180, 9);
  }
}

function shafts(ctx: CanvasRenderingContext2D, rng: SeededRandom, theme: ThemeId) {
  ctx.fillStyle = light[theme][0];
  for (let j = 0; j < 18; j++) {
    const x = rng.int(-148, 124);
    const width = rng.int(2, 28);
    ctx.globalAlpha = rng.next() * 0.24 + 0.12;
    ctx.beginPath();
    ctx.moveTo(x, -213);
    ctx.lineTo(x + width, -213);
    ctx.lineTo((x + width) * 1.38, 203);
    ctx.lineTo(x * 1.38, 203);
    ctx.fill();
  }
  if (theme !== 'cathedral') return;
  // Broken tracery, foreshortened along the aisle.
  ctx.globalAlpha = 1;
  ctx.translate(13, 34);
  ctx.scale(1, 0.66);
  ctx.filter = 'blur(2px)';
  for (let i = 0; i < 24; i++) {
    ctx.rotate(Math.PI / 12);
    if ([4, 5, 6, 12, 18].includes(i)) continue;
    ctx.fillStyle = ['#ec68a5', '#70c8ff', '#ffd080', '#b399ff'][i % 4];
    ctx.beginPath();
    ctx.moveTo(27, 0);
    ctx.bezierCurveTo(102, -15, 112, -8, 124, 0);
    ctx.bezierCurveTo(112, 8, 102, 15, 27, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(139, 0, 9, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** One 2 MiB texture per active expedition. Its two frames are shared by
 * every room, then released once the last image has been destroyed. */
function projection(scene: Phaser.Scene, theme: ThemeId) {
  const key = 'lamplight-sky-' + theme;
  const size = 512;
  const texture = scene.textures.createCanvas(key, size * 2, size)!;
  const ctx = texture.getContext();
  const rng = new SeededRandom(key);
  for (const [layer, draw] of [shadow, shafts].entries()) {
    texture.add(layer === 0 ? 'cover' : 'light', 0, layer * size, 0, size, size);
    ctx.save();
    ctx.translate(layer * size + 256, 256);
    ctx.beginPath();
    ctx.rect(-256, -256, size, size);
    ctx.clip();
    ctx.save();
    ctx.rotate(light[theme][2]);
    ctx.filter = 'blur(3.5px)';
    draw(ctx, rng, theme);
    ctx.restore();
    // Both masks fade to zero before the frame edge.
    ctx.globalCompositeOperation = 'destination-in';
    const fade = ctx.createRadialGradient(0, 0, 60, 0, 0, 252);
    fade.addColorStop(0, '#fff');
    fade.addColorStop(0.55, '#ffffff8f');
    fade.addColorStop(1, '#ffffff00');
    ctx.fillStyle = fade;
    ctx.fillRect(-256, -256, size, size);
    ctx.restore();
  }
  texture.refresh();
  return key;
}

/** Shadows stay under loose objects and shafts pass behind the characters.
 * Both follow the architecture in world space. */
export function skylight(scene: Phaser.Scene, world: GeneratedExpedition, ratio: number) {
  const theme = world.themeId;
  const [tint, strength, angle] = light[theme];
  const shafts: RuinLight[] = [];
  const key = projection(scene, theme);
  const origin = world.cells[world.spawn.y][world.spawn.x].zoneId;
  const images: Phaser.GameObjects.Image[] = [];
  const rng = new SeededRandom(world.seed + '|' + theme + '|skylight');
  for (const zone of world.zones) {
    const first = zone.id === origin;
    if (!first && (zone.bounds.x2 - zone.bounds.x1 < 4 || rng.chance(0.34))) continue;
    const point = first ? world.spawn : zone.center;
    const side = first ? Math.sign(angle) : rng.chance(0.5) ? -1 : 1;
    const x = (center(point.x) + side * (first ? 211 : 99)) * ratio;
    const y = (center(point.y) + (first ? -61 : rng.int(-75, 75))) * ratio;
    const spread = (first ? 834 : 619) * ratio;
    // Sample the same shafts for the cast. Keep these broad sources out
    // of the seven hardware point-light slots reserved for fixtures.
    shafts.push({ x, y, color: parseInt(tint.slice(1), 16), radius: spread / 2, intensity: strength * 2.8 });
    images.push(
      scene.add.image(x, y, key, 'cover').setDisplaySize(spread, spread).setAlpha(0.52),
      scene.add
        .image(x, y, key, 'light')
        .setDisplaySize(spread, spread)
        .setDepth(0.12)
        .setBlendMode('ADD')
        .setAlpha(strength),
    );
  }
  return { images, shafts, releaseTexture: () => scene.textures.remove(key) };
}
