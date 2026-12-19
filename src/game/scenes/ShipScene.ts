import { Scene, Scale, Math as PMath } from 'phaser';
import { EventBridge, type EventBridgeEvents } from '../EventBridge';
import { useGameStore } from '@/store/gameStore';
import { getBookCatalogSync } from '@/data/books';
import { getNPCsForThemeSync } from '@/data/npcs';
import { DestinationArt } from '../lamplight/destinationArt';
import { transitionGuard } from '@/game/input/gameInput';
import { MovementKeys } from '../input/MovementKeys';
import { STEP_DELTAS } from '../player/playerContract';
import { ASSET_KEYS } from '@/game/assets/assetManifest';
import { resolveSavedFragments, type SavedThemeId } from '@/store/saveMigration';
import type { Direction, Position } from '@/types/game';
import { playCue, playFootstep, startAmbience, startMusic } from '@/game/audio/AudioDirector';
import { createShipSounds } from '../audio/shipSounds';
import { playPorcelain } from '@/game/audio/fifth';
import { shouldUseMotion } from '@/game/motionPolicy';
import { Archivist, LitCharacter } from '../lamplight/bearer';
import { bookbinderDialogue } from '../lamplight/bookbinder';
import { keeperDialogue } from '../lamplight/keeper';
import {
  DECK_ARCHIVIST_KEY, SAUCER_MS, kitFrame, npcFrame, npcKey, welcomeFrame,
} from '../lamplight/cast';
import {
  createShip,
  preloadRoom,
  deckCenterY,
  interiorZoom,
  deckFootY,
  departureCenter,
  SHIP_ART,
  SHIP_CENTER,
  SHIP_PAD,
  type ShipDeck,
} from '../lamplight/ship';
import {
  ARCHIVE_CREW, SHIP_INTERIORS, clickedShipStop, guideToShipStop, inReach, resolveShipAction, roomOf,
  shipHere, shipStop, shipStopAt, shipWalkResult, type ShipAction, type ShipWalk, type ShipRoomId, type ShipStopId,
} from '../lamplight/shipStops';
import { aroundTable, skirtTable } from '../lamplight/tableRoute';
import { availableStop, otherSide } from '../lamplight/shipStops';
import { cabinCrew, createCabin, roomLights, type Cabin } from '../lamplight/rooms';
import { crewLine, guide, itemLine, talk } from '../lamplight/shipCrew';
import { createPassage, type PassageView, PASSAGE_LIGHTS } from '../lamplight/passage';
import directory from '../../../public/content/ship-directory.json';
import { transport } from '../lamplight/transport';
import { renderDensity } from '../viewport';

type Station = EventBridgeEvents['deck-station']['station'];
const clamp = PMath.Clamp;
const pad = shipStop('pad');
const DECK_LIGHTS = [
  { ...SHIP_PAD, color: 0x41dcd9, radius: 212, intensity: 0.86 },
  { x: 318, y: 386, color: 0xffaa51, radius: 246, intensity: 0.92 },
  { x: 1032, y: 403, color: 0xffaa51, radius: 220, intensity: 0.83 },
  { x: 214, y: 425, color: 0xffb244, radius: 307, intensity: 0.72 },
];

export default class ShipScene extends Scene {
  private deck!: ShipDeck;
  private roomId: ShipRoomId = 'archive';
  private passage?: PassageView;
  private cabins = new Map<ShipRoomId, Cabin>();
  private roomSounds?: ReturnType<typeof createShipSounds>;
  private actor!: Phaser.GameObjects.Container;
  private archivist!: Archivist;
  private walkY: number = SHIP_CENTER.y;
  private crew: LitCharacter[] = [];
  private conversations = { kit: 0, felix: 0, nessa: 0, otis: 0, red: 0, venn: 0 };
  private newlyReceived = 0;
  private returning = false;
  private restoredCount = 0;
  // Phaser restarts this scene instance on each return. Nothing crosses a reload.
  private welcomed = false;
  private welcome: 'offering' | 'settled' | 'still' | null = null;
  private facing: Direction = 'down';
  private readonly keys = new MovementKeys();
  private stride = 0;
  private destination: ShipWalk | null = null;
  private announced: Station = null;
  private departure: Position | null = null;
  private endingPending = false;
  private station: Station = null;
  private hintDeferred = false;

