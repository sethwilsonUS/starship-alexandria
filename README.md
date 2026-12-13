# Starship Alexandria

[![CI](https://github.com/sethwilsonUS/starship-alexandria/actions/workflows/ci.yml/badge.svg)](https://github.com/sethwilsonUS/starship-alexandria/actions/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=next.js&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![Phaser 4](https://img.shields.io/badge/Phaser-4-8B5CF6)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
[![License: MIT](https://img.shields.io/badge/Code-MIT-22c55e)](LICENSE)

A quiet, keyboard-first roguelike about recovering lost literature from the ruins of Earth.

Most of humanity made it to the colony. Earth's libraries are still down there. As archivist of the colony's library ship *Alexandria*, you beam down to save what you can. Meet the people still tending the stacks, follow their clues and bring the books home. Explore at your own pace, free of combat, death and timers.

[Play the live demo](https://starship-alexandria.vercel.app)

![Sunrise touches the hull of Alexandria above a blue Earth. Light spills from the library ship’s twin domes.](public/lamplight/dawn.webp)

*The [orbital renderer](scripts/lamplight-orbit/README.md) builds this view from the ship’s 3D model and a procedural Earth.*

## Screenshots

| Aboard the Alexandria | On the surface |
| --- | --- |
| ![The walkable library deck, with a reading desk on the left, bookcases in the middle and the transporter pad on the right.](docs/images/ship-deck.png) | ![The archivist’s lantern lights the Ruined Scriptorium. The room fades into darkness beyond the light.](docs/images/surface-scriptorium.png) |

## What is in the game

- Four illustrated destinations with distinct layouts, architecture, survivors and vault stories. A cel-shaded archivist carries a swaying lantern through the ruins.
- Twenty-two sourced excerpts across ten public-domain works, including *Paradise Lost*, *The Canterbury Tales*, *The Faerie Queene*, *Frankenstein*, *A Vindication of the Rights of Woman*, and Frederick Douglass's *Narrative*.
- Each work has an illustrated bookplate. In the reader, use A− and A+ to set the text size from 100% to 200%. At high browser zoom the illustration moves above the text.
- A seed fixes the layout for each destination. With the same catalog and collection, it also reproduces the placements, clue and reward. Check the seed in Options or on the area map.
- Recover each site's map to preview routes, hear distances and walk to landmarks or back to the transporter. Survivors and vaults stay hidden on the map until you discover them.
- Each destination holds two keepsakes. Open its vault on separate visits to find both alongside the usual rewards. The Curiosities tab shows where you found each one.
- Walk among the shelves aboard *Alexandria*. Each recovered fragment fills a space on the shelf. Search by title, author or fragment label and filter for works with missing pieces.
- Eight survivors with recorded greetings, dialogue that responds to the vault clue, an archivist's note for every recovered work and a replayable epilogue once all fragments are home.
- Accessible HTML for first-run instructions, persistent options, dialogue, reading, maps, and mission selection around a focused Phaser game region.
- A reusable How to Play guide with deterministic prerecorded narration, plus sound-effects, ambience, music, volume, and motion preferences available from both ship and surface. Audio never starts without the player's gesture.
- Visible game-event announcements and a textual map equivalent for information that would otherwise exist only on the canvas.
- A small versioned local save that preserves progress and preferences while safely returning every reload to the ship.

## Destinations

| Destination | Topology | Notable spaces | Vault thread |
| --- | --- | --- | --- |
| The Ruined Scriptorium | rot.js Digger rooms and corridors | chained stacks, reading room, refectory, manuscript workshop | catalog card and archive safe |
| Cathedral of the Last Canticle | custom ruined cross-plan | nave, transepts, chapels, cloister, crypt | annotated hymnal and reliquary |
| The Shattered Collegium | academic rooms around a courtyard loop | lecture hall, laboratory, dormitory, special collections | registrar memo and lockbox |
| The Overgrown Athenaeum | cellular clearings connected by paths | conservatory, sculpture garden, flooded pavilion, seed bank | greenhouse log and seed cache |

“Surprise me” avoids sending you straight back to the last site.

## Controls

The game supports desktop keyboard and mouse play. Focus the game controls to use these shortcuts. Buttons, search fields and other browser controls keep their usual behavior.

| Key | Action |
| --- | --- |
| Arrow keys or `W` `A` `S` `D` | Walk on deck or on Earth. Tap for one tile on Earth or hold to keep walking. |
| `E` on deck | Use the nearby reading desk, shelves or transporter |
| `L` on deck | Open the library from anywhere on deck |
| `Space` or `Enter` on deck | Choose a destination. Use the arrows to move between destination cards. |
| `E`, `Space` or `Enter` on Earth | Stand on a pickup or pad, or next to a survivor or vault, and interact |
| `Space` or `Enter` in dialogue | Advance the conversation. Press the indicated letter to make a choice. |
| `M` on Earth | Open or close the area map once you have found it |
| Arrows, then `Enter` on the map | Preview a route and walk to the selected place |
| `I` on Earth | Hear or read a status summary |
| `?` | Open How to Play during normal play |
| `O` | Open Options during normal play |
| `Escape` | Stop a guided walk or close the active overlay |
| `Tab` / `Shift`+`Tab` | Move through HTML controls and dialog actions |

With a mouse, click a deck station to walk over and use it. On Earth, click explored floor or a visible object to walk there. Click the action prompt to interact.

## Run locally

Use Node.js 22 (the exact version is in [`.nvmrc`](.nvmrc)) and npm.

```bash
git clone https://github.com/sethwilsonUS/starship-alexandria.git
cd starship-alexandria
nvm use
npm ci
npm run dev
```

Open [http://localhost:8080](http://localhost:8080).

### Useful commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Next.js development server on port 8080 |
| `npm run check` | Run content/assets validation, lint, typecheck, tests, and a production build |
| `npm test` | Run the Vitest unit and integration suite once |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run test:e2e` | Run the Playwright browser suite |
| `npm run test:e2e:update` | Intentionally refresh Playwright visual baselines |
| `npm run generate:social-preview` | Rebuild the 1200×630 social card from the original concept art |
| `npm run generate-voices:how-to-play` | Regenerate the committed How to Play narration with OpenAI TTS |
| `npm run smoke` | Run the representative browser smoke journey |
| `npm run lint` | Check source files with ESLint |
| `npm run typecheck` | Run strict TypeScript checks without emitting files |
| `npm run validate-content` | Validate YAML, text paths, metadata, theme references, and catalog invariants |
| `npm run validate-assets` | Verify local runtime assets, hashes, formats, dimensions, and licenses |
| `npm run build` | Validate content and create a production Next.js build |
| `npm run refresh-assets` | Rebuild the original pixel art and audio from pinned sources |

Run `npm run check` to validate the checkout. The local art is ready to play. [Asset credits and build instructions](ASSET_CREDITS.md) explain how to reproduce individual illustrations, the deck and the ruins.

To smoke-test a deployed build, set `PLAYWRIGHT_BASE_URL` before `npm run smoke`.
Protected Vercel previews are supported through either
`VERCEL_AUTOMATION_BYPASS_SECRET` or a short-lived `VERCEL_OIDC_TOKEN`. Keep
both credentials out of the repository.

## How it is built

Starship Alexandria uses Next.js 16 and React 19 for the application shell, Phaser 4 for a 1440×864 game world, Zustand 5 for state and rot.js for selected layouts. A synchronous TypeScript generator describes the terrain, rooms and landmarks independently of the renderer.

- React owns documents, dialogs, focus, tabs, reading, settings, and screen-reader-facing equivalents.
- Phaser owns world rendering, visibility, collision presentation, movement effects, and spatial sound.
- Zustand owns durable progression and transient UI/game state.
- The typed event bridge carries commands and events between React and Phaser.

See [Architecture](docs/ARCHITECTURE.md) for the generator contract, state boundaries, save model, and test strategy.

## Repository map

```text
public/
├── audio/voices/            # Committed prerecorded narration and disclosure manifest
├── content/                 # Sole source for narrative data and excerpt text
├── game-assets/             # Original pixel assets, audio, and provenance manifest
├── lamplight/               # Deck, ruins, cast, destinations, pickups, and keepsakes
└── fonts/                   # Self-hosted OFL interface and reading fonts
src/
├── app/                     # Next.js App Router entry points and metadata
├── components/              # Accessible React overlays and game shell
├── game/
│   ├── expeditions/         # Pure theme registry, layouts, RNG, generator, and adapter
│   ├── lamplight/           # Scene artwork, character animation, lighting, and transport
│   ├── player/              # Movement, interaction, and walking routes
│   ├── scenes/              # Phaser boot, ship, and expedition scenes
│   ├── systems/             # FOV, movement, placement, effects, and announcements
│   └── EventBridge.ts       # Typed React ↔ Phaser boundary
├── store/                   # Zustand state and save-v7 migration
├── data/                    # Typed catalog adapters
├── types/                   # Shared application/content contracts
└── utils/                   # Content loading, narration, and focused helpers
scripts/                     # Content and asset maintenance tools
docs/                        # Architecture and authoring guides
```

## Authoring and contribution guides

- [Architecture](docs/ARCHITECTURE.md)
- [Content authoring](docs/CONTENT_AUTHORING.md)
- [Destination theme authoring](docs/THEME_AUTHORING.md)
- [Contributing](CONTRIBUTING.md)
- [Asset credits and licenses](ASSET_CREDITS.md)
- [Runtime asset provenance](public/game-assets/README.md)

`public/content/` holds the game catalogs, dialogue data and excerpts. The legacy root `content/` tree is intentionally rejected by validation so the browser, tests, and editing docs cannot silently drift apart.

## Literature, media, and licenses

The [MIT License](LICENSE) covers project code. Each bundled literary work has its own Project Gutenberg eBook number, edition, source URL, location and “Public domain in the USA” notice in [`public/content/books.yaml`](public/content/books.yaml).

The game loads art and sound locally. [Asset credits](ASSET_CREDITS.md) cover the original Lamplight artwork and the CC0 assets from Kenney and OpenGameArt contributors. Atkinson Hyperlegible and Literata are self-hosted under the SIL Open Font License. The license files ship beside the fonts.

How to Play includes an OpenAI-generated `marin` recording of the core guide. The opening radio exchange and extra library and mouse tips appear as text. Each survivor's first greeting uses a recorded OpenAI voice. The visible AI disclosure and model, voice, and text hash for every recording live with the local files in [`public/audio/voices/manifest.json`](public/audio/voices/manifest.json). Dynamic room, status, templated dialogue, and reading narration may still use browser speech synthesis because those combinations are generated at runtime. Essential information always remains available as visible text. The ship's ambient score comes from [`scripts/generate-music.mjs`](scripts/generate-music.mjs). The [game assets manifest](public/game-assets/manifest.json) records its provenance.
