import { isJourney } from '../lamplight/journeys';
import { createHaven, preloadHaven } from '../lamplight/haven';
import { preloadChoir } from '../lamplight/choir';
import { harbourImage, islandKey } from '../lamplight/island';
import { closeUpZoom, npcFrame, npcKey } from '../lamplight/cast';
import { falloffTexture, LitCharacter, softSpot } from '../lamplight/bearer';
import { BlendModes, Scale, Scene } from 'phaser';
import { TILE_SIZE } from '@/config/gameConfig';
import { getBookCatalogSync } from '@/data/books';
import { getNPCCatalogSync } from '@/data/npcs';
import { getJournalCacheSync } from '@/utils/contentLoaderSync';
import { computeVisibleTiles } from '../systems/FOVSystem';
import { useGameStore } from '@/store/gameStore';
import { EventBridge } from '../EventBridge';
import { Player } from '../entities/Player';
import { GridMovement, isPlayerMidStep } from '../systems/GridMovement';
import { InteractionSystem } from '../systems/Interaction';
import { AnnouncementQueue, createSceneAnnouncementScheduler } from '../systems/AnnouncementQueue';
import { prompts as storyPrompts } from '@/content/storyScript.mjs';
import { roomAnnouncement } from '@/game/audio/navigationNarration';
import { FxController } from '../systems/FxController';
import { FogRenderer } from '../systems/FogRenderer';
import { summarizeRoomContent, type RoomContentSummary } from '../systems/PlacementSystem';
import { ASSET_KEYS, preloadSiteAmbience } from '@/game/assets/assetManifest';
import { createRuins, type RuinLayer } from '../lamplight/ruins';
import { furnitureDepth } from '../lamplight/scenery';
import { transport } from '../lamplight/transport';
import { overlayFrame } from '../lamplight/overlayFrame';
import { renderDensity } from '../viewport';
import { preloadRoom } from '../lamplight/ship';
import { objectKey } from '../lamplight/objects';
import { routesFrom } from '../player/routes';
import { prompts as navPrompts } from '@/game/audio/navigationScript.mjs';
import { isNarrationBusy, playBumpSound, playRecoveryChime, speak } from '@/utils/speech';
import { planExpedition } from '@/game/expeditions/runtime';
import { transitionGuard } from '@/game/input/gameInput';
import {
  EXPEDITION_THEMES,
  expeditionToTilemap,
  type ExpeditionTheme,
  type GeneratedExpedition,
  type PlacedEntity,
  type Point,
  type ThemeId,
  type RenderedExpeditionMap,
} from '@/game/expeditions';
import type { FootstepSurface } from '@/game/expeditions';
import {
  playCue,
  playFootstep,
  playVaultLatch,
  startAmbience,
  stopAmbience,
  stopMusic,
} from '@/game/audio/AudioDirector';
import { shouldUseMotion } from '@/game/motionPolicy';

/** Entities hide under the fog until first seen, then surface above it for good. */
const UNDISCOVERED_INTERACTIVE_DEPTH = 3.5;
const DISCOVERED_INTERACTIVE_DEPTH = 5;

const STEP_DUST_COLORS: Record<FootstepSurface, number> = {
  stone: 0xb9b4a4,
  wood: 0xa38560,
  dirt: 0x9a7f5a,
  grass: 0x86a06a,
  sand: 0xc9b280,
  water: 0x7fb6d9,
};

/** Renders and operates one pure, deterministic expedition. */
export default class ExploreScene extends Scene {
  private survivors = new Map<string, LitCharacter>();
  private ruins!: RuinLayer;
  private haven?: ReturnType<typeof createHaven>;
  private stopTag?: () => void;
  private lamp?: Phaser.GameObjects.Light;
  private windows: Phaser.GameObjects.Light[] = [];
  private charge = 0;
  private player!: Player;
  private gridMovement!: GridMovement;
  private interactionSystem!: InteractionSystem;
  private announcementQueue!: AnnouncementQueue;
  private fx!: FxController;
  private fogRenderer!: FogRenderer;
  private camera!: Phaser.Cameras.Scene2D.Camera;
  private preCloseUpZoom: number | null = null;
  private petReturn?: { x: number; y: number; factor: number; elapsed: number; weight: number };
  private expedition!: GeneratedExpedition;
  private theme!: ExpeditionTheme;
  private mapData!: RenderedExpeditionMap;
  private lastZoneId: string | null = null;
  private revealedZoneIds = new Set<string>();
  private bookContainers = new Map<string, Phaser.GameObjects.Container>();
  private journalContainers = new Map<string, Phaser.GameObjects.Container>();
  private mapContainer: Phaser.GameObjects.Container | null = null;
  private vaultContainer: Phaser.GameObjects.Container | null = null;
  private blockedTiles = new Set<string>();
  private interactiveContainers = new Map<string, Phaser.GameObjects.Container>();
  private containersByTile = new Map<string, Phaser.GameObjects.Container[]>();
  private highlightedInteractiveId: string | null = null;
  private bookToRoomMap = new Map<string, string>();
  private roomContents = new Map<string, RoomContentSummary>();
  private announcedRooms = new Set<string>();
  private isBeamingUp = false;

  constructor() {
    super({ key: 'ExploreScene' });
  }

  preload() {
    const theme = useGameStore.getState().session.activeThemeId;
    // Bound the wait for optional paintings and ambience. Phaser
    // copies maxRetries when queuing each file. Leave later room loads alone.
    const retries = this.load.maxRetries;
    const picture = (key: string, url: string) => {
      if (!this.textures.exists(key)) this.load.image(key, url, { responseType: 'blob', timeout: 2500 });
    };
    try {
      this.load.maxRetries = 0;
      preloadSiteAmbience(this, theme ?? 'scriptorium');
      if (theme === 'cathedral') preloadChoir(picture);
      if (theme === 'library') preloadHaven(this);
      if (theme === 'theatre') {
        for (const key of ['score', 'supper']) picture('wings-' + key, '/fifth/' + key + '.webp');
      }
      if (theme === 'harbor') {
        picture(islandKey, harbourImage);
        picture('quay-waterline', '/fifth/waterline.webp');
      }
    } finally {
      this.load.maxRetries = retries;
    }
  }

