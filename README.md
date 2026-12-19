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

The first time you choose **Begin recovery mission**, a 24-second film introduces the call from Earth. It has audio description, captions and a still image option that follows reduced motion. Choose **Skip film** or press `Esc` to go straight to the deck. **Resume** takes you directly aboard. You can replay the film from the title screen. [Read the scene descriptions and dialogue](scripts/lamplight-film/Transcript.md).

Watch the full **2:04 trailer** from the title screen or the phone preview. It has audio description, English captions and a seek bar. On a phone, you can also copy the game link for later. Playing requires a keyboard or mouse.

Your collection stays in the browser where you play. The live game uses Vercel Web Analytics to count anonymous milestones such as first recoveries. The game sends no save contents, player IDs or accessibility preferences.

![Sunrise touches the hull of Alexandria above a blue Earth. Light spills from the library ship’s twin domes.](public/lamplight/dawn.webp)

*The [orbital renderer](scripts/lamplight-orbit/README.md) builds this view from the ship’s 3D model and a procedural Earth.*

## Screenshots

| Aboard the Alexandria | On the surface |
| --- | --- |
| ![A clockwork wren perches above the shelves at sunrise. Kit and Felix work on either side. The glass passage opens on the left, across the floor from the transporter.](docs/images/ship-deck.png) | ![The archivist’s lantern lights the Ruined Scriptorium. The room fades into darkness beyond the light.](docs/images/surface-scriptorium.png) |

## What is in the game

- Twelve destinations with distinct layouts, architecture and soundscapes. Look for loose proofs beside the press, a collapsed stage fan in the opera house and a tiny solar system in a school locker. On a quiet stretch, watch the [rain and shadows](scripts/lamplight-ruins/NOCTURNE.md) move.
- On Earth, the archivist holds a recovered page close, raises his lantern at a vault and lifts the last page of an expedition in salute. Each gesture plays through. The camera moves in briefly on the final salute. Reduced motion keeps the camera still and holds one drawing.
- 155 excerpts from 32 works in the US public domain, including *The Canterbury Tales*, *Frankenstein*, *The Odyssey*, *Gitanjali*, *The Souls of Black Folk* and *The Wind in the Willows*. Each passage has an edition and a source link.
- Each work has an illustrated bookplate. In the reader, use A− and A+ to set the text size from 100% to 200%. At high browser zoom the illustration moves above the text.
- A seed fixes the layout for each destination. With the same catalog and collection, it also reproduces the placements and any vault clue and reward. Check the seed in Options or on the area map.
- Recover each site's map to preview routes, hear distances and walk to landmarks or back to the transporter. Survivors and vaults stay hidden on the map until you discover them.
- The Scriptorium, Cathedral, Collegium and Athenaeum each hold two keepsakes. Open the same vault on separate visits to recover both. The Curiosities tab shows where you found each one.
- [Explore seven rooms](docs/SHIP_EXPANSION.md) before your first expedition. Take a moment at the passage window. If you find something you can’t identify, Red has a good eye for small repairs.
- Visit Nessa Pike in the pantry to pack a meal and Otis Hale in the armory to fit a charm. Neither gets used up on Earth. The lending dome’s folding table lets you try two finishes for a future request board.
- Meet Kit Finch, the bookbinder, and Felix Moss, the keeper of the archive. Felix is the voice who answered the call from Earth. Select a work you’ve brought home and choose **Ask Felix about this book**. Choose **Play archivist’s note** to hear him read what’s pencilled on the shelf. His [desk notes](docs/ARCHIVE_NOTES.md) cover all 32 titles.
- Take the lift to the Bridge to meet Captain Venn, browse her log or watch the colony fleet. Her briefings change as you fill the shelves. After five minutes elsewhere aboard she may have a word over the intercom. She waits for a break in your reading or conversation. Her announcements have captions and a separate switch under **Options**.
- Walk among the shelves aboard *Alexandria*. Each recovered fragment fills a space on the shelf. After 21 bindings, the next fragment starts a new shelf. Use the shelf selector to revisit earlier finds or search by title, author or fragment label.
- The archivist stows his lantern on board. Every three fragments the deck changes light, cycling through sunrise, day, sunset and night. The reading room grows a hanging garden, two towers of books and a rose window. A tiny clockwork wren stirs over the shelves. Watch for a telescope passing between the domes. The [library guide](scripts/lamplight-ship/README.md) lists the milestones.
- Twenty-four survivors remember your visits. Every recovered work has an archivist’s note. Bring all the fragments home to unlock a replayable epilogue.
- Accessible HTML for first-run instructions, persistent options, dialogue, reading, maps, and mission selection around a focused Phaser game region.
- A reusable How to Play guide with deterministic prerecorded narration, plus sound-effects, ambience, music, volume, and motion preferences available from both ship and surface. Audio never starts without the player's gesture.
- Visible game-event announcements and a textual map equivalent for information that would otherwise exist only on the canvas.
- Resume at the last stop you reached aboard ship. Reloading during an Earth trip brings you back to the archive floor with recovered pages and shipboard choices intact.

