import { Scene, Math as PMath } from 'phaser';
import { EventBridge, type EventBridgeEvents } from '../EventBridge';
import { useGameStore } from '@/store/gameStore';
import { getBookCatalogSync } from '@/data/books';
import { transitionGuard } from '@/game/input/gameInput';
import { MovementKeys } from '../input/MovementKeys';
import { STEP_DELTAS } from '../player/playerContract';
import { ASSET_KEYS } from '@/game/assets/assetManifest';
import type { SavedThemeId } from '@/store/saveMigration';
import type { Direction, Position } from '@/types/game';
import { playCue, playFootstep, startAmbience, startMusic } from '@/game/audio/AudioDirector';
import { shouldUseMotion } from '@/game/motionPolicy';
import { Archivist } from '../lamplight/bearer';
import { DECK_ARCHIVIST_KEY } from '../lamplight/cast';
import { createShip, shipView, SHIP_PAD, SHIP_TERMINAL, SHIP_WALK, type ShipDeck } from '../lamplight/ship';
import { transport } from '../lamplight/transport';

type Station = EventBridgeEvents['deck-station']['station'];
const STACKS = { x: 720, y: SHIP_WALK.top };
const clamp = PMath.Clamp;
const onPad = (p: Position) => Math.hypot(p.x - SHIP_PAD.x, (p.y - SHIP_PAD.y) * 1.5) < 138;
const DECK_LIGHTS = [
  { ...SHIP_PAD, color: 0x41dcd9, radius: 212, intensity: 0.86 },
  { x: 374, y: 425, color: 0xffb244, radius: 307, intensity: 0.72 },
];

export default class ShipScene extends Scene {
  private deck!: ShipDeck;
  private actor!: Phaser.GameObjects.Container;
  private archivist!: Archivist;
  private phase!: ReturnType<typeof shipView>['phase'];
  private facing: Direction = 'down';
  private readonly keys = new MovementKeys();
  private stride = 0;
  private destination: (Position & { station: Station }) | null = null;
  private departing = false;
  private endingPending = false;
  private station: Station = null;

  constructor() {
    super({ key: 'ShipScene' });
  }

  create(data: { returned?: boolean; newlyReceived?: number } = {}) {
    const state = useGameStore.getState();
    const total = getBookCatalogSync().reduce((n, b) => n + b.fragments.length, 0);
    const collected = state.library.length;
    this.deck = createShip(this, { collected, total }, () => this.motion(), data.newlyReceived);
    this.facing = 'down';
    this.station = null;
    EventBridge.emit('deck-station', { station: null });
    this.departing = false;
    this.stop();
    const start = data.returned ? SHIP_PAD : { x: 720, y: 631 };
    this.actor = this.add.container(start.x, start.y).setDepth(10);
    this.archivist = new Archivist(this.actor, 0, 134, DECK_ARCHIVIST_KEY);
    this.phase = shipView(collected).phase;
    this.cameras.main.setBounds(0, 0, 1440, 864);
    const listen = [
      EventBridge.subscribe('ship-bay', ({ index }) => this.deck.setBay(index)),
      EventBridge.subscribe('beam-down-requested', ({ themeId }) => this.beamDown(themeId)),
      EventBridge.subscribe('launch-accepted', this.begin),
      EventBridge.subscribe('input-action', ({ action, code }) => {
        if (!this.canWalk()) return;
        if (action.startsWith('move.')) {
          this.destination = null;
          // Even a press released before the next animation frame moves a little.
          if (this.keys.press(action, code)) this.walkHeld(12);
        }
        if (action === 'interact') this.interact();
      }),
      useGameStore.subscribe(({ session }) => {
        if (session.activeUtility || session.gamePhase !== 'ship') this.stop();
      }),
    ];
    this.input.on('pointerdown', this.click, this);
    window.addEventListener('keyup', this.keys.release);
    window.addEventListener('blur', this.stop);
    this.events.once('shutdown', () => {
      listen.forEach((off) => off());
      this.input.off('pointerdown', this.click, this);
      window.removeEventListener('keyup', this.keys.release);
      window.removeEventListener('blur', this.stop);
    });
    EventBridge.emit('area-entered', { areaName: 'Starship Alexandria - Library Deck' });
    if (!state.session.launchGateOpen) this.begin();
    const ready = () => {
      transitionGuard.release();
      EventBridge.emit('transport', { active: false });
      this.endingPending = false;
      if (total > 0 && collected >= total && (data.newlyReceived ?? 0) > 0) {
        this.time.delayedCall(this.motion() ? 1580 : 50, () => {
          this.endingPending = true;
        });
      }
    };
    if (data.returned && this.motion()) {
      this.cameras.main.fadeIn(300, 9, 39, 63);
      transport(this, this.actor, this.archivist, 'return', this.deck.setCharge, ready);
    } else ready();
  }