  constructor() {
    super({ key: 'ShipScene' });
  }

  init(data: { returned?: boolean } = {}) {
    this.returning = Boolean(data.returned);
  }

  preload() {
    if (this.returning) return;
    // Boot prefetches from the save before the catalogue is available. A
    // retired fragment can change both the gallery and the time of day.
    const { savedFragmentIds } = useGameStore.getState();
    const fragments = getBookCatalogSync().flatMap((book) => book.fragments);
    this.load.maxRetries = 1;
    this.restoredCount = resolveSavedFragments(savedFragmentIds, fragments).length;
    preloadRoom(this, this.restoredCount, 5500);
  }

  create(data: { returned?: boolean; newlyReceived?: number } = {}) {
    const state = useGameStore.getState();
    const total = getBookCatalogSync().reduce((n, b) => n + b.fragments.length, 0);
    const collected = this.returning ? state.library.length : this.restoredCount;
    this.deck = createShip(this, { collected, total }, () => this.motion(), data.newlyReceived);
    this.roomId = 'archive';
    this.passage = undefined;
    this.roomSounds = undefined;
    this.conversations = { kit: 0, felix: 0, nessa: 0, otis: 0, red: 0, venn: 0 };
    this.newlyReceived = data.newlyReceived ?? 0;
    this.welcome = this.returning && (!this.welcomed || this.newlyReceived > 0)
      ? (this.motion() ? 'offering' : 'still')
      : null;
    this.welcomed ||= this.returning;
    this.crew = ARCHIVE_CREW.map(({ id, x, y }) =>
      new LitCharacter(this.add.container(x, y).setDepth(7), 0, 129, npcKey(id)),
    );
    if (state.inventory.thimble === 'returned') {
      const index = ARCHIVE_CREW.findIndex(({ id }) => id === 'kit');
      this.crew[index].sprite.setFrame(kitFrame(0, true));
    }
    this.facing = 'down';
    this.station = null;
    this.announced = null;
    this.hintDeferred = false;
    EventBridge.emit('deck-station', { station: null });
    this.departure = null;
    this.stop();
    // Only a real beam-up plays the crew welcome and shelving animation.
    // Restoring a stop uses its current approach and never repeats an action.
    const resume = this.returning ? null : state.lastShipStop;
    const start = this.returning ? SHIP_PAD : SHIP_CENTER;
    this.walkY = start.y;
    this.actor = this.add.container(start.x, deckFootY(start.x, start.y, ARCHIVE_CREW)).setDepth(10);
    this.archivist = new Archivist(this.actor, 0, 134, DECK_ARCHIVIST_KEY);
    if (resume) this.arriveAt(resume, false);
    this.roomSounds = createShipSounds(this, this.roomId);
    if (process.env.NEXT_PUBLIC_E2E === '1') {
      // Observe the rendered journey without providing a way to move the actor.
      window.__readShip = () => ({
        room: this.roomId, x: this.actor.x, y: this.actor.y, departing: Boolean(this.departure),
      });
      this.events.once('shutdown', () => { delete window.__readShip; });
    }
    if (this.roomId === 'archive') this.describeRoom();
    const { left, top, width, height } = SHIP_ART;
    this.cameras.main.setBounds(left, top, width, height);
    let density = 0;
    const syncGraphics = () => {
      const next = renderDensity(this.game);
      if (next === density) { this.frameDeck(); return; }
      density = next;
      this.deck.setDetail(density > 1);
      this.passage?.setDetail(density > 1);
      this.cabins.get(this.roomId)?.setDetail(density > 1);
      this.frameDeck();
    };
    syncGraphics();
    this.scale.on(Scale.Events.RESIZE, syncGraphics);
    // An immediate manual replay fulfils this arrival's invitation too.
    let opened = false;
    this.endingPending = false;
    const artwork = new DestinationArt(this.textures);
    const listen = [
      EventBridge.subscribe('show-victory', () => {
        opened = true;
        this.endingPending = false;
      }),
      EventBridge.subscribe('ship-bay', ({ index }) => this.deck.setBay(index)),
      EventBridge.subscribe('ship-here', ({ complete }) => {
        complete(shipHere({ x: this.actor.x, y: this.walkY }, this.roomId, useGameStore.getState().inventory.thimble));
      }),
      EventBridge.subscribe('go-to-ship-stop', ({ station }) => {
        if (this.canWalk() && Object.hasOwn(directory.stops, station)) this.arriveAt(station);
      }),
      EventBridge.subscribe('walk-ship-stop', ({ station }) => {
        if (!this.canWalk()) return;
        this.stop();
        this.destination = guideToShipStop({ x: this.actor.x, y: this.walkY }, station, this.roomId);
        this.refreshStation();
      }),
      EventBridge.subscribe('cancel-walk', () => {
        if (this.destination?.guided) this.stop();
      }),
      EventBridge.subscribe('ship-action', ({ station, action }) => {
        if (this.canWalk() && this.station === station) this.interact(action);
      }),
      EventBridge.subscribe('prepare-destination', ({ themeId, complete }) => {
        const survivors = getNPCsForThemeSync(themeId).map(({ id }) => id);
        artwork.prepare(themeId, survivors).then(() => complete(true), () => complete(false));
      }),
      EventBridge.subscribe('beam-down-requested', ({ themeId, expeditionId }) => this.beamDown(themeId, expeditionId)),
      EventBridge.subscribe('launch-accepted', () => {
        syncGraphics();
        this.game.resume();
        this.begin();
        if (resume) EventBridge.emit('ship-stop-reached', { station: resume, roomId: this.roomId, resume: true });
      }),
      EventBridge.subscribe('input-action', ({ action, code }) => {
        if (!this.canWalk()) return;
        if (action.startsWith('move.')) {
          this.destination = null;
          // Even a press released before the next animation frame moves a little.
          if (this.keys.press(action, code)) this.walkHeld(12);
        }
        if (action === 'interact') this.interact();
        if (action === 'visitKit') this.visitCrew('kit');
        if (action === 'visitFelix') this.visitCrew('felix');
      }),
      useGameStore.subscribe(({ session, inventory }, previous) => {
        if (inventory.thimble !== previous.inventory.thimble) this.describeRoom();
        if (session.activeUtility || session.gamePhase !== 'ship') this.stop();
      }),
    ];
    this.input.on('pointerdown', this.click, this);
    window.addEventListener('keyup', this.release);
    window.addEventListener('blur', this.stop);
    this.events.once('shutdown', () => {
      artwork.destroy();
      this.passage?.destroy();
      for (const room of this.cabins.values()) room.destroy();
      this.cabins.clear();
      this.scale.off(Scale.Events.RESIZE, syncGraphics);
      listen.forEach((off) => off());
      this.input.off('pointerdown', this.click, this);
      window.removeEventListener('keyup', this.release);
      window.removeEventListener('blur', this.stop);
    });
    // The title screen and its film fully cover the deck. Save the first
    // turn of the wren for boarding and give the film the render budget.
    // The launch button is outside Phaser, so it can resume the game.
    if (state.session.launchGateOpen) this.game.pause();
    else this.begin();
    const ready = () => {
      transitionGuard.release();
      // Publish the resolved shelf and enable Begin/Resume only after the
      // deck, keyboard and transporter are all ready to accept input.
      if (!this.returning) state.actions.setContentReady();
      if (data.returned && (data.newlyReceived ?? 0) > 0) EventBridge.emit('productive-return');
      EventBridge.emit('transport', { active: false });
      if (total > 0 && collected >= total && (data.newlyReceived ?? 0) > 0) {
        this.time.delayedCall(this.motion() ? 1580 : 50, () => {
          if (!opened) this.endingPending = true;
        });
      }
    };
    if (data.returned && this.motion()) {
      this.cameras.main.fadeIn(300, 9, 39, 63);
      transport(this, this.actor, this.archivist, 'return', this.deck.setCharge, ready);
    } else ready();
  }