  create(): void {
    this.resetSceneCollections();
    const state = useGameStore.getState();
    const themeId = state.session.activeThemeId ?? 'scriptorium';
    this.theme = EXPEDITION_THEMES[themeId];
    this.expedition = planExpedition(themeId, state.session.activeExpeditionId, state.savedFragmentIds);
    this.mapData = expeditionToTilemap(this.expedition);

    // Short, dark fade — the materialize beam carries the arrival moment.
    if (this.shouldAnimate()) this.cameras.main.fadeIn(415, 9, 39, 63);
    this.fx = new FxController(this);
    const ambience = ASSET_KEYS.audio.ambience.byTheme[themeId];
    if (this.cache.audio.exists(ambience)) startAmbience(this, ambience);
    else stopAmbience(this);
    // The ship pad stays home; surface soundscapes carry their own musicality.
    stopMusic(this);
    this.createTilemap();
    this.fogRenderer = new FogRenderer(this, this.mapData.walls, isJourney(themeId));

    const { x: spawnX, y: spawnY } = this.expedition.spawn;
    this.player = new Player(this, spawnX, spawnY);
    if (themeId === 'library') this.haven = createHaven(this, this.expedition, this.ruins.furniture, this.player, this.ruins.castLights);
    this.events.on('postupdate', this.animateCast, this);
    this.events.once('shutdown', () => {
      this.events.off('postupdate', this.animateCast, this);
      this.survivors.clear();
    });
    this.player.setDirection('down');

    this.gridMovement = new GridMovement();
    this.gridMovement.attach(this, this.player, {
      mapWidth: this.expedition.width,
      mapHeight: this.expedition.height,
      getBlockedTiles: () => this.blockedTiles,
      getSemanticCell: (x, y) => this.expedition.cells[y]?.[x] ?? null,
    });

    this.announcementQueue = new AnnouncementQueue(createSceneAnnouncementScheduler(this));
    this.interactionSystem = new InteractionSystem(() => this.announcementQueue.pending, this.haven);
    // Check the room before interaction prompts on the same player-moved event.
    this.bindRuntimeEvents();
    this.interactionSystem.attach(this, this.player);
    this.events.once('shutdown', () => this.cleanupOnShutdown());
    this.placeGeneratedInteractives();

    state.actions.startExpedition();
    state.actions.setMapLayoutData(
      this.mapData.rooms,
      this.mapData.navigation,
      this.expedition.extraction,
      this.interactionSystem.getLandmarks(),
    );
    state.actions.clearExploredTiles();
    state.actions.setExplorableTileCount(this.mapData.reachableTiles.size);
    state.actions.movePlayer({ x: spawnX, y: spawnY });
    this.checkRoomEntry(spawnX, spawnY, true);
    this.updateFOV(spawnX, spawnY);

    const worldWidth = this.expedition.width * TILE_SIZE;
    const worldHeight = this.expedition.height * TILE_SIZE;
    this.physics.world.setBounds(0, 0, worldWidth, worldHeight);
    const density = renderDensity(this.game);
    this.camera = this.cameras.main.setZoom(density);
    this.camera.startFollow(this.player.getSprite(), false, 0.15, 0.15);
    this.watchCameraBounds(worldWidth, worldHeight);
    this.createAtmosphere();
    this.publishE2ESnapshot();
    const ready = () => {
      this.camera.setZoom(renderDensity(this.game));
      transitionGuard.release();
      EventBridge.emit('transport', { active: false });
      EventBridge.emit('location-card', { title: this.theme.title, kicker: this.theme.kicker });
    };
    if (this.shouldAnimate()) {
      this.camera.setZoom(1.94 * density);
      transport(
        this,
        this.player.container,
        this.player.bearer,
        'arrive',
        (level) => {
          this.charge = level;
        },
        ready,
        () => playCue(this, ASSET_KEYS.audio.cues.transporter, 0.34),
      );
    } else ready();
    this.input.on('pointerdown', this.pointToWalk, this);
  }

