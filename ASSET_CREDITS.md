# Asset credits and provenance

Starship Alexandria's code is MIT-licensed. Runtime art and audio are either
CC0 1.0 or project-original. Bundled fonts use the SIL Open Font
License 1.1. Attribution is recorded even when CC0 does not require it.

The game loads its media locally. The [game assets manifest](public/game-assets/manifest.json)
records the original pixel assets and sounds. The Lamplight artwork has its own
inventories and build recipes below.

## Lamplight artwork

The project MIT license covers the original character drawings, models,
illustrations and rendering code. The game uses the finished files in
[`public/lamplight/`](public/lamplight/). No art tools are required to play.

| Artwork | Source and reproduction | Runtime inventory |
| --- | --- | --- |
| Archivist, six crew members and twenty-four survivors | [Vector drawings, sprite sheets and portraits](scripts/lamplight-cast/README.md) | [Cast](public/lamplight/cast/manifest.json) |
| Archive dome, glass passage entrance, bindings and Earth through the window | [Blender and procedural illustrations](scripts/lamplight-ship/README.md) | [Ship](public/lamplight/ship/manifest.json) and [high-resolution decks](public/graphics/deck/) |
| Glass passage and passing colony ships | [Blender room and hull models](scripts/lamplight-ship/PASSAGE.md) | [Glass passage](public/lamplight/passage/manifest.json) and [high-resolution views](public/graphics/passage/) |
| Lending dome and both request board finishes | [Blender sets and inserts](scripts/lamplight-ship/INTERIORS.md) | [Lending dome](public/lamplight/lending/manifest.json) and [high-resolution view](public/graphics/lending/) |
| Nessa’s pantry, night shift griddle and serving counter | [Blender sets and inserts](scripts/lamplight-ship/INTERIORS.md) | [Pantry](public/lamplight/pantry/manifest.json) and [high-resolution view](public/graphics/pantry/) |
| Otis’s fitting bench, charms and empty racks | [Blender sets and inserts](scripts/lamplight-ship/INTERIORS.md) | [Armory](public/lamplight/armory/manifest.json) and [high-resolution view](public/graphics/armory/) |
| Red’s workshop, repaired book cart and paw switch | [Blender sets and inserts](scripts/lamplight-ship/INTERIORS.md) | [Workshop](public/lamplight/workshop/manifest.json) and [high-resolution view](public/graphics/workshop/) |
| Bridge, register and fleet window | [Blender sets and inserts](scripts/lamplight-ship/INTERIORS.md) | [Bridge](public/lamplight/bridge/manifest.json) and [high-resolution view](public/graphics/bridge/) |
| Ruins, furnishings and vegetation | [Blender materials and normal maps](scripts/lamplight-ruins/README.md) | [Ruins](public/lamplight/ruins/manifest.json) |
| Destination paintings, Haven, clues, vaults and pickups | [Vector drawings and seeded details](scripts/lamplight-objects/README.md) | [Objects](public/lamplight/objects/manifest.json) |
| *Keep That Light On* opening and captions | [Blender, orbital renderer, recorded gameplay and sound edit](scripts/lamplight-film/README.md) | [Film](public/lamplight/film/manifest.json) |

The [production ledger](docs/RENDER_LEDGER.md) records the Cycles benchmark, GPU passes, discarded renders and render timings. The game loads one 720p file when a player begins for the first time or chooses to watch the opening. The [descriptive transcript](scripts/lamplight-film/Transcript.md) covers the game opening and the original trailer.

Oxford’s Radcliffe Camera inspired the ribbed dome of the Overgrown Athenaeum.
Each of the 32 [bookplates](public/lamplight/plates/) is an original SVG keyed by the work ID in [books.yaml](public/content/books.yaml). Run `node scripts/lamplight-books/bookplates.mjs` from the repository root to regenerate the 22 additional illustrations. The ten earlier drawings remain in place. The reading view keeps the passage, editorial notes and edition links in HTML.