  private describeRoom() {
    const roomId = this.roomId;
    const crewView = this.welcome
      ? 'Kit marks her place with a finger, looks up and lifts a chipped cup to you. Felix lets go of his radio earpiece and breathes out. Porcelain taps the saucer.'
      : 'A chipped cup waits beside Kit’s book. Felix wears a radio earpiece.';
    let description = roomId === 'archive'
      ? this.deck.description + ' ' + crewView
      : directory.descriptions[roomId];
    const find = useGameStore.getState().inventory.thimble;
    if (roomId === 'passage' && find === 'unseen') description += ' ' + guide('tick').text;
    if (roomId === 'archive' && find === 'returned') description += ' ' + guide('stitch').text;
    EventBridge.emit('deck-view', { roomId, description });
    EventBridge.emit('area-entered', { areaName: directory.rooms[roomId] });
  }

  // One scene per stay aboard. Crew visits, the ending and audio keep their
  // clocks. An interior door never runs the return-from-Earth sequence.
  private switchRoom(next: ShipRoomId) {
    if (this.roomId === next) return;
    this.cabins.get(this.roomId)?.setVisible(false);
    this.roomId = next;
    this.roomSounds?.enter(next);
    this.welcome = null;
    this.deck.setVisible(next === 'archive');
    for (const person of this.crew) person.parent.setVisible(next === 'archive');
    if (next === 'passage') {
      this.passage ??= createPassage(this, this.deck.phase);
      this.passage.setDetail(renderDensity(this.game) > 1);
    }
    this.passage?.setVisible(next === 'passage');
    if (next !== 'passage' && next !== 'archive') {
      const room = this.cabins.get(next) ?? createCabin(this, next, this.deck.phase);
      this.cabins.set(next, room);
      room.setVisible(true);
      room.setDetail(renderDensity(this.game) > 1);
    }
    this.describeRoom();
  }