  // Edge rooms can place a book one tile from the wall. Keep the raised
  // page below the status bar and the archivist above a two-line prompt.
  // Only the camera can travel into the surrounding fog.
  private watchCameraBounds(width: number, height: number) {
    const { camera } = this;
    let density = renderDensity(this.game);
    const canvas = this.game.canvas;
    const world = canvas.closest('.game-world');
    const hud = document.querySelector('.hud');
    const objective = hud?.querySelector('.hud__objective');
    const controls = document.querySelector('.surface-controls');
    camera.setBackgroundColor('#060d1b');
    let top = 0;
    let bottom = 0;
    let zoom = 0;
    let offset = 0;
    let framedReach: number | undefined;
    const fit = () => {
      // A static pet pose in reduced motion must never change the follow target.
      const pet = this.preCloseUpZoom === null ? null : this.player.petPose;
      // Layout distances and the harbour offset use the logical frame.
      // Only the cinematic part of the zoom changes the visible world.
      const magnification = camera.zoom / density;
      if (zoom === magnification && framedReach === pet?.reach) return;
      zoom = magnification;
      framedReach = pet?.reach;
      if (pet) {
        const { x, y } = this.player.container;
        // Frame both faces while the cat leans in. The follow target
        // itself stays on the tile, including when he is on a high desk.
        camera.setFollowOffset(
          (x - pet.paws.x + pet.side * 23) * pet.reach,
          (y - pet.paws.y + 29) * pet.reach,
        );
        this.petReturn = { ...camera.followOffset, factor: zoom, elapsed: 0, weight: 1 };
      } else if (this.petReturn) {
        const { x, y, weight } = this.petReturn;
        camera.setFollowOffset(x * weight, y * weight);
      } else camera.setFollowOffset(0, offset / zoom);
      // A raised page reaches 17px above the north wall. At the south wall
      // the boots have 78px of clearance. These distances scale with the actor.
      const north = top / zoom + 24;
      const south = Math.max(0, bottom / zoom - 72);
      camera.setBounds(0, -north, width, height + north + south);
    };
    const measure = () => {
      // A queued observation can outlive the camera during a game remount.
      if (!camera.scene) return;
      const view = canvas.getBoundingClientRect();
      const shell = world?.getBoundingClientRect() ?? view;
      const frameHeight = camera.height / density;
      if (this.expedition.themeId === 'harbor' && this.textures.exists(islandKey)) {
        const reserve = (view.height < 550 ? 127 : 140) * frameHeight / Math.max(view.height, 1);
        offset = Math.min(174, Math.max(0, frameHeight / 2 - reserve - 85));
      }
      const scale = frameHeight / (view.height || frameHeight);
      // Account for the letterbox on narrow screens. The lifted icon can
      // extend above the wall even when the HUD clears the canvas.
      const hudBottom = Math.max(hud?.getBoundingClientRect().bottom ?? 0, objective?.getBoundingClientRect().bottom ?? 0);
      top = Math.max(0, Math.ceil((hudBottom - view.top) * scale));
      // Reserve space for the prompt before reaching the tile so the camera
      // doesn't jump as the interaction appears above a first-visit hint.
      const hintOnly = controls?.querySelector('.hint-bar') && !controls.querySelector('.interaction-prompt');
      const controlsTop = (controls?.getBoundingClientRect().top ?? shell.bottom) - (hintOnly ? 76 : 0);
      const promptTop = Math.min(controlsTop, shell.bottom - shell.height * 0.04 - 76);
      bottom = Math.max(0, Math.ceil((view.bottom - promptTop) * scale));
      zoom = 0;
      fit();
    };
    let viewWidth = camera.width;
    let viewHeight = camera.height;
    const resize = () => {
      // Dropping back to Standard keeps the current expedition and any
      // temporary close-up. Only the drawing scale changes.
      const next = renderDensity(this.game);
      if (next !== density) {
        camera.setZoom(camera.zoom * next / density);
        if (this.preCloseUpZoom !== null) this.preCloseUpZoom *= next / density;
        density = next;
      }
      measure();
      if (camera.width === viewWidth && camera.height === viewHeight) return;
      viewWidth = camera.width;
      viewHeight = camera.height;
      // Reframe immediately, even with smooth follow or a zoom in progress.
      // Otherwise the previous top-left scroll can put the actor off screen.
      camera.centerOn(this.player.container.x, this.player.container.y - camera.followOffset.y);
    };
    measure();
    camera.centerOn(this.player.container.x, this.player.container.y - camera.followOffset.y);
    const scaleManager = this.scale;
    scaleManager.on(Scale.Events.RESIZE, resize);
    const observer = new ResizeObserver(measure);
    for (const element of [canvas, world, hud, objective, controls]) {
      if (element) observer.observe(element);
    }
    this.events.on('postupdate', fit);
    const release = () => {
      this.events.off('destroy', release);
      this.events.off('shutdown', release);
      this.events.off('postupdate', fit);
      scaleManager.off(Scale.Events.RESIZE, resize);
      observer.disconnect();
    };
    this.events.once('shutdown', release);
    this.events.once('destroy', release);
  }

  private pointToWalk(pointer: Phaser.Input.Pointer) {
    const { session } = useGameStore.getState();
    if (
      !pointer.leftButtonDown() ||
      !transitionGuard.canAcceptAction() ||
      session.gamePhase !== 'exploring' ||
      session.activeUtility ||
      isPlayerMidStep()
    )
      return;
    if (this.highlightedInteractiveId === 'haven' && this.haven?.contains(pointer.worldX, pointer.worldY)) {
      document.getElementById('game-controls')?.focus({ preventScroll: true });
      EventBridge.emit('input-action', { action: 'interact' });
      return;
    }
    // A pickup lifts clear of the hood once the archivist stands on its tile.
    // The visible object takes precedence over the floor underneath it.
    const selected = this.highlightedInteractiveId
      ? this.interactiveContainers.get(this.highlightedInteractiveId)
      : undefined;
    if (selected?.visible && selected.getData('pickup')) {
      const icon = selected.getByName('object') as Phaser.GameObjects.Sprite | null;
      if (icon?.getBounds().contains(pointer.worldX, pointer.worldY)) {
        document.getElementById('game-controls')?.focus({ preventScroll: true });
        EventBridge.emit('input-action', { action: 'interact' });
        return;
      }
    }
    const x = Math.floor(pointer.worldX / TILE_SIZE),
      y = Math.floor(pointer.worldY / TILE_SIZE);
    const landmark = session.landmarks.find(
      (i) => i.gridX === x && i.gridY === y && this.interactiveContainers.get(i.id)?.visible,
    );
    if (!landmark && !session.exploredTiles.includes(x + ',' + y)) return;
    const routes = routesFrom(this.player.getGridPosition(), session.mapWalls, session.landmarks);
    const path = landmark ? routes.landmark(landmark) : routes.to({ x, y });
    if (!path) return;
    document.getElementById('game-controls')?.focus({ preventScroll: true });
    if (!path.length && landmark?.id === this.highlightedInteractiveId && landmark) {
      EventBridge.emit('input-action', { action: 'interact' });
    } else if (path.length)
      this.gridMovement.walkInSight(path, landmark?.label ?? this.zoneAt(x, y)?.name ?? 'passage');
  }

