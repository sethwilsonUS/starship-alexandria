const footstepBank = (surface: string) => [1, 2, 3, 4].map((take) => `footstep-${surface}-${take}`);

export const ASSET_KEYS = {
  /** Compatibility alias for the original scriptorium/library atlas. */
  tileset: 'tileset',
  tilesets: {
    scriptorium: 'tileset',
    cathedral: 'tileset-cathedral',
    university: 'tileset-university',
    gardens: 'tileset-gardens',
  },
  sprites: {
    player: 'player',
    npc: 'npc',
    book: 'book-pickup',
    journal: 'journal-pickup',
    map: 'map-pickup',
    transporter: 'transporter-pad',
    vault: 'vault',
    bookshelfProp: 'bookshelf-prop',
    paperDebrisProp: 'paper-debris-prop',
    shipTerminalProp: 'ship-terminal-prop',
  },
  audio: {
    footsteps: {
      stone: footstepBank('stone'),
      wood: footstepBank('wood'),
      dirt: footstepBank('dirt'),
      grass: footstepBank('grass'),
      sand: footstepBank('sand'),
      water: footstepBank('water'),
    },
    cues: {
      pageTurn: ['page-turn-1', 'page-turn-2'],
      bookOpen: 'book-open',
      vaultOpen: 'vault-open',
      vaultLocked: 'vault-locked',
      uiConfirm: 'ui-confirm',
      uiSelect: 'ui-select',
      uiClose: 'ui-close',
      transporter: 'transporter',
    },
    ambience: {
      ship: 'ship-engine',
      ruins: 'ambience-ruins',
      gardens: 'ambience-gardens',
      byTheme: {
        scriptorium: 'ambience-ruins',
        cathedral: 'ambience-ruins',
        university: 'ambience-ruins',
        gardens: 'ambience-gardens',
        harbor: 'ambience-harbor',
        theatre: 'ambience-theatre',
        observatory: 'ambience-observatory',
        caravan: 'ambience-caravan',
        school: 'ambience-school',
        library: 'ambience-library',
        rec: 'ambience-rec',
        depot: 'ambience-depot',
      },
    },
    music: {
      ship: 'music-ship',
    },
  },
} as const;

export const THEME_TILESET_KEYS = ASSET_KEYS.tilesets;

export interface ImageAsset {
  key: string;
  path: string;
}

export interface AudioAsset {
  key: string;
  paths: readonly [ogg: string, mp3: string];
  /** Playback checks for the clip and can proceed silently if loading fails. */
  optional?: boolean;
}

export interface FontAsset {
  family: 'Atkinson Hyperlegible' | 'Literata';
  path: string;
  weight: string;
}

export const IMAGE_ASSETS: ImageAsset[] = [
  { key: ASSET_KEYS.tilesets.scriptorium, path: '/game-assets/tiles/scriptorium-tiles.png' },
  { key: ASSET_KEYS.tilesets.cathedral, path: '/game-assets/tiles/cathedral-tiles.png' },
  { key: ASSET_KEYS.tilesets.university, path: '/game-assets/tiles/university-tiles.png' },
  { key: ASSET_KEYS.tilesets.gardens, path: '/game-assets/tiles/gardens-tiles.png' },
  { key: ASSET_KEYS.sprites.player, path: '/game-assets/sprites/player.png' },
  { key: ASSET_KEYS.sprites.npc, path: '/game-assets/sprites/npc.png' },
  { key: ASSET_KEYS.sprites.book, path: '/game-assets/sprites/book-pickup.png' },
  { key: ASSET_KEYS.sprites.journal, path: '/game-assets/sprites/journal-pickup.png' },
  { key: ASSET_KEYS.sprites.map, path: '/game-assets/sprites/map-pickup.png' },
  { key: ASSET_KEYS.sprites.transporter, path: '/game-assets/sprites/transporter-pad.png' },
  { key: ASSET_KEYS.sprites.vault, path: '/game-assets/sprites/vault.png' },
  { key: ASSET_KEYS.sprites.bookshelfProp, path: '/game-assets/sprites/bookshelf-prop.png' },
  { key: ASSET_KEYS.sprites.paperDebrisProp, path: '/game-assets/sprites/paper-debris-prop.png' },
  { key: ASSET_KEYS.sprites.shipTerminalProp, path: '/game-assets/sprites/ship-terminal-prop.png' },
];