The [keepsakes](public/lamplight/keepsakes/) and [ship emblem](public/lamplight/emblem.svg)
are original SVGs. The [artifact catalog](public/content/artifacts.yaml) supplies
the keepsakes’ names, descriptions and inscriptions.

The [orbital renderer](scripts/lamplight-orbit/README.md) builds the title scene
from an original ship model and a procedural Earth with imagined coastlines.
To reproduce the cover, render `hero-4k.png` in `scripts/lamplight-orbit/` as
instructed there. Then run this command at the repository root after `npm ci`.

```sh
node -e "require('sharp')('scripts/lamplight-orbit/hero-4k.png').webp({quality:93,effort:4}).toFile('public/lamplight/dawn.webp')"
```

The reference 3840×2160 WebP has SHA-256
`461442d3c8cfea7c7977802f5f2c335096ceaa9011c001a6c263afcd0c904ac0`.
GPU and encoder versions can affect the rendered bytes.

## Pixel art

The original four theme atlases and several silhouettes use selected cells
from these Kenney CC0 packs.

- [Roguelike/RPG Pack](https://www.kenney.nl/assets/roguelike-rpg-pack)
- [Roguelike Caves & Dungeons](https://www.kenney.nl/assets/roguelike-caves-dungeons)
- [Roguelike Modern City](https://www.kenney.nl/assets/roguelike-modern-city)
- [RPG Urban Pack](https://www.kenney.nl/assets/rpg-urban-pack)
- [Tiny Dungeon](https://www.kenney.nl/assets/tiny-dungeon)

Source cells are composed into a shared nine-role semantic grid, flattened
where a terrain role must be opaque, and scaled from 16px to 32px using
nearest-neighbor sampling. Book, journal, map, transporter, loose-paper,
and terminal icons are project-original 16px integer-grid drawings generated by
the importer.

No Sketchfab thumbnails, photographs, Poly Haven textures, or remote runtime
images are included.

## Concept key art

`public/images/starship-alexandria-key-art.png` was generated with OpenAI image
generation through Codex on 2026-07-21. The selected “Celestial Acropolis”
composition supplies `public/images/og.png`. Run `npm run generate:social-preview`
to reproduce its 1200×630 social crop. Collision, navigation and tile behavior
come from the expedition generator. `public/images/manifest.json` records the
generation prompt, dimensions, transformation, SHA-256 hashes, and visible AI
disclosure.

## Audio

The cast uses synthetic ElevenLabs v3 performances. Lily’s first greeting as Martha and the opening transmission use the same takes as the film *Keep That Light On*. George narrates the transmission, Laura calls from the reading room as Nell, and Chris replies from Alexandria. Daniel describes the descent and landing. The opening also features the original score *The Call*. George also performs the How to Play briefing, navigation and epilogue.

Aboard ship, Chris returns from the radio exchange as Felix Moss, the archive keeper (37 conversation lines and 32 shelf notes). Evelyn plays Kit Finch, the bookbinder. Janet plays Captain Venn over the intercom and in person on the Bridge. Kelli LaShae plays Nessa Pike, the cook. Brett plays Otis Hale, the armorer. Sigma Centauri voices Red, the maintenance robot. See the [literary sources for Felix’s dialogue](docs/ARCHIVE_NOTES.md) and the [local recordings](public/audio/voices/manifest.json).

| Recovery site | First survivor | Second survivor |
| --- | --- | --- |
| Ruined Scriptorium | Martha Penrose · Lily | Eli Ward · Charlie |
| Cathedral of the Last Canticle | Imani Vale · Sarah | Brother Anselm · Bill |
| Shattered Collegium | Cora Bell · Jessica | Dr. Rowan Reyes · Daniel |
| Overgrown Athenaeum | Noor Sen · Matilda | Theo Moss · Roger |
| Drowned Quay | Nell Byrne · Laura | Tomás Flores · Brian |
| Last Opera House | Beatrice Okafor · Alice | Lucien Tran · Will |
| Aurora Observatory | Dr. Yuna Park · Bella | Ivo Kovač · Callum |
| House of Caravans | Zahra Haddad · River | Samir Darzi · Eric |
| Maple Street Middle School | Dot Price · Tess | Luis Vega · Darian |
| East Branch Public Library | June Kim · Maisie | Walter Hill · Wyatt |
| Riverside Rec Center | Denise Brooks · Zoe | Ravi Shah · Dev |
| Union Station | Pearl Harris · Sloane | Benji Cruz · Victor |

Eleven readers perform the 155 excerpts. The [reading cast](docs/READING_CAST.md) lists their assignments and acting notes. The [story script](scripts/lib/story-lines.mjs) assigns the journals, including the entries in the damaged diary read by Sarah. The [navigation script](scripts/lib/navigation-lines.mjs) supplies the reusable names, directions and quantities. All performances use ElevenLabs v3.

The [voice manifest](public/audio/voices/manifest.json) records the model, voice, text hash and file provenance. The [music generator](scripts/generate-music.mjs) creates the ship’s ambient score.

The [ambience generator](scripts/lamplight-ambience/bake.py) synthesizes eight original 24-second loops. Listen for a buoy bell, a resonating string in the orchestra pit, mountain wind and brass chimes in the guest hall. The school bell carries down the hall, pages turn at the branch, a basketball bounces in the gym and a train whistle sounds in the rain. [Haven’s purr](src/game/lamplight/havenPurr.ts) is synthesized separately. On Web Audio it pans across the library, fades with distance and ducks under speech. To rebuild the [OGG and MP3 pairs](public/lamplight/ambience/), run `python3 scripts/lamplight-ambience/bake.py` with NumPy and FFmpeg on the path. The reference build used NumPy 2.5.5 and FFmpeg 9.0.2 with `libvorbis` and `libmp3lame`.

Haven’s [little trill](public/lamplight/haven/meow.ogg) during the second stroke comes from Joseph Sardin’s [Meow Cat #10](https://bigsoundbank.com/meow-cat-10-s1898.html) on BigSoundBank, released under [CC0](https://creativecommons.org/publicdomain/zero/1.0/). The game and trailer share a shortened, pitch-adjusted take with the low rumble filtered out.

Kenney's CC0 [Interface Sounds](https://www.kenney.nl/assets/interface-sounds),
[Sci-fi Sounds](https://www.kenney.nl/assets/sci-fi-sounds), and
[RPG Audio](https://www.kenney.nl/assets/rpg-audio) provide interface,
transporter, ship-engine and book cues. The legacy vault sample remains in the imported library.

The [ship Foley](scripts/lamplight-ship/foley.py) uses original synthesized wood, glass, brass, crockery, paper, cloth and radio noise. Each room adds one quiet sound to the ship’s continuous hum. Kit’s stitching joins the wren in the archive once she gets her thimble back. Run `python3 scripts/lamplight-ship/foley.py` to rebuild the [eight OGG and MP3 pairs and their inventory](public/lamplight/ship-sounds/manifest.json). The reference build uses NumPy 2.5.5 and FFmpeg 9.0.2 with libvorbis and libmp3lame. Set `FFMPEG` for a non-default binary.

The [vault Foley](scripts/lamplight-locks/foley.py) uses original synthesized metal impacts, filtered noise and damped resonances. A locked handle stops with a thud. Four clicks and a sliding bolt accompany a successful combination, following the Scriptorium dialogue. Both the game and trailer use these cues. Run `python3 scripts/lamplight-locks/foley.py` with NumPy 2.5.5 and FFmpeg 9.0.2 including libvorbis and libmp3lame. Set `FFMPEG` for a non-default binary. After listening, update the [vault inventory](public/lamplight/locks/manifest.json) with `node --experimental-strip-types scripts/lamplight-locks/verify.mjs --write`.

The following CC0 OpenGameArt works are imported from Beowulf's normalized
OGG/MP3 library:

- Fantozzi / qubodup,
  [Fantozzi's Footsteps](https://opengameart.org/content/fantozzis-footsteps-grasssand-stone)
  — stone and sand steps.
- TinyWorlds, from public-domain pdsounds recordings,
  [Different steps on wood, stone, leaves, gravel and mud](https://opengameart.org/node/5701)
  — dirt and leaf steps.
- Peludo,
  [Water Splash and sand footsteps](https://opengameart.org/content/water-splash-and-sand-footsteps)
  — shallow-water steps.
- HaelDB,
  [Footsteps Leather, Cloth, Armor](https://opengameart.org/content/footsteps-leather-cloth-armor)
  — equipment movement; the available CC0 license is selected.
- Voltiment555,
  [Book Flip Sounds](https://opengameart.org/content/book-flip-sounds)
  — page turns.
- Spring Spring,
  [Birds and Wind](https://opengameart.org/content/birds-and-wind-ambient-birds-wind-and-synth)
  — the ruins ambience; the source page credits its public-domain bird recordings.
- jasinski / qubodup,
  [Beach Ocean Waves](https://opengameart.org/content/beach-ocean-waves)
  — the garden ambience, looped with Beowulf's 600 ms end-to-start crossfade.

The [footstep mixer](scripts/lib/footstep-mixes.mjs) trims and layers the
pinned stone, sand, gravel, leaf, leather and shallow-water recordings above.
It adds a synthesized board resonance for wood. The importer builds four
variations each for stone, wood, dirt, grass, sand and water. The original
recordings remain available for the mix and the trailer.

Each game sound cue ships as an OGG/MP3 pair. The Kenney MP3 fallbacks are
deterministically transcoded from pinned OGG inputs with metadata removed.

## Fonts

- [Atkinson Hyperlegible](https://github.com/googlefonts/atkinson-hyperlegible),
  copyright Braille Institute of America, SIL OFL 1.1. Regular and Bold are
  bundled for interface text.
- [Literata](https://github.com/googlefonts/literata), copyright the Literata
  Project Authors / TypeTogether, SIL OFL 1.1. The Latin variable font is
  bundled for reading views.

The complete OFL texts are committed next to the font files in `public/fonts/`.

## Refreshing assets

For imported assets, run `npm run import-external-assets` with pinned local
Kenney and Beowulf source collections. The importer rejects unexpected hashes.
For Lamplight art, follow the matching recipe above. Run `npm run validate-assets`
to check the original and Lamplight inventories. Review visual changes before
committing the outputs and their manifests together.

## The Fifth Light

The [production notes and build recipes](scripts/fifth/README.md) cover the shore, schoolhouse, choir screen, print, opera, keepsakes, bookplates and film in the [media inventory](public/fifth/manifest.json). Original drawings, Blender scenes, geometry, shaders, sound synthesis and motion are project work under the repository license. Kit and Felix use the expanded [cast sheets](public/lamplight/cast/manifest.json). The three reader illustrations incorporate the existing project bookplates. The book text, editions and spoken performances are unchanged by this pass.

The Quay [waterline map](scripts/fifth-quay/waterline.mjs) comes from the project's original foreground render. The accompanying [water sounds](src/game/audio/lapping.ts) use original real-time synthesis of turbulence and bubbles.

The lunar relief uses the 16-pixel-per-degree unsigned elevation map from the [NASA Scientific Visualization Studio CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/), credit NASA's Scientific Visualization Studio and the Lunar Reconnaissance Orbiter science team. LOLA elevation data come from NASA Goddard Space Flight Center. The photographic grain, shading, rays, tonal treatment and Alexandria transit are original. The [enlarger](scripts/fifth/plate.mjs) pins the data file and its SHA-256. No lunar color photograph is bundled.

[Red silk](scripts/fifth-film/README.md) uses the existing CC0 page turn from [Voltiment555, Book Flip Sounds](https://opengameart.org/content/book-flip-sounds). The remaining Foley, performances in the illustrations and cut are original. The film has an English caption track and a described still sequence.