  private animateCast(time: number, delta: number) {
    const { settings, session } = useGameStore.getState();
    const reduced = !shouldUseMotion(settings.motionPreference);
    // Phaser can replace every slow frame with a much faster historical
    // interval. Keep idle motion smooth, but advance Haven and each gesture
    // by the visible time between frames, capped at the point of use.
    const elapsed = document.hidden ? 0 : this.game.loop.rawDelta;
    const closeUpMs = this.player.update(
      document.hidden ? 0 : delta,
      reduced,
      session,
      elapsed,
    );
    const pet = reduced ? null : this.player.petPose;
    let factor = closeUpMs !== null
      ? closeUpZoom('complete', closeUpMs)
      : pet ? closeUpZoom('pet', pet.elapsed) : null;
    // Walking away cancels the gesture immediately. Release both camera
    // axes and the zoom over the next step, without delaying movement.
    const back = this.petReturn;
    if (back && !pet) {
      back.elapsed += Math.min(elapsed, 100);
      if (reduced || !this.canAnnounce() || factor !== null || back.factor < 1.002 || back.elapsed >= 240) {
        this.petReturn = undefined;
      } else {
        back.weight = (1 + Math.cos(Math.PI * back.elapsed / 240)) / 2;
        factor = 1 + (back.factor - 1) * back.weight;
      }
    }
    if (factor !== null) {
      this.preCloseUpZoom ??= this.camera.zoom;
      this.camera.setZoom(this.preCloseUpZoom * factor);
    } else if (this.preCloseUpZoom !== null) {
      this.camera.setZoom(this.preCloseUpZoom);
      this.preCloseUpZoom = null;
    }
    this.ruins.update?.(time, reduced, session.currentDialogue?.[0]?.illustration === 'count');
    // The hand gesture can carry the boots off the camera's grid anchor.
    const stance = this.player.petPose;
    const x = this.player.container.x + (stance ? stance.x + stance.bootX : 0);
    const y = this.player.container.y + (stance?.y ?? 0);
    for (const item of this.ruins.furniture) {
      const depth = furnitureDepth(item, x, y, TILE_SIZE);
      if (item.depth !== depth) item.setDepth(depth);
    }
    // Follow the actual actor at each magnification. Phaser clamps the view
    // to the map edges, where the archivist can start off-centre.
    const follow = reduced || factor !== null ? 1 : 0.15;
    this.camera.setLerp(follow, follow);
    const { x: col, y: row } = this.player.getGridPosition();
    if (this.haven) {
      const quiet = !this.highlightedInteractiveId && !this.gridMovement.guiding && !isPlayerMidStep()
        && !this.player.celebrating && !this.announcementQueue.pending && !isNarrationBusy();
      if (this.haven.update(elapsed, { x: col, y: row }, reduced, !document.hidden && this.canAnnounce(), quiet)) {
        EventBridge.emit('haven-tag');
        this.stopTag = speak(navPrompts.tag, { voiceLineId: 'nav.tag' });
      }
    }
    const pad = this.expedition.extraction;
    const ground = col === pad.x && row === pad.y ? 'transporter' : this.expedition.cells[row][col].surface;
    this.player.bearer.illuminate(this.theme.id, ground, this.ruins.castLights);
    const lamp = this.player.bearer.lamp;
    if (this.lamp) {
      const { x, y } = lamp;
      const p = this.charge;
      this.lamp.x = x;
      this.lamp.y = y;
      this.lamp.radius = 233 + p * 93;
      this.lamp.intensity =
        (reduced ? 1.37 : 1.36 + Math.sin(time * 0.0031) * 0.05 + Math.cos(time * 0.00731) * 0.024) *
          this.player.container.alpha *
          (1 - p) +
        p * 1.33;
      this.lamp.setColor(p > 0.075 ? 0x61e8ff : 0xffb764);
    }
    this.survivors.forEach((survivor, id) => {
      const { parent: group, sprite } = survivor;
      // On consecutive tiles, a foreground survivor's head overlaps the archivist's feet.
      if (!group.visible) return;
      const depth =
        group.y > this.player.container.y
          ? this.player.container.depth + 0.5
          : DISCOVERED_INTERACTIVE_DEPTH;
      if (group.depth !== depth) group.setDepth(depth);
      const frame = npcFrame(id, time, reduced);
      if (Number(sprite.frame.name) !== frame) sprite.setFrame(frame);
      const cell = this.expedition.cells[Math.floor(group.y / TILE_SIZE)][Math.floor(group.x / TILE_SIZE)];
      survivor.illuminate(this.theme.id, cell.surface, this.ruins.castLights, lamp);
    });
  }

  private createTilemap(): void {
    const lit = 'gl' in this.game.renderer;
    if (lit) {
      const ambient: Partial<Record<ExpeditionTheme['id'], number>> = {
        harbor: 0xa2c9e6, theatre: 0xeebab0, observatory: 0x9fcedf, caravan: 0xffe1b8,
        school: 0xffd6a8, library: 0xc7dfc5, rec: 0xb6e1ed, depot: 0x90a9d6,
      };
      this.lights.enable().setAmbientColor(ambient[this.theme.id] ?? 0x91a5ce);
    }
    this.ruins = createRuins(this, this.expedition, TILE_SIZE);
    if (lit) {
      this.lamp = this.lights.addLight(0, 0, 233, 0xffb764, 1.36, 66);
      this.windows = Array.from({ length: Math.min(this.ruins.lights.length, 7) }, () =>
        this.lights.addLight(0, 0, 100, 0xffffff, 0, 58),
      );
    }
  }

  private relight(x: number, y: number) {
    if (!this.lamp) return;
    const d = (l: { x: number; y: number }) =>
      (l.x - (x + 0.5) * TILE_SIZE) ** 2 + (l.y - (y + 0.5) * TILE_SIZE) ** 2;
    const nearest = [...this.ruins.lights].sort((a, b) => d(a) - d(b));
    this.windows.forEach((light, index) => {
      const target = nearest[index];
      light.x = target.x;
      light.y = target.y;
      light.radius = target.radius;
      light.intensity = target.intensity;
      light.setColor(target.color);
    });
  }