  private arriveAt(station: ShipStopId, announce = true) {
    this.stop();
    this.switchRoom(roomOf(station));
    const { x, y } = shipStop(station).approach;
    this.walkY = y;
    this.actor.setPosition(x, this.projectFeet(x, y));
    this.facing = 'down';
    this.archivist.pose(this.facing, 0, null, true);
    this.announced = station;
    this.refreshStation();
    this.frameDeck();
    if (announce) {
      document.getElementById('game-controls')?.focus({ preventScroll: true });
      EventBridge.emit('ship-stop-reached', { station, roomId: this.roomId });
    }
  }

  private projectFeet(x: number, y: number, inverse = false) {
    if (this.roomId === 'archive') return deckFootY(x, y, ARCHIVE_CREW, inverse);
    if (this.roomId === 'passage' || this.roomId === 'lending') return y;
    return deckFootY(x, y, [cabinCrew[this.roomId]], inverse);
  }

  private begin = () => {
    startAmbience(this, ASSET_KEYS.audio.ambience.ship);
    startMusic(this, ASSET_KEYS.audio.music.ship);
  };
  private canWalk() {
    const { session } = useGameStore.getState();
    return (
      !this.departure &&
      !session.launchGateOpen &&
      !session.activeUtility &&
      session.gamePhase === 'ship' &&
      transitionGuard.canAcceptAction()
    );
  }
  private motion() {
    return shouldUseMotion(useGameStore.getState().settings.motionPreference);
  }
  private release = (event: KeyboardEvent) => {
    if (this.keys.release(event) && !this.keys.direction) this.rememberStation();
  };
  private rememberStation() {
    if (this.station && !this.departure) useGameStore.getState().actions.rememberShipStop(this.station);
  }
  private stop = () => {
    this.keys.clear();
    const guiding = this.destination?.guided;
    this.destination = null;
    if (guiding && this.actor?.active) this.refreshStation(false);
  };
  private visitCrew(id: (typeof ARCHIVE_CREW)[number]['id']) {
    if (!this.canWalk()) return;
    if (this.roomId !== 'archive') {
      this.arriveAt(id, false);
      this.interact(shipStop(id).actions[0].id);
      return;
    }
    this.stop();
    this.destination = { ...shipStop(id).approach, station: id, talk: true };
  }
  private click(pointer: Phaser.Input.Pointer) {
    if (!this.canWalk() || !pointer.leftButtonDown()) return;
    document.getElementById('game-controls')?.focus({ preventScroll: true });
    this.stop();
    const { worldX: x, worldY: y } = pointer;
    // A click on Kit visits her. The open book on her workbench offers
    // the same separate actions as pressing E at the bench.
    const bench = this.roomId === 'archive' && x >= 392 && x < 494 && y > 360 && y < 515;
    const stop = bench ? shipStop('kit') : clickedShipStop({ x, y }, this.roomId);
    const { floor } = SHIP_INTERIORS[this.roomId];
    if (stop) this.destination = { ...stop.approach, station: stop.id, talk: !bench && 'person' in stop };
    else if (y > floor.top - 64)
      this.destination = {
        x: clamp(x, floor.left, floor.right),
        y: clamp(this.projectFeet(x, y, true), floor.top, floor.bottom),
        station: null,
      };
    if (this.destination && this.roomId === 'lending') {
      this.destination.turns = aroundTable({ x: this.actor.x, y: this.walkY }, this.destination);
    }
  }
  private interact(selection?: ShipAction['id']) {
    if (!this.station) return;
    this.rememberStation();
    const { library, actions, inventory } = useGameStore.getState();
    const stop = availableStop(this.station, inventory.thimble);
    const action = resolveShipAction(stop.actions, selection);
    if (action === 'choose') {
      this.stop();
      EventBridge.emit('choose-ship-action', { station: stop.id, actions: stop.actions });
      return;
    }
    if (!action) return;
    const exit = otherSide[stop.id];
    if (exit) {
      this.arriveAt(exit);
      return;
    }
    if (action === 'talkKit') {
      const total = getBookCatalogSync().reduce((n, book) => n + book.fragments.length, 0);
      actions.openDialogue(
        bookbinderDialogue(library, total, this.conversations.kit++, this.newlyReceived, this.deck.room, inventory.thimble),
      );
    }
    if (action === 'talkFelix') actions.openDialogue(keeperDialogue(library, this.conversations.felix++));
    if (action === 'openPicker') actions.openMissionPicker();
    if (action === 'openArchive') actions.openArchive();
    if (action === 'lookOutside' || action === 'inspectTable') {
      const view = action === 'lookOutside' ? 'passage' : 'table';
      actions.openDialogue([{
        speaker: stop.name, text: directory.views[view],
        voiceLineId: ['nav.ship.stops.' + stop.id, 'nav.ship.views.' + view],
      }]);
    }
    if (action === 'talkNessa' || action === 'talkOtis' || action === 'talkRed' || action === 'talkVenn') {
      const id = ({ talkNessa: 'nessa', talkOtis: 'otis', talkRed: 'red', talkVenn: 'venn' } as const)[action];
      actions.openDialogue([talk(id, this.conversations[id]++, library.length, inventory.thimble)]);
    }
    if (action === 'inspectCounter') actions.openDialogue([guide('counter')]);
    if (action === 'inspectBench') actions.openDialogue([guide('bench')]);
    if (action === 'inspectCart') actions.openDialogue([guide('cart'), crewLine('red', 'repair')]);
    if (action === 'identify' || action === 'report') {
      if (action === 'identify' && !actions.confirmStationChange({ kind: 'identify' })) return;
      const lines = [crewLine('red', 'report')];
      if (inventory.thimble !== 'returned') lines.push(itemLine('identified'));
      actions.openDialogue(lines);
    }
    if (action === 'handoff' && actions.confirmStationChange({ kind: 'handoff' })) {
      actions.openDialogue([crewLine('kit', 'home'), guide('returned')]);
    }
    if (action === 'previewBoard' || action === 'packMeal' || action === 'equipCharm' ||
        action === 'inspectFind' || action === 'briefing' || action === 'fleetView') {
      this.stop();
      EventBridge.emit('open-station-panel', { station: this.station, activity: action });
    }
  }
  private walkHeld(speed: number) {
    if (!this.keys.direction) return this.walk(0, 0);
    const { x, y } = STEP_DELTAS[this.keys.direction];
    const k = speed / Math.hypot(x, y);
    return this.walk(k * x, k * y * 0.72);
  }
  private walk(dx: number, dy: number) {
    const { x, y } = this.actor;
    const { left, right, top, bottom } = SHIP_INTERIORS[this.roomId].floor;
    let next = { x: clamp(x + dx, left, right), y: clamp(this.walkY + dy, top, bottom) };
    if (this.roomId === 'lending') next = skirtTable({ x, y: this.walkY }, next);
    const nextX = next.x;
    this.walkY = next.y;
    this.actor.setPosition(nextX, this.projectFeet(nextX, this.walkY));
    dx = nextX - x;
    dy = this.actor.y - y;
    const distance = Math.hypot(dx, dy);
    if (distance) {
      this.facing = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
      const prev = this.stride;
      this.stride += distance / 63;
      if (Math.floor(prev) !== Math.floor(this.stride)) playFootstep(this, 'wood');
    }
    this.refreshStation(false);
    return distance > 0;
  }

