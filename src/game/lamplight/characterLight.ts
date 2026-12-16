import type { FootstepSurface, ThemeId } from '../expeditions/types';
import type { Position } from '@/types/game';
import type { RuinLight } from './scenery';
import type { SHIP_PHASES } from './ship';

export type Sky = ThemeId | (typeof SHIP_PHASES)[number];

// Light arriving through the open roof or observation windows. Direction is
// from the character to the source, in screen space, with north at the top.
const skyLight: Record<Sky, [number, number]> = {
  sunrise: [-1, 0xffc87e],
  day: [-0.18, 0xc1eeff],
  sunset: [1, 0xff8855],
  night: [0.7, 0x66e7e4],
  scriptorium: [-0.68, 0x9ecaff],
  cathedral: [0.72, 0xd2aafe],
  university: [-1, 0xffd29a],
  gardens: [-0.82, 0x8bd8ff],
  harbor: [0.42, 0x8acfff],
  theatre: [-0.16, 0xffbc88],
  observatory: [0.84, 0x6dfbd9],
  caravan: [-1, 0xffc675],
  school: [-0.84, 0xffb55c],
  library: [0.56, 0xffdb92],
  rec: [-0.24, 0x73f3ff],
  depot: [0.9, 0x92b6ff],
};

export type Ground = FootstepSurface | 'transporter';
const reflected: Record<Ground, string> = {
  transporter: '#49f7ef',
  water: '#53dcff',
  grass: '#8cca77',
  stone: '#96c1ff',
  wood: '#ffa14d',
  dirt: '#cf8751',
  sand: '#ffc356',
};

/** Blend nearby lights with skylight, so two lamps do not flip the shadow
 * abruptly when walking across their midpoint. The character's own lantern
 * already lights the hand in the cel, but can illuminate a nearby survivor. */
export function characterLight(
  sky: Sky,
  surface: Ground,
  position: Position,
  fixtures: readonly RuinLight[],
  lantern?: Position,
) {
  const [fromX, tint] = skyLight[sky];
  let x = fromX,
    y = -1,
    weight = 1;
  let r = tint >> 16,
    g = (tint >> 8) & 255,
    b = tint & 255;
  function add(point: Position, radius: number, intensity: number, color: number) {
    const dx = point.x - position.x,
      dy = point.y - position.y;
    const d2 = dx * dx + dy * dy;
    if (d2 >= radius * radius) return;
    const d = Math.sqrt(d2);
    const strength = intensity * (1 - d / radius) ** 2 * 3;
    const gradient = strength / Math.max(48, d);
    x += dx * gradient;
    y += dy * gradient;
    r += (color >> 16) * strength;
    g += ((color >> 8) & 255) * strength;
    b += (color & 255) * strength;
    weight += strength;
  }
  for (const light of fixtures) add(light, light.radius, light.intensity, light.color);
  if (lantern) add(lantern, 233, 1.36, 0xffb764);
  // Quantize to the source pixels. Opposing sources shorten the shadow.
  const scale = 14 / Math.max(weight, Math.hypot(x, y));
  // Direction and exposure are separate. Standing under a lamp shortens
  // the shadow, but should still bring the coat into the light.
  const color = [r, g, b].map(v => Math.round(v / weight));
  const exposure = Math.round(32 * (1 - 1 / weight)) / 32;
  return {
    exposure,
    color,
    dx: Math.round(x * scale),
    dy: Math.round(y * scale),
    tint: 'rgb(' + color.join(',') + ')',
    bounce: reflected[surface],
  };
}

/**
 * A broad key and a cooler shadow across the original ink. Interpolate
 * these four multipliers on the existing quad, including during a scan.
 * Each channel retains at least 75% of its value so eyes, ivory strokes
 * and dark costumes stay legible even at the unlit end of a corridor.
 */
export function celTints({ color, dx, dy, exposure }: ReturnType<typeof characterLight>, flip = false) {
  const x = flip ? -dx : dx;
  function corner(u: number, v: number) {
    const facing = Math.max(-1, Math.min(1, (u * x + v * dy) / 14));
    const shade = 0.5 - facing * 0.5;
    const value = 0.99 + 0.08 * exposure - 0.085 * shade;
    const chroma = 0.33 - 0.15 * shade;
    const channel = (c: number, ambient: number) =>
      Math.min(255, Math.max(192, Math.round(c * chroma + (value - chroma) * 255 + ambient * shade)));
    return (channel(color[0], 0) << 16) | (channel(color[1], 7) << 8) | channel(color[2], 19);
  }
  return [corner(-1, -1), corner(1, -1), corner(-1, 1), corner(1, 1)] as const;
}

/** The sheet is twice the logical size. Subtract a shifted silhouette from
 * the current pose so that the ink border remains dark. A second,
 * much softer wash picks up the ground color along the boots and lower hem. */
export function paintLight(
  ctx: CanvasRenderingContext2D,
  sheet: CanvasImageSource,
  frame: Phaser.Textures.Frame,
  light: ReturnType<typeof characterLight>,
) {
  const { cutX, cutY, cutWidth: w, cutHeight: h } = frame;
  const draw = (x: number, y: number) => ctx.drawImage(sheet, cutX, cutY, w, h, x, y, w, h);
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  draw(0, 0);
  ctx.globalCompositeOperation = 'destination-out';
  draw(-light.dx, -light.dy);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = light.tint;
  ctx.globalAlpha = 0.44;
  ctx.fillRect(0, 0, w, h);
  // Feather the key across the lit side, reserving the strongest colour
  // for the outer edge. The same cel mask works on the Canvas fallback.
  const cx = w / 2, cy = h / 2;
  const key = ctx.createRadialGradient(
    cx + light.dx * w / 31, cy + light.dy * h / 31, 0,
    cx + light.dx * w / 31, cy + light.dy * h / 31, w * 0.72,
  );
  key.addColorStop(0, light.tint);
  key.addColorStop(0.48, 'rgba(' + light.color.join(',') + ',0.37)');
  key.addColorStop(1, 'transparent');
  ctx.globalCompositeOperation = 'destination-over';
  ctx.globalAlpha = 0.19 + 0.11 * light.exposure;
  ctx.fillStyle = key;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  const wash = ctx.createLinearGradient(0, h * 0.58, 0, h * 0.88);
  wash.addColorStop(0, 'transparent');
  wash.addColorStop(1, light.bounce);
  ctx.globalAlpha = light.bounce === reflected.transporter ? 0.34 : 0.21;
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'destination-in';
  ctx.globalAlpha = 1;
  // Inset from all four sides, retaining both the outer ink and ivory edge.
  draw(0, 0);
  draw(-6, 0);
  draw(6, 0);
  draw(0, 6);
  draw(0, -6);
  ctx.restore();
}