  private bindRuntimeEvents(): void {
    const onPlayerMoved = ({ x, y, surface }: { x: number; y: number; surface: FootstepSurface }) => {
      const actions = useGameStore.getState().actions;
      actions.movePlayer({ x, y });
      this.haven?.followStep({ x, y });
      playFootstep(this, surface);
      if (this.shouldAnimate()) {
        this.fx.playStepDust(
          { x: this.player.container.x, y: this.player.container.y + this.player.bearer.feet - 10 },
          STEP_DUST_COLORS[surface] ?? STEP_DUST_COLORS.stone,
        );
      }
      this.checkRoomEntry(x, y);
      this.updateFOV(x, y);
      this.publishE2ESnapshot();
    };
    EventBridge.on('player-moved', onPlayerMoved);
    this.events.once('shutdown', () => EventBridge.off('player-moved', onPlayerMoved));

    const onBeamUpConfirmed = () => this.playBeamUpAnimation();
    EventBridge.on('beam-up-confirmed', onBeamUpConfirmed);
    this.events.once('shutdown', () => EventBridge.off('beam-up-confirmed', onBeamUpConfirmed));

    this.events.once(
      'shutdown',
      EventBridge.subscribe('book-found', ({ fragmentId, areaComplete }) => {
        // The reader can close before the pickup sprite disappears. Count the
        // recovery immediately so a quick second pickup hears the right ending.
        if (this.bookToRoomMap.delete(fragmentId)) {
          const actions = useGameStore.getState().actions;
          actions.setBooksRemainingOnThisMap(this.bookToRoomMap.size);
          actions.setRoomsWithBooksOnMap([...new Set(this.bookToRoomMap.values())]);
        }
        this.player.celebrate(areaComplete ? 'complete' : 'fragment');
        playRecoveryChime(areaComplete);
      }),
    );

    this.events.once('shutdown', EventBridge.subscribe('movement-blocked', playBumpSound));

    const onInteractiveConsumed = ({ type, id }: { type: string; id?: string }) => {
      this.time.delayedCall(50, () => this.removeConsumedInteractive(type, id));
    };
    EventBridge.on('interactive-consumed', onInteractiveConsumed);
    this.events.once('shutdown', () => EventBridge.off('interactive-consumed', onInteractiveConsumed));

    this.events.once(
      'shutdown',
      EventBridge.subscribe('vault-locked', ({ vaultId }) => {
        if (vaultId === this.expedition.vault?.id) playVaultLatch(this, 'locked');
      }),
    );

    const onVaultOpened = ({ vaultId }: { vaultId: string }) => {
      if (vaultId !== this.expedition.vault?.id || !this.vaultContainer) return;
      this.player.celebrate('vault', this.expedition.vault.position);
      playVaultLatch(this, 'open');
      const vault = this.vaultContainer.getByName('object') as Phaser.GameObjects.Sprite;
      vault.setTexture(objectKey('vault', this.expedition.themeId, true));
    };
    EventBridge.on('vault-opened', onVaultOpened);
    this.events.once('shutdown', () => EventBridge.off('vault-opened', onVaultOpened));

    if (process.env.NODE_ENV === 'development') {
      const onDebugDespawnAllBooks = () => {
        this.bookContainers.forEach((container, id) => {
          container.destroy();
          this.unregisterPickup(id);
        });
        this.bookContainers.clear();
        this.bookToRoomMap.clear();
        const actions = useGameStore.getState().actions;
        actions.setBooksRemainingOnThisMap(0);
        actions.setRoomsWithBooksOnMap([]);
      };
      EventBridge.on('debug-despawn-all-books', onDebugDespawnAllBooks);
      this.events.once('shutdown', () => EventBridge.off('debug-despawn-all-books', onDebugDespawnAllBooks));
    }

    const onInteractionAvailable = ({ id }: { type: string; label?: string; id?: string }) => {
      this.setInteractiveHighlight(id);
    };
    EventBridge.on('interaction-available', onInteractionAvailable);
    this.events.once('shutdown', () => EventBridge.off('interaction-available', onInteractionAvailable));
  }

  private placeGeneratedInteractives(): void {
    this.placeTransporter();
    const bookCatalog = getBookCatalogSync();
    const fragments = new Map(
      bookCatalog.flatMap((book) =>
        book.fragments.map((fragment) => [fragment.id, { book, fragment }] as const),
      ),
    );
    const npcs = new Map(getNPCCatalogSync().map((npc) => [npc.id, npc]));
    const journals = new Map(getJournalCacheSync().map((journal) => [journal.id, journal]));
    const npcRooms: Record<string, string> = {};
    const npcPositions: Array<{ id: string; name: string; x: number; y: number; roomName: string }> = [];

    for (const entity of this.expedition.entities) {
      const roomName = this.zoneName(entity.zoneId);
      if (entity.blocksMovement) this.blockedTiles.add(pointKey(entity.position));

      switch (entity.kind) {
        case 'fragment': {
          const content = fragments.get(entity.fragmentId);
          if (!content) break;
          const container = this.addGroundedSprite(
            entity.position,
            objectKey('book', this.expedition.themeId),
            0xd4af37,
            'float',
          );
          this.bookContainers.set(entity.fragmentId, container);
          this.interactiveContainers.set(entity.fragmentId, container);
          this.bookToRoomMap.set(entity.fragmentId, roomName);
          this.interactionSystem.register({
            id: entity.fragmentId,
            bookId: content.book.id,
            type: 'book',
            gridX: entity.position.x,
            gridY: entity.position.y,
            label: `${content.book.title}: ${content.fragment.label}`,
          });
          summarizeRoomContent(this.roomContents, entity.zoneId, 'book');
          break;
        }
        case 'npc': {
          const npc = npcs.get(entity.npcId);
          if (!npc) break;
          this.interactiveContainers.set(
            npc.id,
            this.addGroundedSprite(entity.position, npcKey(npc.id), 0xe8a838, 'breathe', npc.id),
          );
          this.interactionSystem.register({
            id: npc.id,
            type: 'npc',
            gridX: entity.position.x,
            gridY: entity.position.y,
            label: `${npc.name}, ${npc.role}`,
            interactionRange: 'adjacent',
          });
          npcRooms[npc.id] = roomName;
          npcPositions.push({
            id: npc.id,
            name: npc.name,
            x: entity.position.x,
            y: entity.position.y,
            roomName,
          });
          summarizeRoomContent(this.roomContents, entity.zoneId, 'npc', npc.name);
          break;
        }
        case 'journal': {
          const journal = journals.get(entity.journalId);
          if (!journal) break;
          const container = this.addGroundedSprite(
            entity.position,
            objectKey('journal', this.expedition.themeId),
            0xb8860b,
            'float',
          );
          this.journalContainers.set(entity.journalId, container);
          this.interactiveContainers.set(entity.journalId, container);
          this.interactionSystem.register({
            id: entity.journalId,
            type: 'journal',
            gridX: entity.position.x,
            gridY: entity.position.y,
            label: journal.title,
          });
          summarizeRoomContent(this.roomContents, entity.zoneId, 'journal');
          break;
        }
        case 'clue': {
          const container = this.addGroundedSprite(
            entity.position,
            objectKey('clue', this.expedition.themeId),
            0x9cb3c9,
            'float',
          );
          this.journalContainers.set(entity.clueId, container);
          this.interactiveContainers.set(entity.clueId, container);
          this.interactionSystem.register({
            id: entity.clueId,
            type: 'journal',
            gridX: entity.position.x,
            gridY: entity.position.y,
            label: entity.label,
          });
          summarizeRoomContent(this.roomContents, entity.zoneId, 'journal');
          break;
        }
        case 'map': {
          this.mapContainer = this.addGroundedSprite(
            entity.position,
            objectKey('map', this.expedition.themeId),
            0x00ced1,
            'float',
          );
          this.interactiveContainers.set(entity.id, this.mapContainer);
          this.interactionSystem.register({
            id: entity.id,
            type: 'map',
            gridX: entity.position.x,
            gridY: entity.position.y,
            label: `Map of ${this.theme.title}`,
          });
          summarizeRoomContent(this.roomContents, entity.zoneId, 'map');
          break;
        }
        case 'prop':
          // The 3D terrain pass paints every semantic prop.
          break;
      }
    }

    this.placeVault();
    const actions = useGameStore.getState().actions;
    actions.setBooksOnThisMap(this.bookContainers.size);
    actions.setRoomsWithBooksOnMap([...new Set(this.bookToRoomMap.values())]);
    actions.setNpcRoomsOnMap(npcRooms);
    actions.setNpcPositionsOnMap(npcPositions);
  }

