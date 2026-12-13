import { BlendModes, type Scene } from 'phaser';
import { ARCHIVIST_KEY, archivistFrame, lanternOffsets } from './cast';
import type { Direction, Position } from '@/types/game';

/** One reusable radial falloff, stretched for contact shadows or used additively as light. */
export function softSpot(
  scene: Scene,
  x: number,
  y: number,
  width: number,
  height: number,
  color: number,
  alpha: number,
  emit = false,
) {
  const key = 'lamplight-falloff';
  if (!scene.textures.exists(key)) {
    const texture = scene.textures.createCanvas(key, 128, 128)!;
    const ctx = texture.getContext();
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [stop, value] of [
      [0, 1],
      [0.24, 0.78],
      [0.53, 0.29],
      [0.77, 0.065],
      [1, 0],
    ])
      g.addColorStop(stop, 'rgba(255,255,255,' + value + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    texture.refresh();
  }
  const image = scene.add.image(x, y, key).setDisplaySize(width, height).setTint(color).setAlpha(alpha);
  if (emit) image.setBlendMode(BlendModes.ADD);
  return image;
}

/** Foot pivot in the scene's local space. Both the walking deck and the grid use this rig. */
export class Bearer {
  readonly sprite: Phaser.GameObjects.Sprite;
  readonly shadow: Phaser.GameObjects.Image;
  private bloom: Phaser.GameObjects.Image;
  private facing: Direction = 'down';
  private idle = 0;
  private frame = 0;
  private phase = 0;
  private offset: Position = { x: 0, y: 0 };
  constructor(
    private parent: Phaser.GameObjects.Container,
    readonly feet: number,
    readonly size: number,
  ) {
    const scene = parent.scene;
    this.shadow = softSpot(scene, 0, feet, size * 0.88, size * 0.24, 0x020510, 0.95);
    this.sprite = scene.add
      .sprite(0, feet, ARCHIVIST_KEY, 0)
      .setOrigin(0.5, 86 / 96)
      .setDisplaySize(size, size);
    this.bloom = softSpot(scene, 0, 0, size * 1.15, size * 1.15, 0xff9d33, 0.36, true);
    parent.add([this.shadow, this.sprite, this.bloom]);
    this.pose('down', 0, null, true);
  }
  pose(facing: Direction, dt: number, stride: number | null, reduced: boolean) {
    this.phase += dt;
    this.idle = stride === null && facing === this.facing ? this.idle + dt : 0;
    this.facing = facing;
    const frame = archivistFrame(facing, stride, this.idle, reduced);
    if (frame !== this.frame) this.sprite.setFrame(frame);
    this.frame = frame;
    const [x, y] = lanternOffsets[frame];
    this.offset = { x: (x * this.size) / 96, y: this.feet + (y * this.size) / 96 };
    this.bloom
      .setPosition(this.offset.x, this.offset.y)
      .setAlpha(
        reduced ? 0.35 : 0.36 + Math.sin(this.phase * 0.006) * 0.036 + Math.cos(this.phase * 0.017) * 0.018,
      );
    this.shadow.setX(-this.offset.x * 0.1);
  }
  get lamp() {
    return { x: this.parent.x + this.offset.x, y: this.parent.y + this.offset.y };
  }
}