const pairedAudio = (key: string, folder: 'footsteps' | 'cues' | 'ambience' | 'music', file: string): AudioAsset => ({
  key,
  paths: [`/game-assets/audio/${folder}/${file}.ogg`, `/game-assets/audio/${folder}/${file}.mp3`],
});

export const AUDIO_ASSETS: AudioAsset[] = [
  ...Object.values(ASSET_KEYS.audio.footsteps).flatMap((bank) =>
    bank.map((key) => pairedAudio(key, 'footsteps', key)),
  ),
  pairedAudio(ASSET_KEYS.audio.cues.pageTurn[0], 'cues', 'page-turn-1'),
  pairedAudio(ASSET_KEYS.audio.cues.pageTurn[1], 'cues', 'page-turn-2'),
  pairedAudio(ASSET_KEYS.audio.cues.bookOpen, 'cues', 'book-open'),
  {
    key: ASSET_KEYS.audio.cues.vaultOpen,
    paths: ['/lamplight/locks/open.ogg', '/lamplight/locks/open.mp3'],
    optional: true,
  },
  {
    key: ASSET_KEYS.audio.cues.vaultLocked,
    paths: ['/lamplight/locks/locked.ogg', '/lamplight/locks/locked.mp3'],
    optional: true,
  },
  pairedAudio(ASSET_KEYS.audio.cues.uiConfirm, 'cues', 'ui-confirm'),
  pairedAudio(ASSET_KEYS.audio.cues.uiSelect, 'cues', 'ui-select'),
  pairedAudio(ASSET_KEYS.audio.cues.uiClose, 'cues', 'ui-close'),
  pairedAudio(ASSET_KEYS.audio.cues.transporter, 'cues', 'transporter'),
  pairedAudio(ASSET_KEYS.audio.ambience.ship, 'ambience', 'ship-engine'),
  pairedAudio(ASSET_KEYS.audio.music.ship, 'music', 'music-ship'),
  pairedAudio(ASSET_KEYS.audio.ambience.ruins, 'ambience', 'ambience-ruins'),
  pairedAudio(ASSET_KEYS.audio.ambience.gardens, 'ambience', 'ambience-gardens'),
  ...(['harbor', 'theatre', 'observatory', 'caravan', 'school', 'library', 'rec', 'depot'] as const).map((id): AudioAsset => ({
    key: ASSET_KEYS.audio.ambience.byTheme[id],
    paths: [`/lamplight/ambience/${id}.ogg`, `/lamplight/ambience/${id}.mp3`],
  })),
];

export const FONT_ASSETS: FontAsset[] = [
  {
    family: 'Atkinson Hyperlegible',
    path: '/fonts/atkinson-hyperlegible/AtkinsonHyperlegible-Regular.woff2',
    weight: '400',
  },
  {
    family: 'Atkinson Hyperlegible',
    path: '/fonts/atkinson-hyperlegible/AtkinsonHyperlegible-Bold.woff2',
    weight: '700',
  },
  {
    family: 'Literata',
    path: '/fonts/literata/Literata-Latin-Variable.woff2',
    weight: '200 900',
  },
];

// East Branch is the first suggested trip. Keep its ambience ready with the
// ship, and fetch the other soundscapes only on their first actual visit.
const laterAmbience = new Set<string>(Object.values(ASSET_KEYS.audio.ambience.byTheme));
laterAmbience.delete(ASSET_KEYS.audio.ambience.byTheme.library);

export function preloadSiteAmbience(scene: Phaser.Scene, theme: keyof typeof ASSET_KEYS.audio.ambience.byTheme): void {
  const key = ASSET_KEYS.audio.ambience.byTheme[theme];
  if (scene.cache.audio.exists(key)) return;
  const clip = AUDIO_ASSETS.find((asset) => asset.key === key);
  if (clip) scene.load.audio(key, [...clip.paths], undefined, { responseType: 'arraybuffer', timeout: 2500 });
}

export function preloadGameAssets(scene: Phaser.Scene): void {
  for (const asset of IMAGE_ASSETS) scene.load.image(asset.key, asset.path);
  for (const asset of AUDIO_ASSETS) {
    if (!laterAmbience.has(asset.key)) scene.load.audio(asset.key, [...asset.paths]);
  }
}