  private placeTransporter(): void {
    const container = this.addGroundedSprite(
      this.expedition.extraction,
      objectKey('transporter', this.expedition.themeId),
      0x5cb3ff,
      'static',
    );
    this.interactiveContainers.set(`transporter-${this.expedition.seed}`, container);
    this.interactionSystem.register({
      id: `transporter-${this.expedition.seed}`,
      type: 'transporter',
      gridX: this.expedition.extraction.x,
      gridY: this.expedition.extraction.y,
      label: 'Transporter pad',
    });
  }

  private placeVault(): void {
    const vault = this.expedition.vault;
    if (!vault) return;
    const roomName = this.zoneName(vault.zoneId);
    summarizeRoomContent(this.roomContents, vault.zoneId, 'vault', vault.label);
    this.blockedTiles.add(pointKey(vault.position));
    this.vaultContainer = this.addGroundedSprite(
      vault.position,
      objectKey('vault', this.expedition.themeId),
      0x9370db,
      'static',
    );
    this.interactiveContainers.set(vault.id, this.vaultContainer);
    this.interactionSystem.register({
      id: vault.id,
      type: 'vault',
      gridX: vault.position.x,
      gridY: vault.position.y,
      label: vault.label,
      interactionRange: 'adjacent',
    });
    useGameStore.getState().actions.setVaultInfo({
      vaultId: vault.id,
      contentId: vault.contentId,
      clueId: vault.clueId,
      clueContentId: vault.clueContentId,
      roomName,
      label: vault.label,
      code: vault.code,
      reward: vault.reward,
    });
  }

  private addGroundedSprite(
    position: Point,
    texture: string,
    accentColor: number,
    style: 'float' | 'breathe' | 'static',
    npcId?: string,
  ): Phaser.GameObjects.Container {
    const container = this.add.container(
      position.x * TILE_SIZE + TILE_SIZE / 2,
      position.y * TILE_SIZE + TILE_SIZE / 2,
    );
    container.setDepth(UNDISCOVERED_INTERACTIVE_DEPTH).setVisible(false);
    const tileContainers = this.containersByTile.get(pointKey(position)) ?? [];
    tileContainers.push(container);
    this.containersByTile.set(pointKey(position), tileContainers);

    if (npcId) {
      const size = TILE_SIZE * 1.16;
      const feet = TILE_SIZE * 0.38;
      container.setData({ homeY: container.y, anchorY: feet });
      this.survivors.set(npcId, new LitCharacter(container, feet, size, texture));
      return container;
    }
    const pad = texture === objectKey('transporter', this.expedition.themeId);
    const size = pad ? 142 : style === 'float' ? 68 : 88;
    const glow = softSpot(this, 0, 6, size * 1.8, size * 1.2, accentColor, pad ? 0.36 : 0.41, true);
    const sprite = this.add
      .sprite(0, pad ? 14 : 0, texture)
      .setDisplaySize(size, size)
      .setName('object');
    if (!pad) container.add(softSpot(this, 0, 24, size, size * 0.29, 0x030515, 0.94));
    container.add([glow, sprite]);
    if (style === 'float') container.setData({ pickup: true, homeY: container.y });
    return container;
  }

  /** Scale up the interactive the player can currently act on; settle the last one. */
  private setInteractiveHighlight(id: string | undefined): void {
    if (this.highlightedInteractiveId && this.highlightedInteractiveId !== id) {
      const previous = this.interactiveContainers.get(this.highlightedInteractiveId);
      if (previous?.active) {
        this.tweens.killTweensOf(previous);
        if (previous.getData('pickup')) previous.setDepth(DISCOVERED_INTERACTIVE_DEPTH);
        const y = previous.getData('homeY') ?? previous.y;
        if (this.shouldAnimate()) {
          this.tweens.add({ targets: previous, y, scale: 1, duration: 125, ease: 'Sine.easeOut' });
        } else previous.setScale(1).setY(y);
      }
    }
    this.highlightedInteractiveId = id ?? null;
    if (!id) return;

    const container = this.interactiveContainers.get(id);
    if (!container) return;
    // Follow the highlight above the hood. Repeated prompts can interrupt
    // a lift, so always aim for the same height above the floor.
    this.tweens.killTweensOf(container);
    const pickup = container.getData('pickup');
    // Grow from the feet. Scaling around the middle of the sprite used
    // to slide a speaker's boots and contact shadow across the floor.
    const scale = this.shouldAnimate() ? 1.12 : 1.1;
    const lift = pickup ? TILE_SIZE * 1.12 : (container.getData('anchorY') ?? 0) * (scale - 1);
    const y = (container.getData('homeY') ?? container.y) - lift;
    if (pickup) container.setDepth(11);
    if (this.shouldAnimate()) {
      this.tweens.add({ targets: container, y, scale, duration: 140, ease: 'Sine.easeOut' });
    } else {
      container.setScale(scale).setY(y);
    }
  }

  // An interrupted room introduction can replay on return. Announce only
  // the items that are still on the floor, even after a quick pickup.
  private unregisterPickup(id: string): void {
    const target = this.interactionSystem.unregister(id);
    if (!target) return;
    const zone = this.zoneAt(target.gridX, target.gridY);
    const summary = zone && this.roomContents.get(zone.id);
    if (!summary) return;
    if (target.type === 'book') summary.books--;
    if (target.type === 'journal') summary.journals--;
    if (target.type === 'map') summary.maps--;
  }