  // Do not commit stations passed en route to another landmark. Free
  // walking confirms on key release, pointer and guided walks on arrival.
  private refreshStation(arrived = true) {
    // Passing a stop on a guided walk should neither announce a prompt
    // nor offer an action on a station the archivist is about to leave.
    const guiding = !!this.destination?.guided;
    const station = guiding ? null : shipStopAt({ x: this.actor.x, y: this.walkY }, this.roomId);
    if (this.announced !== station) this.announced = null;
    // Show the pad control immediately, but let Kit set down her cup before
    // the spoken reminder. Use the animation clock so slow frames stay in sync.
    const deferHint = guiding || (station !== null && station === this.announced) ||
      (station === 'pad' && this.welcome !== null && this.welcome !== 'still'
        && this.deck.elapsedMs < SAUCER_MS + 500);
    if (station !== this.station || deferHint !== this.hintDeferred) {
      this.station = station;
      this.hintDeferred = deferHint;
      EventBridge.emit('deck-station', { station, deferHint, walking: guiding });
    }
    if (arrived) this.rememberStation();
  }
  // The perspective painting extends beyond both axes. A very short window
  // favours the playable floor. In a tall narrow window, pan only when the
  // archivist approaches an edge.
  private frameDeck() {
    const camera = this.cameras.main;
    if (this.departure) {
      const { x, y } = departureCenter(this.departure, this.actor, camera);
      camera.centerOn(x, y);
      return;
    }
    camera.setZoom(interiorZoom(camera.width, camera.height, renderDensity(this.game), this.scale.parentSize.height));
    const width = camera.width / camera.zoom;
    const height = camera.height / camera.zoom;
    const margin = Math.min(width * 0.3, 137);
    const free = width / 2 - margin;
    const x = clamp(720, this.actor.x - free, this.actor.x + free);
    // Reduced motion keeps the floor still unless the entire walk and
    // the traveller cannot fit above the controls in a very short window.
    const { bottom } = SHIP_INTERIORS[this.roomId].floor;
    const feet = this.motion() || height < 480 || this.scale.parentSize.height < 400 ? this.actor.y : bottom;
    const rose = this.roomId === 'archive' && this.deck.room === 'rose';
    const y = deckCenterY(height, feet, this.scale.parentSize.height, rose, bottom);
    camera.centerOn(x, y);
  }

