import { preloadRuins } from '../lamplight/ruins';
import { preloadObjects } from '../lamplight/objects';
import { preloadShip } from '../lamplight/ship';
import { preloadCast } from '../lamplight/cast';
import { EXPEDITION_THEMES } from '../expeditions/themes';
import { Scene } from 'phaser';
import { EventBridge } from '../EventBridge';
import { useGameStore } from '@/store/gameStore';
import { preloadAllContent, loadArtifacts, loadGameloop } from '@/utils/contentLoader';
import { AUDIO_ASSETS, IMAGE_ASSETS, preloadGameAssets } from '@/game/assets/assetManifest';
import { ensureProceduralFallbackTextures } from '@/game/assets/proceduralFallbacks';
import { loadNPCCatalog, setCachedNPCCatalog } from '@/data/npcs';
import { loadBookCatalog, setCachedBookCatalog } from '@/data/books';
import { loadJournalCatalog } from '@/data/journalEntries';
import { setJournalCache, setArtifactCache, setGameloopCache } from '@/utils/contentLoaderSync';

/**
 * BootScene: Preload game assets and content before starting the playable scenes.
 * Procedural textures are generated only when manifest assets are unavailable.
 */
export default class BootScene extends Scene {
  private assetFailures: string[] = [];
  private content!: Promise<string | null>;

  constructor() {
    super({ key: 'BootScene' });
  }

  preload() {
    this.assetFailures = [];
    // Start the catalogs alongside Phaser. Capture errors immediately, but
    // publish only one outcome after we know which artwork actually decoded.
    this.content = this.loadContent();
    // An HTTP 200 with invalid bytes can fail decoding without a network
    // error. Check the registered textures after procedural fallbacks run.
    const expected = new Set<string>();
    const paired = new Set<string>();
    const trackImage = (key: string, type: string) => {
      if (type === 'normalMap') paired.add(key);
      if (type === 'image' || type === 'spritesheet' || type === 'normalMap') expected.add(key);
    };
    this.load.on('addfile', trackImage);
    preloadGameAssets(this);
    preloadCast(this, EXPEDITION_THEMES.library.npcIds);
    preloadShip(this, useGameStore.getState().savedFragmentIds.length);
    preloadRuins(this);
    preloadObjects(this);
    this.load.off('addfile', trackImage);
    // Phaser reports the fraction of file requests finished, including
    // failures. Decoding, catalog validation and deck setup can still follow.
    const progress = (fraction: number) => {
      const total = this.load.totalToLoad;
      if (total) EventBridge.emit('loading-files', { done: Math.round(fraction * total), total });
    };
    this.load.on('progress', progress);
    this.load.once('complete', () => {
      this.load.off('progress', progress);
      ensureProceduralFallbackTextures(this);
      for (const key of expected) {
        if (!this.textures.exists(key)) {
          this.assetFailures.push(key);
        } else if (paired.has(key)) {
          const { source, dataSource } = this.textures.get(key);
          const normal = dataSource[0];
          if (!normal || normal.width !== source[0].width || normal.height !== source[0].height) {
            this.assetFailures.push(key);
          }
        }
      }
    });
    this.load.on('loaderror', (file: { key: string; src?: string }) => {
      this.assetFailures.push(file.key);
      console.warn(`Asset failed to load: ${file.key}`, file.src);
    });
  }

  async create() {
    const request = this.content;
    const contentError = await request;
    if (request !== this.content || !this.scene?.manager) return;

    const failures = this.getUnresolvedAssetFailures();
    if (failures.length || contentError) {
      const message = failures.length
        ? `Required game assets did not load: ${failures.join(', ')}`
        : contentError;
      useGameStore.getState().actions.setContentError(message);
      return;
    }

    // Check saved state to determine starting scene
    const state = useGameStore.getState();
    const currentMapId = state.player.currentMapId;
    
    // Start on ship for new games, or restore to last location
    if (currentMapId === 'ship' || currentMapId === 'default') {
      // Set game phase to ship for new games
      if (currentMapId === 'default') {
        useGameStore.getState().actions.beamToShip();
      }
      this.scene.start('ShipScene');
    } else {
      // Player was mid-exploration — this shouldn't normally happen
      // since we save on beam-up, but handle it gracefully
      this.scene.start('ShipScene');
    }
  }

  private getUnresolvedAssetFailures(): string[] {
    const imageKeys = new Set(IMAGE_ASSETS.map((asset) => asset.key));
    const audio = new Map(AUDIO_ASSETS.map((asset) => [asset.key, asset]));
    return [...new Set(this.assetFailures)].filter((key) => {
      if (imageKeys.has(key)) return !this.textures.exists(key);
      const clip = audio.get(key);
      if (clip) return !clip.optional && !this.cache.audio.exists(key);
      return true;
    });
  }

  private async loadContent(): Promise<string | null> {
    try {
      await preloadAllContent();
      const [npcs, books, journals, artifacts, gameloop] = await Promise.all([
        loadNPCCatalog(), loadBookCatalog(), loadJournalCatalog(), loadArtifacts(), loadGameloop(),
      ]);
      setCachedNPCCatalog(npcs);
      setCachedBookCatalog(books);
      setJournalCache(journals);
      setArtifactCache(artifacts);
      setGameloopCache(gameloop);
      return null;
    } catch (error) {
      console.error('Failed to load content:', error);
      return error instanceof Error ? error.message : 'Unknown content error';
    }
  }
}