  private removeConsumedInteractive(type: string, id?: string): void {
    if (!id) return;
    const containers =
      type === 'book' ? this.bookContainers : type === 'journal' ? this.journalContainers : null;
    const container = containers?.get(id);
    if (container) {
      this.tweens.killTweensOf(container);
      container.destroy();
      containers?.delete(id);
    } else if (type === 'map' && this.mapContainer) {
      this.tweens.killTweensOf(this.mapContainer);
      this.mapContainer.destroy();
      this.mapContainer = null;
    }
    this.interactiveContainers.delete(id);
    if (this.highlightedInteractiveId === id) this.highlightedInteractiveId = null;
    this.unregisterPickup(id);
    useGameStore
      .getState()
      .actions.setMapLayoutData(
        this.mapData.rooms,
        this.mapData.navigation,
        this.expedition.extraction,
        this.interactionSystem.getLandmarks(),
      );
  }

  private checkRoomEntry(x: number, y: number, isInitialSpawn = false): void {
    const zone = this.zoneAt(x, y);
    const zoneId = zone?.id ?? 'corridor';
    if (zoneId === this.lastZoneId) return;
    // Crossing a doorway mid-sentence shouldn't count as hearing the room.
    if (this.lastZoneId && this.announcementQueue.pending) {
      this.announcedRooms.delete(this.lastZoneId);
      this.announcementQueue.cancel();
    }
    this.lastZoneId = zoneId;
    useGameStore.getState().actions.setCurrentZone(zone?.id ?? null);
    const name = zone?.name ?? this.corridorLabel();
    EventBridge.emit('area-entered', { areaName: name });
    if (zone) useGameStore.getState().actions.visitRoom(`${zone.bounds.x1},${zone.bounds.y1}`);

    if (zone && !this.announcedRooms.has(zone.id)) {
      this.announcementQueue.announce(isInitialSpawn ? 1200 : 250, () => {
        if (!this.canAnnounce()) return;
        this.announcedRooms.add(zone.id);
        // A pickup or a lock can change while the introduction waits.
        const room = roomAnnouncement(name, this.roomContents.get(zone.id), useGameStore.getState().session.vaultOpened);
        if (room.inventory) EventBridge.emit('room-inventory', { text: room.inventory });
        if (isInitialSpawn && !useGameStore.getState().hasSeenSurfaceHints) {
          room.text += ' ' + storyPrompts['story.surface'];
          room.voiceLineId.push('story.surface');
        }
        return room;
      });
    }
  }

  private canAnnounce() {
    const { session } = useGameStore.getState();
    return !this.isBeamingUp && session.gamePhase === 'exploring' && !session.activeUtility;
  }

  private updateFOV(originX: number, originY: number): void {
    this.relight(originX, originY);
    const visible = computeVisibleTiles(originX, originY, {
      walls: this.mapData.walls,
    });
    this.haven?.setSight(visible);
    const reachableVisible = [...visible].filter((coordinate) => this.mapData.reachableTiles.has(coordinate));
    useGameStore.getState().actions.addExploredTiles(reachableVisible);
    this.fogRenderer.render(visible, new Set(useGameStore.getState().session.exploredTiles), {
      x: originX,
      y: originY,
    });

    for (const coordinate of visible) {
      // Once seen, markers surface above the fog for good so discovered
      // items stay locatable at full brightness (accessibility contract);
      // undiscovered entities remain hidden beneath unexplored darkness.
      const discovered = this.containersByTile.get(coordinate);
      if (discovered) {
        for (const container of discovered) {
          if (container.active) container.setVisible(true).setDepth(DISCOVERED_INTERACTIVE_DEPTH);
        }
        this.containersByTile.delete(coordinate);
      }

      const [x, y] = coordinate.split(',').map(Number);
      const zone = this.zoneAt(x, y);
      if (zone && !this.revealedZoneIds.has(zone.id)) {
        this.revealedZoneIds.add(zone.id);
        EventBridge.emit('area-discovered', { areaName: zone.name });
      }
    }
  }