  update(time: number, dt: number) {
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
        const turn = d.turns?.[0];
        const dx = (turn ?? d).x - this.actor.x,
          dy = (turn ?? d).y - this.walkY;
        const distance = Math.hypot(dx, dy);
        const k = Math.min(1, speed / Math.max(0.01, distance));
        moving = this.walk(dx * k, dy * k);
        if (turn && distance <= speed) d.turns?.shift();
        const result = !turn && speed > 0
          ? shipWalkResult(d, distance, { x: this.actor.x, y: this.walkY }, (p) => shipStopAt(p, this.roomId))
          : 'walking';
        if (result !== 'walking') {
          this.destination = null;
          if (result === 'announce') this.announced = d.station;
          this.refreshStation(result !== 'stop' || !d.station);
          if (d.guided) {
            if (this.announced) EventBridge.emit('ship-stop-reached', { station: this.announced });
          } else if (result === 'interact' && d.station) {
            // K, F and a click on a crew member always mean talk.
            const stop = shipStop(d.station);
            this.interact(d.talk ? stop.actions[0].id : undefined);
          }
        }
      } else {
        moving = this.walkHeld(speed);
      }
      this.archivist.pose(this.facing, dt, moving ? this.stride : null, !this.motion());
    }
    this.frameDeck();
    const reduced = !this.motion();
    const elapsed = this.deck.elapsedMs;
    if (this.roomId === 'passage') {
      this.passage?.update(elapsed, reduced, useGameStore.getState().inventory.thimble === 'unseen');
      this.archivist.illuminate(this.deck.phase, 'wood', PASSAGE_LIGHTS);
      return;
    }
    if (this.roomId !== 'archive') {
      this.cabins.get(this.roomId)?.update(elapsed, reduced);
      this.archivist.illuminate(this.deck.phase, 'wood', roomLights);
      return;
    }
    // Never replay a delayed contact after motion is turned back on.
    if (this.welcome && reduced) this.welcome = 'still';
    if (this.welcome === 'offering' && elapsed >= SAUCER_MS) {
      this.welcome = 'settled';
      if (this.canWalk()) playPorcelain(this);
    }
    this.crew.forEach((person, index) => {
      const id = ARCHIVE_CREW[index].id;
      const frame = this.welcome && (this.welcome !== 'still' || reduced)
        ? welcomeFrame(id, elapsed, reduced)
        : npcFrame(id, time, reduced);
      person.sprite.setFrame(id === 'kit'
        ? kitFrame(frame, useGameStore.getState().inventory.thimble === 'returned') : frame);
      person.illuminate(this.deck.phase, 'wood', DECK_LIGHTS);
    });
    this.archivist.illuminate(this.deck.phase, inReach(this.actor, pad) ? 'transporter' : 'wood', DECK_LIGHTS);
  }
  private beamDown(themeId: SavedThemeId, expeditionId: string) {
    if (this.departure || useGameStore.getState().session.gamePhase !== 'departing') return;
    // Only a successful preparation begins this shot. The pad is real:
    // from elsewhere aboard, cut to its approach and walk the final steps.
    if (this.roomId !== 'archive') {
      this.stop();
      this.switchRoom('archive');
      const lead = this.motion() ? 156 : 0;
      this.walkY = SHIP_PAD.y + lead * 0.25;
      this.actor.setPosition(SHIP_PAD.x - lead, this.walkY);
      this.facing = 'right';
      this.archivist.pose(this.facing, 0, null, true);
      this.frameDeck();
    }
    const camera = this.cameras.main;
    // Tween a point on the deck. A scroll offset is tied to the window size
    // at the start of a pan and drifts if the player resizes mid-flight.
    this.departure = { x: camera.scrollX + camera.width / 2, y: camera.scrollY + camera.height / 2 };
    transitionGuard.beginTransition(Date.now(), Infinity);
    this.stop();
    EventBridge.emit('transport', { active: true });
    const finish = () => {
      useGameStore.getState().actions.beamToSurface(expeditionId, themeId);
      this.scene.start('ExploreScene');
    };
    if (!this.motion()) {
      playCue(this, ASSET_KEYS.audio.cues.transporter, 0.46);
      finish();
      return;
    }
    const x = this.actor.x, y = this.walkY;
    const dx = SHIP_PAD.x - x,
      dy = SHIP_PAD.y - y;
    const duration = Math.max(50, Math.hypot(dx, dy) / 0.46);
    this.tweens.add({
      targets: this.departure,
      x: SHIP_PAD.x,
      y: SHIP_PAD.y - 100,
      duration: duration + 1300,
      ease: 'Sine.easeInOut',
    });
    camera.zoomTo(1.95 * renderDensity(this.game), duration + 1430, 'Sine.easeInOut');
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration,
      onUpdate: (t) => {
        const k = t.getValue() ?? 0;
        this.walk(x + dx * k - this.actor.x, y + dy * k - this.walkY);
        this.archivist.pose(this.facing, 0, this.stride, false);
      },
      onComplete: () => {
        this.walkY = SHIP_PAD.y;
        this.actor.setPosition(SHIP_PAD.x, SHIP_PAD.y);
        this.archivist.pose('down', 0, null, true);
        playCue(this, ASSET_KEYS.audio.cues.transporter, 0.58);
        transport(this, this.actor, this.archivist, 'depart', this.deck.setCharge, finish);
        this.time.delayedCall(1440, () => camera.fadeOut(345, 9, 39, 63));
      },
    });
  }
}

declare global {
  interface Window {
    __readShip?: () => { room: ShipRoomId; x: number; y: number; departing: boolean };
  }
}
