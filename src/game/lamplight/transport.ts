import { BlendModes, type Scene, type GameObjects } from 'phaser';
import type { Archivist } from './bearer';
import { softSpot } from './bearer';
import { advanceArrival, ARRIVAL_MS } from './arrival';
import { renderDensity } from '../viewport';

const tau = Math.PI * 2;
function ease(p: number) {
  p = Math.min(1, Math.max(0, p));
  return p * p * (3 - 2 * p);
}
function windowed(t: number, from: number, to: number, ramp = 0.14) {
  return ease((t - from) / ramp) * ease((to - t) / ramp);
}
const key = 'lamplight-transporter';
/**
 * All motion is sampled at scene time. The orbits converge on the scan line,
 * then a radial impulse throws sparks over the floor. Integrate the ballistic
 * arcs analytically, including a damped rebound, so dropped frames don't
 * alter the moment of impact. The same system runs on the deck and on Earth.
 */
export function transport(
  scene: Scene,
  actor: GameObjects.Container,
  bearer: Archivist,
  kind: 'depart' | 'arrive' | 'return',
  charge: (energy: number) => void,
  done: () => void,
  arrivalCue?: () => void,
) {
  const arriving = kind !== 'depart';
  const duration = kind === 'return' ? 1060 : arriving ? ARRIVAL_MS : 1810;
  const { x } = actor,
    y = actor.y + bearer.feet;
  const { sprite, size } = bearer;
  const texture = scene.textures.createCanvas(key, 576, 960)!;
  const ctx = texture.getContext();
  const beam = scene.add
    .image(x, y, key)
    .setOrigin(0.5, 840 / 960)
    .setDepth(31)
    .setBlendMode(BlendModes.ADD);
  const pool = softSpot(scene, x, y, 470, 225, 0x3deaff, 0, true).setDepth(7);
  const haze = softSpot(scene, x, y - 148, 376, 795, 0x30bedd, 0, true).setDepth(8);
  const ice = '#94fffc',
    paper = '#ffeab0';
  let seed = 312;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dust = Array.from({ length: 205 }, (_, i) => ({
    phase: random(),
    angle: random() * tau,
    velocity: 56 + random() * 193,
    rise: 52 + random() * 219,
    spin: random() * 1.9 + 0.8,
    radius: random() * 1.85 + 0.75,
    color: i % 4 === 0 ? paper : ice,
  }));
  const gradient = ctx.createLinearGradient(-96, 0, 96, 0);
  [0, 0.055, 0.22, 0.3, 0.45, 0.3, 0.22, 0.055, 0].forEach((a, i) =>
    gradient.addColorStop(i / 8, 'rgba(58,209,255,' + a + ')'),
  );
  function ring(rx: number, ry: number, h: number, alpha: number, line = 1.2, color = ice) {
    ctx.beginPath();
    ctx.ellipse(0, h, rx, ry, 0, 0, tau);
    ctx.strokeStyle = color;
    ctx.lineWidth = line;
    ctx.globalAlpha = alpha;
    ctx.stroke();
  }
  function frame(t: number) {
    const pulse = windowed(t, -0.015, 0.94, 0.23);
    const hit = arriving ? 0.35 : 0.64;
    const energy = pulse * (0.51 + 0.48 * Math.exp(-90 * (t - hit) ** 2));
    const reveal = ease((t - 0.27) / 0.43);
    const fraction = arriving ? reveal : 1 - reveal;
    actor.setAlpha(ease(fraction / 0.29));
    const cut = Math.round((1 - fraction) * sprite.frame.height);
    bearer.scan(cut);
    pool.setAlpha(0.38 * energy);
    haze.setAlpha(0.21 * energy);
    charge(energy);
    ctx.save();
    ctx.clearRect(0, 0, 576, 960);
    ctx.translate(288, 840);
    ctx.globalAlpha = pulse * 0.65;
    ctx.fillStyle = gradient;
    ctx.fillRect(-96, -840, 192, 841);
    // Concentric engraved rings with tiny moving registration marks.
    for (let j = 0; j < 3; j++) {
      const r = (52 + j * 19) * (0.4 + 0.6 * ease(t * 4));
      ring(r, r * 0.31, 0, pulse * 0.87, j === 1 ? 2.4 : 1, j === 2 ? paper : ice);
      ctx.save();
      ctx.setLineDash([j === 1 ? 15 : 2, 11]);
      ctx.lineDashOffset = t * 90 * (j % 2 ? -1 : 1);
      ring(r + 5, r * 0.31 + 2, 0, pulse, 3);
      ctx.restore();
    }
    const scan = size * (0.103 - fraction);
    ring(58, 14, scan, windowed(t, 0.22, 0.75), 2.75, paper);
    ring(65, 16, scan - 4, windowed(t, 0.2, 0.76) * 0.63);
    for (let i = 0; i < 32; i++) {
      const p = dust[i],
        angle = p.angle + t * p.spin;
      const dx = (24 + p.velocity * 0.124) * Math.cos(angle);
      const low = Math.sin(angle) * 13;
      const top = arriving ? -845 + Math.min(1, t * 4 + p.phase * 0.35) * 845 : low;
      const length = 55 + Math.pow(p.phase, 2) * 768;
      ctx.globalAlpha = pulse * (0.2 + 0.55 * ((t * 2 + p.phase) % 1));
      ctx.fillStyle = p.color;
      ctx.fillRect(dx, low + top - length, p.radius * 0.49, length);
    }
    const age = ((t - hit) * duration) / 1000;
    if (age > 0) {
      const radius = 60 + 207 * (1 - Math.exp(-age * 3));
      ring(radius, radius * 0.33, 0, (1 - ease(age / 0.61)) * 0.77, 2.1);
      ring(radius - 6, radius * 0.33 - 2, 0, (1 - ease(age / 0.59)) * 0.45, 1, paper);
    }
    for (const [i, p] of dust.entries()) {
      const theta = p.angle + p.spin * t * 4;
      const v = (t * p.spin * 0.72 + p.phase) % 1;
      const radial = 34 + 109 * (1 - v) ** 2;
      const dx = Math.cos(theta) * radial;
      const dy = arriving
        ? scan - 455 * (1 - v) ** 2 + Math.sin(theta) * 17
        : -v * v * 650 + Math.sin(theta) * 14;
      ctx.globalAlpha = Math.sin(v * Math.PI) * windowed(t, 0, 0.85) * 0.94;
      ctx.fillStyle = p.color;
      ctx.fillRect(dx, dy, p.radius * 0.98, p.radius * (1 + 2 * (arriving ? 1 - v : v)));
      if (i % 10 === 0) {
        ctx.fillRect(dx - 3, dy + 1, 7, 1);
        ctx.fillRect(dx, dy - 3, 1, 9);
      }
      const life = age - p.phase * 0.105;
      if (life < 0) continue;
      const contact = (2 * p.rise) / 884;
      const flight = life > contact ? life - contact : life;
      const vy = life > contact ? p.rise * 0.33 : p.rise;
      const distance = 22 + p.velocity * (1 - Math.exp(-life * 1.9)) * 0.93;
      const h = Math.max(0, flight * (vy - 442 * flight));
      const bx = distance * Math.cos(p.angle),
        by = distance * 0.34 * Math.sin(p.angle) - h;
      ctx.globalAlpha = (1 - ease(life / (contact * 1.4 + 0.16))) * (1 - ease((t - 0.73) / 0.27));
      ctx.fillStyle = i % 3 ? paper : ice;
      ctx.fillRect(bx, by, p.radius, p.radius * 1.38);
      if (i % 8 === 0) ctx.fillRect(bx - 3, by, 8, 1.1);
    }
    ctx.restore();
    texture.refresh();
  }
  let elapsed = 0,
    disposed = false;
  function update(_time: number, dt: number) {
    if (kind === 'arrive') {
      const step = advanceArrival(elapsed, document.hidden ? 0 : scene.game.loop.rawDelta);
      elapsed = step.elapsed;
      scene.cameras.main.setZoom(step.zoom * renderDensity(scene.game));
      if (step.playCue) arrivalCue?.();
    } else elapsed += dt;
    frame(Math.min(1, elapsed / duration));
    if (elapsed >= duration) {
      cleanup();
      done();
    }
  }
  function cleanup() {
    if (disposed) return;
    disposed = true;
    scene.events.off('update', update);
    scene.events.off('shutdown', cleanup);
    beam.destroy();
    pool.destroy();
    haze.destroy();
    scene.textures.remove(key);
    if (sprite.scene) bearer.scan(0);
    if (actor.scene) actor.setAlpha(arriving ? 1 : 0);
    charge(0);
  }
  frame(0);
  scene.events.on('update', update);
  scene.events.once('shutdown', cleanup);
}