  private createAtmosphere() {
    const camera = this.camera;
    let density = renderDensity(this.game);
    const key = 'lamplight-vignette';
    if (!this.textures.exists(key)) {
      const texture = this.textures.createCanvas(key, 512, 320)!;
      const ctx = texture.getContext();
      ctx.scale(1, 0.625);
      const g = ctx.createRadialGradient(256, 256, 85, 256, 256, 362);
      g.addColorStop(0, 'rgba(3,8,20,0)');
      g.addColorStop(0.55, 'rgba(3,8,20,.07)');
      g.addColorStop(1, 'rgba(3,8,20,.76)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 512);
      texture.refresh();
    }
    const vignette = this.add.image(0, 0, key).setDepth(110).setScrollFactor(0);
    const dustColor = this.theme.id === 'gardens' ? 0xd9ff80 : 0xffdb91;
    const dust = this.add
      .particles(0, 0, falloffTexture(this, dustColor), {
        x: () => Math.random() * camera.width / density,
        y: () => Math.random() * camera.height / density,
        scale: { start: 0.05, end: 0.015 },
        alpha: { start: 0.62, end: 0 },
        lifespan: 5100,
        frequency: 132,
        speedX: { min: -7, max: 7 },
        speedY: { min: -19, max: -6 },
        tint: dustColor,
        blendMode: BlendModes.ADD,
      })
      .setDepth(7)
      .setScrollFactor(0);
    const resize = () => {
      density = renderDensity(this.game);
      const { width, height, left, top } = overlayFrame(camera, density);
      vignette.setPosition(camera.width / 2, camera.height / 2).setDisplaySize(width, height);
      dust.setPosition(left, top);
    };
    resize();
    this.scale.on(Scale.Events.RESIZE, resize);
    const floaters = [...this.interactiveContainers.values()]
      .filter((c) => c.getData('pickup'))
      .map((c) => c.getByName('object') as Phaser.GameObjects.Sprite);
    const drift = (time: number) => {
      const animate = this.shouldAnimate();
      dust.setVisible(animate);
      dust.emitting = animate;
      floaters.forEach((s, i) => {
        if (s.active) s.y = animate ? -5 + Math.sin(time * 0.0026 + i) * 4 : -4;
      });
    };
    this.events.on('update', drift);
    this.events.once('shutdown', () => {
      this.events.off('update', drift);
      this.scale.off(Scale.Events.RESIZE, resize);
    });
  }

  private zoneAt(x: number, y: number) {
    const id = this.expedition.cells[y]?.[x]?.zoneId;
    return id ? (this.expedition.zones.find((zone) => zone.id === id) ?? null) : null;
  }

  private zoneName(zoneId: string): string {
    return this.expedition.zones.find((zone) => zone.id === zoneId)?.name ?? this.corridorLabel();
  }

  private corridorLabel(): string {
    return this.expedition.themeId === 'gardens' ? 'the overgrown paths' : 'the connecting passage';
  }

  private shouldAnimate(): boolean {
    return shouldUseMotion(useGameStore.getState().settings.motionPreference);
  }

  private playBeamUpAnimation(): void {
    if (this.isBeamingUp) return;
    this.isBeamingUp = true;
    this.announcementQueue.cancel();
    transitionGuard.beginTransition(Date.now(), Infinity);
    EventBridge.emit('transport', { active: true });
    this.gridMovement.detach();
    this.interactionSystem.detach();
    EventBridge.emit('interaction-available', { type: '', label: undefined });
    const finish = () => {
      const state = useGameStore.getState();
      const newlyReceived = Math.max(0, state.library.length - state.session.fragmentsAtExpeditionStart);
      state.actions.beamToShip();
      useGameStore.getState().actions.saveToLocalStorage();
      // Phaser loaders belong to their scene. Finish this request before
      // shutdown so another loader cannot race to register the texture.
      const arrive = () => this.scene.start('ShipScene', { returned: true, newlyReceived });
      if (!this.load.isLoading()) return arrive();
      const notice = this.time.delayedCall(450, () =>
        EventBridge.emit('transport', { active: true, waitingForDeck: true }),
      );
      this.load.once('complete', () => {
        notice.remove();
        EventBridge.emit('transport', { active: true });
        arrive();
      });
    };
    // Retain the last complete room in case the connection drops.
    // Commit the save in finish() even when a download is still pending.
    this.load.maxRetries = 1;
    if (preloadRoom(this, useGameStore.getState().library.length, 5500)) this.load.start();
    playCue(this, ASSET_KEYS.audio.cues.transporter, 0.55);
    if (!this.shouldAnimate()) {
      finish();
      return;
    }
    this.camera.zoomTo(1.74 * renderDensity(this.game), 1660, 'Sine.easeInOut');
    transport(
      this,
      this.player.container,
      this.player.bearer,
      'depart',
      (level) => {
        this.charge = level;
      },
      finish,
    );
    this.time.delayedCall(1440, () => this.camera.fadeOut(345, 9, 39, 63));
  }

  private publishE2ESnapshot(): void {
    if (process.env.NEXT_PUBLIC_E2E !== '1' || typeof window === 'undefined') return;
    const movement = this.gridMovement;
    const player = this.player;
    const camera = this.camera;
    const haven = this.haven;
    window.__STARSHIP_E2E__ = Object.freeze({
      get havenPerch() {
        return haven?.restingOn;
      },
      get guiding() {
        return movement.guiding;
      },
      get inputReady() {
        return transitionGuard.canAcceptAction() && !player.celebrating;
      },
      get cameraZoom() {
        return camera.zoom;
      },
      get playerScreenY() {
        return (player.container.y - camera.worldView.y) * camera.zoom;
      },
      get motionEnabled() {
        return shouldUseMotion(useGameStore.getState().settings.motionPreference);
      },
      get animatedStepsCompleted() {
        return movement.animatedStepsCompleted;
      },
      get playerMidStep() {
        return isPlayerMidStep();
      },
      seed: this.expedition.seed,
      themeId: this.expedition.themeId,
      cells: this.expedition.cells.map((row) =>
        row.map((cell) => ({
          walkable: cell.walkable,
          surface: cell.surface,
          zoneId: cell.zoneId,
        })),
      ),
      player: { ...this.player.getGridPosition() },
      extraction: { ...this.expedition.extraction },
      entities: this.expedition.entities.map((entity) => ({
        id: entity.id,
        kind: entity.kind,
        position: { ...entity.position },
        blocksMovement: entity.blocksMovement,
      })),
      vault: this.expedition.vault && {
        id: this.expedition.vault.id,
        position: { ...this.expedition.vault.position },
        clueId: this.expedition.vault.clueId,
      },
    });
  }

  private resetSceneCollections(): void {
    this.preCloseUpZoom = null;
    this.petReturn = undefined;
    this.lastZoneId = null;
    this.revealedZoneIds.clear();
    this.bookContainers.clear();
    this.journalContainers.clear();
    this.blockedTiles.clear();
    this.interactiveContainers.clear();
    this.containersByTile.clear();
    this.highlightedInteractiveId = null;
    this.bookToRoomMap.clear();
    this.roomContents.clear();
    this.announcedRooms.clear();
    this.mapContainer = null;
    this.vaultContainer = null;
    this.isBeamingUp = false;
  }

  private cleanupOnShutdown(): void {
    this.input.off('pointerdown', this.pointToWalk, this);
    this.lamp = undefined;
    this.windows = [];
    this.stopTag?.();
    this.stopTag = undefined;
    this.haven?.destroy();
    this.haven = undefined;
    this.ruins?.destroy();
    this.fx?.destroy();
    this.fogRenderer?.destroy();
    this.announcementQueue?.destroy();
    this.gridMovement?.detach();
    this.interactionSystem?.detach();
    EventBridge.emit('interaction-available', { type: '', label: undefined });
    if (process.env.NEXT_PUBLIC_E2E === '1' && typeof window !== 'undefined') {
      delete window.__STARSHIP_E2E__;
    }
    this.isBeamingUp = false;
  }

  update(): void {
    this.gridMovement?.update();
    this.interactionSystem?.update();
  }
}

function pointKey(point: Point): string {
  return `${point.x},${point.y}`;
}

declare global {
  interface Window {
    __STARSHIP_E2E__?: Readonly<{
      readonly inputReady: boolean;
      readonly cameraZoom: number;
      readonly playerScreenY: number;
      readonly guiding: boolean;
      readonly havenPerch?: string;
      readonly motionEnabled: boolean;
      readonly playerMidStep: boolean;
      readonly animatedStepsCompleted: number;
      seed: string;
      themeId: ThemeId;
      cells: Array<Array<{ walkable: boolean; surface: FootstepSurface; zoneId: string | null }>>;
      player: Point;
      extraction: Point;
      entities: Array<{
        id: string;
        kind: PlacedEntity['kind'];
        position: Point;
        blocksMovement: boolean;
      }>;
      vault: { id: string; position: Point; clueId: string } | null;
    }>;
  }
}
