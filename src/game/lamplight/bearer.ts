import { BlendModes, type Scene } from 'phaser';
import { ARCHIVIST_KEY, archivistFrame, lanternOffsets } from './cast';
import type { Direction, Position } from '@/types/game';
import type { RuinLight } from './scenery';
import { celTints, characterLight, paintLight, type Ground, type Sky } from './characterLight';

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
  const key = falloffTexture(scene, color);
  const image = scene.add.image(x, y, key).setDisplaySize(width, height).setTint(color).setAlpha(alpha);
  if (emit) image.setBlendMode(BlendModes.ADD);
  return image;
}

/** Share the same radial texture between light, shadow and atmospheric particles. */
export function falloffTexture(scene: Scene, color: number) {
  // The Canvas renderer ignores vertex tints. A white texture there turned
  // boot shadows into white glows. WebGL still shares one texture for all hues.
  const webgl = 'gl' in scene.game.renderer;
  const key = webgl ? 'lamplight-falloff' : 'lamplight-falloff-' + color;
  if (!scene.textures.exists(key)) {
    const texture = scene.textures.createCanvas(key, 128, 128)!;
    const ctx = texture.getContext();
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    const rgb = webgl ? '255,255,255' : [color >> 16, (color >> 8) & 255, color & 255].join(',');
    for (const [stop, value] of [
      [0, 1],
      [0.24, 0.78],
      [0.53, 0.29],
      [0.77, 0.065],
      [1, 0],
    ])
      g.addColorStop(stop, 'rgba(' + rgb + ',' + value + ')');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    texture.refresh();
  }
  return key;
}

/** One pose-sized mask per actor, shared by all their frames. Keep the
 * contact dark and fixed at the soles while the wider shadow turns away. */
export class LitCharacter {
  readonly sprite: Phaser.GameObjects.Sprite;
  private readonly contact: Phaser.GameObjects.Image;
  private readonly shadow: Phaser.GameObjects.Image;
  protected readonly rim: Phaser.GameObjects.Image;
  private readonly mask: Phaser.Textures.CanvasTexture;
  private previous?: ReturnType<typeof characterLight>;
  private lastPose?: Phaser.Textures.Frame;

  constructor(
    readonly parent: Phaser.GameObjects.Container,
    readonly feet: number,
    readonly size: number,
    key: string,
  ) {
    const scene = parent.scene;
    this.contact = softSpot(scene, 0, feet + size * 0.018, size * 0.59, size * 0.14, 0x020510, 1);
    this.shadow = softSpot(scene, 0, feet, size * 1.02, size * 0.32, 0x05071b, 0.7);
    this.sprite = scene.add.sprite(0, feet, key, 0).setOrigin(0.5, 86 / 96).setDisplaySize(size, size);
    const { width, height } = this.sprite.frame;
    const mask = scene.textures.createCanvas(key + '-light', width, height)!;
    this.mask = mask;
    this.rim = scene.add.image(0, feet, mask).setOrigin(0.5, 86 / 96).setDisplaySize(size, size);
    this.rim.once('destroy', () => scene.textures.remove(mask.key));
    parent.add([this.shadow, this.contact, this.sprite, this.rim]);
  }

  // The ankle pivot moves under a forward lean. Keep the boot contact
  // and wider shadow together, preserving the latter's lighting offset.
  plantFeet(x: number) {
    this.shadow.x += x - this.contact.x;
    this.contact.x = x;
  }

  // The Earth archivist can step out of the grid anchor to pet Haven.
  // Include the figure's translation in both lighting and the hand lamp.
  protected get worldPosition() {
    const anchor = this.parent.parentContainer;
    return anchor ? { x: anchor.x + this.parent.x, y: anchor.y + this.parent.y } : this.parent;
  }

  illuminate(sky: Sky, surface: Ground, fixtures: readonly RuinLight[], lantern?: Position) {
    // The deck sprites are anchored at the soles. Sample the light at
    // coat height, as we do for the grid-centred expedition characters.
    const p = this.worldPosition;
    const point = this.feet === 0 ? { x: p.x, y: p.y - this.size * 0.38 } : p;
    const light = characterLight(sky, surface, point, fixtures, lantern);
    const { frame } = this.sprite;
    const prev = this.previous;
    if (
      this.lastPose === frame &&
      prev?.dx === light.dx &&
      prev.dy === light.dy &&
      prev.tint === light.tint &&
      prev.exposure === light.exposure &&
      prev.bounce === light.bounce
    )
      return;
    const sheet = this.sprite.texture.getSourceImage();
    if (!(sheet instanceof HTMLImageElement || sheet instanceof HTMLCanvasElement)) return;
    this.sprite.setTint(...celTints(light));
    this.previous = light;
    this.lastPose = frame;
    this.shadow.setPosition(this.contact.x - light.dx * this.size * 0.012, this.feet - light.dy * this.size * 0.005);
    paintLight(this.mask.getContext(), sheet, frame, light);
    this.mask.refresh();
  }
}

/** Shared footwork and transporter silhouette for the deck and Earth.
 * Only the expedition outfit gets a hand lamp and its moving light. */
export class Archivist extends LitCharacter {
  private facing: Direction = 'down';
  private idle = 0;
  protected frame = 0;

  pose(facing: Direction, dt: number, stride: number | null, reduced: boolean) {
    this.idle = stride === null && facing === this.facing ? this.idle + dt : 0;
    this.facing = facing;
    this.showFrame(archivistFrame(facing, stride, this.idle, reduced));
  }

  protected showFrame(frame: number) {
    if (frame !== this.frame) this.sprite.setFrame(frame);
    this.frame = frame;
  }

  scan(cut: number) {
    for (const layer of [this.sprite, this.rim]) {
      if (!cut) layer.setCrop();
      else layer.setCrop(0, cut, layer.frame.width, Math.max(1, layer.frame.height - cut));
    }
  }
}

export class Bearer extends Archivist {
  private readonly bloom: Phaser.GameObjects.Image;
  private phase = 0;
  private offset: Position = { x: 0, y: 0 };

  constructor(parent: Phaser.GameObjects.Container, feet: number, size: number) {
    super(parent, feet, size, ARCHIVIST_KEY);
    this.bloom = softSpot(parent.scene, 0, 0, size * 1.15, size * 1.15, 0xff9d33, 0.36, true);
    parent.add(this.bloom);
    this.pose('down', 0, null, true);
  }
  override pose(facing: Direction, dt: number, stride: number | null, reduced: boolean, victory: number | null = null) {
    if (victory === null) super.pose(facing, dt, stride, reduced);
    else this.showFrame(victory);
    this.phase += dt;
    const [x, y] = lanternOffsets[this.frame];
    this.offset = { x: (x * this.size) / 96, y: this.feet + (y * this.size) / 96 };
    this.bloom
      .setPosition(this.offset.x, this.offset.y)
      .setAlpha(
        reduced ? 0.35 : 0.36 + Math.sin(this.phase * 0.006) * 0.036 + Math.cos(this.phase * 0.017) * 0.018,
      );
  }
  override scan(cut: number) {
    super.scan(cut);
    // The hand cannot cast a glow before the scan reaches it.
    this.bloom.setVisible(cut <= (this.sprite.frame.height * (86 + lanternOffsets[this.frame][1])) / 96);
  }

  get lamp() {
    const { x, y } = this.worldPosition;
    return { x: x + this.offset.x, y: y + this.offset.y };
  }
}