## Destinations

The transporter shows two pages of six sites. Each card tells you how many new fragments you can recover on this trip, including any unread vault excerpt. The count can change when you reopen the transporter.

Use **Next** or **Previous** to turn the page, or press `Page Down` or `Page Up`. Arrow keys move between sites. Press `Enter` to beam down or open **Field notes** for the terrain, hazards and recovery objective.

Both pages mix four sites with vaults and two with loose pages only. At the school, public library, rec center and station, all the pages are out in the open. The books a place once held turn up there more often. Look for *Treasure Island* at the school or a Sherlock Holmes mystery at the branch.

| Destination | Where the books came from | What to look for |
| --- | --- | --- |
| East Branch Public Library | Readers returned the branch’s most popular books with notes tucked inside for the next reader. | Listen for Haven, the gray tabby. When he settles beside you or on the returns cart, press **E** to pet him. Hear June and Walter explain his duties in the journal at the circulation desk. |
| The Ruined Scriptorium | Monastic scribes copied manuscripts beside the chained stacks. | Catalog card and archive safe |
| Cathedral of the Last Canticle | The choir kept hymnals and memorial verses in the chapels. | Annotated hymnal and reliquary |
| The Overgrown Athenaeum | Seed keepers tended an outdoor archive among the greenhouses and reading pavilions. | Greenhouse log and seed bank |
| Union Station | The conductor handed out paperbacks from Booked Solid on the last train. | A note under the cash tray in the nearly empty bookshop |
| The Last Opera House | A touring company left its traveling library, scripts and libretti in the wings. | Marked score and prompt box |
| The Aurora Observatory | Crews stocked a winter reading room before snow closed the mountain pass. | Night log and plate case |
| Maple Street Middle School | A Friday book swap spilled out of Room Twelve and down the hall to the cafeteria. | A yearbook by the lockers and a treasure map in chalk |
| The House of Caravans | Travelers could pay for a bed with a book. The inn built up a library in a dozen languages. | Weaver’s tally and merchant’s coffer |
| The Drowned Quay | The ferry crew carried the island school’s lending library up the lighthouse stairs as the water rose. | Tide table and tide chest |
| Riverside Rec Center | Parents swapped paperbacks on the bleachers during swim lessons. | A pot still on the wheel across the track from the game room |
| The Shattered Collegium | The university kept its rare books in special collections across the quadrangle. | Registrar memo and lockbox |

“Surprise me” avoids sending you straight back to the last site.

## Controls

The game fills the desktop browser window. Resize it as you play with the keyboard or mouse. Focus the game controls to use these shortcuts. Buttons, search fields and other browser controls keep their usual behavior.

| Key | Action |
| --- | --- |
| Arrow keys or `W` `A` `S` `D` | Hold two directions together to walk diagonally. Tap for one tile on Earth or hold to keep walking. |
| `E` on deck | Use the nearby station or door. If several actions are available, choose one. |
| `K` or `F` on deck | Visit Kit or Felix and start a conversation. These buttons follow the Deck tab in keyboard order. |
| `M` on deck | Open the ship directory on **Here**. Choose **Walk to** for a guided walk, or switch to **Whole ship** and choose **Go to** for direct travel. Use `E` on arrival. |
| `I` on deck | Review supplies, equipped gear and story finds |
| `L` on deck | Open the library from anywhere on deck |
| `Space` or `Enter` on deck | Choose a destination from anywhere on the ship. Cancel to stay where you are. |
| `Page Up` / `Page Down` in the picker | Change pages. Use the arrows to choose a site, then press `Enter` to beam down. |
| `E`, `Space` or `Enter` on Earth | Stand on a pickup or pad, or next to a survivor or vault, and interact |
| `Space` or `Enter` in dialogue | Advance the conversation. Press the indicated letter to make a choice. |
| `M` on Earth | Open or close the area map once you have found it |
| Arrows, then `Enter` on the map | Preview a route and walk to the selected place |
| `I` on Earth | Hear or read a status summary |
| `?` | Open How to Play during normal play |
| `O` | Open Options during normal play |
| `Escape` | Stop a guided walk or close the active overlay |
| `Tab` / `Shift`+`Tab` | Move through HTML controls and dialog actions |