  private begin = () => {
    startAmbience(this, ASSET_KEYS.audio.ambience.ship);
    startMusic(this, ASSET_KEYS.audio.music.ship);
  };
  private canWalk() {
    const { session } = useGameStore.getState();
    return (
      !this.departing &&
      !session.launchGateOpen &&
      !session.activeUtility &&
      session.gamePhase === 'ship' &&
      transitionGuard.canAcceptAction()
    );
  }
  private motion() {
    return shouldUseMotion(useGameStore.getState().settings.motionPreference);
  }
  private stop = () => {
    this.keys.clear();
    this.destination = null;
  };
  private click(pointer: Phaser.Input.Pointer) {
    if (!this.canWalk() || !pointer.leftButtonDown()) return;
    document.getElementById('game-controls')?.focus({ preventScroll: true });
    this.stop();
    const { worldX: x, worldY: y } = pointer;
    if (x < 503 && y > 400) this.destination = { ...SHIP_TERMINAL, station: 'desk' };
    else if (x > 931 && y > 445) this.destination = { ...SHIP_PAD, station: 'pad' };
    else if (x > 550 && x < 891 && y > 282 && y < 540) this.destination = { ...STACKS, station: 'shelves' };
    else if (y > 490)
      this.destination = {
        x: clamp(x, SHIP_WALK.left, SHIP_WALK.right),
        y: clamp(y, SHIP_WALK.top, SHIP_WALK.bottom),
        station: null,
      };
  }
  private interact() {
    if (this.station === 'pad') useGameStore.getState().actions.openMissionPicker();
    if (this.station === 'desk' || this.station === 'shelves') useGameStore.getState().actions.openArchive();
  }
  private walkHeld(speed: number) {
    if (!this.keys.direction) return this.walk(0, 0);
    const { x, y } = STEP_DELTAS[this.keys.direction];
    const k = speed / Math.hypot(x, y);
    return this.walk(k * x, k * y * 0.72);
  }
  private walk(dx: number, dy: number) {
    const { x, y } = this.actor;
    const { left, right, top, bottom } = SHIP_WALK;
    this.actor.setPosition(clamp(x + dx, left, right), clamp(y + dy, top, bottom));
    dx = this.actor.x - x;
    dy = this.actor.y - y;
    const distance = Math.hypot(dx, dy);
    if (distance) {
      this.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      const prev = this.stride;
      this.stride += distance / 63;
      if (Math.floor(prev) !== Math.floor(this.stride)) playFootstep(this, 'wood');
    }
    const near = (p: Position, range: number) =>
      Math.hypot(this.actor.x - p.x, (this.actor.y - p.y) * 1.5) < range;
    const station = near(SHIP_TERMINAL, 143)
      ? 'desk'
      : onPad(this.actor)
        ? 'pad'
        : near(STACKS, 93)
          ? 'shelves'
          : null;
    if (station !== this.station) {
      this.station = station;
      EventBridge.emit('deck-station', { station });
    }
    return distance > 0;
  }
  update(_time: number, dt: number) {
    if (!this.actor?.active) return;
    const speed = Math.min(dt, 60) * 0.347;
    let moving = false;
    if (this.canWalk()) {
      if (this.endingPending) {
        this.endingPending = false;
        EventBridge.emit('show-victory');
        return;
      }
      const d = this.destination;
      if (d) {
        const dx = d.x - this.actor.x,
          dy = d.y - this.actor.y;
        const k = Math.min(1, speed / Math.max(0.01, Math.hypot(dx, dy)));
        moving = this.walk(dx * k, dy * k);
        if (k === 1) {
          this.destination = null;
          if (d.station) this.interact();
        }
      } else {
        moving = this.walkHeld(speed);
      }
      this.archivist.pose(this.facing, dt, moving ? this.stride : null, !this.motion());
    }
    this.archivist.illuminate(this.phase, onPad(this.actor) ? 'transporter' : 'wood', DECK_LIGHTS);
  }
  private beamDown(themeId: SavedThemeId) {
    if (this.departing || useGameStore.getState().session.gamePhase !== 'departing') return;
    this.departing = true;
    transitionGuard.beginTransition(Date.now(), Infinity);
    this.stop();
    EventBridge.emit('transport', { active: true });
    const finish = () => {
      useGameStore.getState().actions.beamToSurface('earth-expedition-' + Date.now(), themeId);
      this.scene.start('ExploreScene');
    };
    if (!this.motion()) {
      playCue(this, ASSET_KEYS.audio.cues.transporter, 0.46);
      finish();
      return;
    }
    const { x, y } = this.actor;
    const dx = SHIP_PAD.x - x,
      dy = SHIP_PAD.y - y;
    const duration = Math.max(50, Math.hypot(dx, dy) / 0.46);
    const camera = this.cameras.main;
    camera.pan(SHIP_PAD.x, SHIP_PAD.y - 100, duration + 1300, 'Sine.easeInOut');
    camera.zoomTo(1.95, duration + 1430, 'Sine.easeInOut');
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration,
      onUpdate: (t) => {
        const k = t.getValue() ?? 0;
        this.walk(x + dx * k - this.actor.x, y + dy * k - this.actor.y);
        this.archivist.pose(this.facing, 0, this.stride, false);
      },
      onComplete: () => {
        this.actor.setPosition(SHIP_PAD.x, SHIP_PAD.y);
        this.archivist.pose('down', 0, null, true);
        playCue(this, ASSET_KEYS.audio.cues.transporter, 0.58);
        transport(this, this.actor, this.archivist, 'depart', this.deck.setCharge, finish);
        this.time.delayedCall(1440, () => camera.fadeOut(345, 9, 39, 63));
      },
    });
  }
}