With a mouse, click a station to walk over and use it. Click Kit to talk or her workbench for all available actions. On Earth, click explored floor or a visible object to walk there. Click the action prompt to interact.

## Run locally

Use Node.js 26 (the exact version is in [`.nvmrc`](.nvmrc)) and npm.

```bash
git clone https://github.com/sethwilsonUS/starship-alexandria.git
cd starship-alexandria
nvm install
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
| `npm run generate-voices` | Check the whole script for missing or changed recordings and estimate the input size locally |
| `npm run generate-voices:npcs` | List stale survivor lines and estimate recording length without contacting ElevenLabs |
| `npm run generate-voices:how-to-play` | Check the recorded ElevenLabs briefing against the guide |
| `npm run smoke` | Run the representative browser smoke journey |
| `npm run lint` | Check source files with ESLint |
| `npm run typecheck` | Run strict TypeScript checks without emitting files |
| `npm run validate-content` | Validate YAML, text paths, metadata, theme references, and catalog invariants |
| `node scripts/refresh-game-index.mjs` | Regenerate the destination registry and fallback fragment index from the YAML catalogs |
| `npm run validate-assets` | Verify local runtime assets, hashes, formats, dimensions, and licenses |
| `npm run build` | Validate content and create a production Next.js build |
| `npm run refresh-assets` | Rebuild the original pixel art and audio from pinned sources |

Run `npm run check` to validate the checkout. The local art is ready to play. [Asset credits and build instructions](ASSET_CREDITS.md) explain how to reproduce individual illustrations, the deck and the ruins.

To smoke-test a deployed build, set `PLAYWRIGHT_BASE_URL` before `npm run smoke`.
Protected Vercel previews are supported through either
`VERCEL_AUTOMATION_BYPASS_SECRET` or a short-lived `VERCEL_OIDC_TOKEN`. Keep
both credentials out of the repository.

## How it is built

Starship Alexandria uses Next.js 16 and React 19 for the application shell, Phaser 4 for a resizable view of the game world, Zustand 5 for state and rot.js for selected layouts. A synchronous TypeScript generator describes the terrain, rooms and landmarks independently of the renderer.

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
├── store/                   # Zustand state and save migration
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
- [Opening and trailer production](scripts/lamplight-film/README.md)
- [Colab render ledger and benchmark](docs/RENDER_LEDGER.md)
- [Contributing](CONTRIBUTING.md)
- [Asset credits and licenses](ASSET_CREDITS.md)
- [Runtime asset provenance](public/game-assets/README.md)

`public/content/` holds the game catalogs, dialogue data and excerpts. The legacy root `content/` tree is intentionally rejected by validation so the browser, tests, and editing docs cannot silently drift apart.

## Literature, media, and licenses

The [MIT License](LICENSE) covers project code. Each bundled literary work has its own Project Gutenberg eBook number, edition, source URL, location and “Public domain in the USA” notice in [`public/content/books.yaml`](public/content/books.yaml).

The game loads art and sound locally. [Asset credits](ASSET_CREDITS.md) cover the original Lamplight artwork and the CC0 assets from Kenney and OpenGameArt contributors. Atkinson Hyperlegible and Literata are self-hosted under the SIL Open Font License. The license files ship beside the fonts.

Each of the 24 survivors has a distinct ElevenLabs voice. The same actor returns for every conversation with that character. Nell at the lighthouse is the voice from the ferry’s reading room. Use **Play radio call** to hear the opening transmission again in How to Play. George, the opening narrator, gives the briefing and reads the map. See the [cast and credits](ASSET_CREDITS.md#audio).

The [reading cast](docs/READING_CAST.md) shares all 32 books. You’ll hear the same reader across a book’s scattered pages. Journals have individual performances, and when the narrator finds a line in Martha’s handwriting, you hear Martha. Vault combinations use individual digits so a leading zero survives. Walking distances use whole numbers.

Use **Pause narration** and **Resume narration** to take a break in a long passage. Turn off automatic narration in Options to read at your own pace. You can still play a passage, clue or conversation on request. Every spoken line has visible text. The game serves [prerecorded ElevenLabs audio](public/audio/voices/manifest.json) on demand, with no speech service calls during play.

The ship's ambient score comes from [`scripts/generate-music.mjs`](scripts/generate-music.mjs). The [game assets manifest](public/game-assets/manifest.json) records its provenance.
