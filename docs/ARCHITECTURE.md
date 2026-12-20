# Architecture

Starship Alexandria is a client-side desktop web game inside a Next.js application. React provides the accessible document interface. Phaser renders the ship and the surface. A pure expedition domain sits between content and rendering so procedural behavior can be tested without a browser or canvas.

## System map

```mermaid
flowchart LR
  C["public/content YAML + text"] --> L["Typed content loaders"]
  L --> B["BootScene catalog cache"]
  B --> G["Pure expedition generator"]
  T["Expedition theme registry"] --> P["React mission picker"]
  T --> G
  G --> S["Semantic cells, zones, entities, optional vault"]
  S --> A["Tilemap adapter"]
  A --> PH["Phaser scenes and systems"]
  PH <--> E["Typed EventBridge"]
  E <--> R["React overlays"]
  R <--> Z["Zustand store"]
  PH <--> Z
  Z --> V8["localStorage save v8"]
```

The arrows describe data flow, not import permission. In particular, the generator does not import Phaser, React, or Zustand.

## Runtime ownership

### React

React manages the document interface, keyboard focus and accessible alternatives to the canvas.

- First-run How to Play, the returning-player audio gate and persistent player options
- The [ship directory and station choices](../src/components/ShipUtilities.tsx), [station activities](../src/components/StationActivity.tsx) and [read-only inventory](../src/components/InventoryModal.tsx)
- Destination selection and field notes
- Dialogue choices and explicit close controls
- The searchable library, Curiosities and reading view
- The visual and textual maps
- Focus trapping, focus return, tabs and keyboard behavior inside overlays
- The ARIA live event log

The game canvas remains mounted behind these overlays. `GameContainer` marks the world inert while a modal is open so canvas input and background controls cannot compete with the active dialog.

### Phaser

The desktop canvas fills its parent. [desktopViewport](../src/game/viewport.ts) expands the 1440×864 composition on the longer axis, scaling both axes together to keep the drawing buffer within 2304×1296. Phaser updates pointer coordinates on resize. A step callback resizes the buffer before the next draw. Coarse pointers without hover retain the centered 1440×864 `FIT` view. Its three scenes share the [Lamplight artwork and effects](../src/game/lamplight/).

- `BootScene` preloads the archive dome, its cast, shared assets and typed content catalogs.
- [Destination artwork](../src/game/lamplight/destinationArt.ts) loads when a player picks an expedition, including a surprise trip. The surface archivist, survivors, objects and scenery must decode at the expected dimensions before the player moves to the transporter. A paired lighting map must match its image even in Canvas mode. Completed textures stay available across trips. A failed download leaves the player aboard with Retry and Back to deck. Cancelling a departure prevents a late result from starting it.
- [Ship stops](../src/game/lamplight/shipStops.ts) supply the name, painted target, approach and actions for each place on deck. The directory (`M`) asks the scene for the bearings from the archivist’s feet. A guided walk ends with an announcement and waits for input. Pressing `E` runs a sole action immediately or offers the available choices. The scene rechecks the stop before using a choice. The inventory (`I`) reads supplies, equipment and story finds without changing any of them. On Earth the same keys keep their map and status meanings.
- [ShipScene](../src/game/scenes/ShipScene.ts) owns one stay aboard across [all seven rooms](SHIP_EXPANSION.md#room-to-explore). Doors, the lift and **Whole ship** move to a [named stop](adr/0006-named-ship-stops.md), announce it and wait. **Here** walks within the current room. The [table route](../src/game/lamplight/tableRoute.ts) keeps free movement, guided walks, pointer routes and spoken aisle directions consistent around the folding table.
- The [passage](../src/game/lamplight/passage.ts) and [rooms beyond it](../src/game/lamplight/rooms.ts) load on first entry. Switching rooms hides the previous layer and keeps the crew’s conversation counts and any pending epilogue. A failed scenery download leaves the stops and controls usable.
- Clicking a station walks to it and uses it. `K` and `F` visit Kit and Felix for a conversation. `L` opens the library in place. `Enter` or `Space` opens the mission picker anywhere aboard. The player stays put until the destination is ready. On success the archivist walks to the pad from the archive floor or takes the final few steps after a cut from another room. Reduced motion skips the walk and camera movement. A real return lands on the pad.
- `ExploreScene` renders the expedition on an 80-pixel grid. It coordinates field of view, movement, interactions, footsteps and scene effects.

`Archivist` uses the deck drawings aboard ship. On Earth, `Bearer` adds lantern light at the hand position recorded for each frame. Stride follows distance traveled. The pre-save recovery event chooses the regular or final-page gesture and chime together, including a page reserved in the vault. Reading pauses the page gesture. All three gestures play through before movement resumes. The final salute moves the camera to 1.84× magnification and back over 1.83 seconds. The camera restores its previous zoom before movement resumes. Reduced motion keeps the camera still and holds one drawing.

`createRuins` places the floor, inlays, shadows, furnishings, walls and pools of light using the generated layout and a separate decoration seed. WebGL adds normal-mapped lighting with one moving lantern and up to seven nearby lights. Canvas retains the painted lighting and contact shadows. It caches colored masks for ambient light, since sprite tints only work in WebGL. Both renderers use the same prelit Athenaeum painting. The [render ledger](RENDER_LEDGER.md) records how the baked art was produced and inspected.

`transport` runs in both scenes. It crops the archivist against a moving scan line and computes the paths of 205 sparks from elapsed scene time, including a damped bounce. Reduced motion bypasses this sequence. The [asset credits](../ASSET_CREDITS.md) link to the source and reproduction steps for each environment.

Phaser is a presentation and spatial-runtime layer. It must not decide persistent progression or parse narrative YAML.

### Zustand

Zustand owns progression, settings, and modal/game-phase state. Components select only the fields they need and invoke store actions instead of mutating nested state directly.

The store deliberately contains both durable and expedition-scoped data. The persistence boundary, not the TypeScript object shape, decides which values survive a reload.

[Station changes](../src/game/shipProgress.ts) check the stop and current progress before committing a choice. The preview, meal and charm panels keep the proposed choice in React until confirmation. A single `inventory.thimble` value advances from `unseen` to `found`, `identified` and `returned`. It controls the pickup, inventory entry, Red’s report and Kit’s bench together. [Venn’s log](../src/game/lamplight/shipCrew.ts) derives its entries from the recovered fragment count, so a first visit includes every earned briefing.

### Event bridge and input

`src/game/EventBridge.ts` is the typed boundary for named React ↔ Phaser events. `InputActionRouter` converts each initial key press into an action, which the dispatcher sends to React state or to the game scene. Native controls retain browser keyboard behavior. The router ignores browser auto-repeat. `MovementKeys` tracks physical keys for both scenes until release, blur or an overlay. Opposite directions cancel on each axis independently.

Holding two perpendicular keys moves diagonally at the same travel speed. On Earth both side tiles and the landing tile must be clear. Each step finishes before the next begins. A diagonal takes √2 times the landing surface’s step duration. With reduced motion a tap moves immediately while held directions and guided walks keep the normal surface cadence. The textual map still counts steps along the cardinal route it will actually walk.

Subscribers must remove the exact listener they registered. This is important in development, where React Strict Mode mounts effects twice to reveal unsafe subscriptions.

## Expedition domain

The public entry point is `src/game/expeditions/index.ts`:

```ts
generateExpedition({
  seed,
  themeId,
  collectedFragmentIds,
  contentCatalog,
}): GeneratedExpedition
```

`contentCatalog` is optional; the included registry supplies defaults. The result includes:

```ts
type GeneratedExpedition = {
  seed: string;
  themeId: ThemeId;
  topology: TopologyKind;
  width: number;
  height: number;
  cells: SemanticCell[][];
  zones: Zone[];
  spawn: Point;
  extraction: Point;
  entities: PlacedEntity[];
  vault: PlacedVault | null;
  generation: {
    attempts: number;
    usedFallback: boolean;
  };
};
```

Each semantic cell records terrain, walkability, opacity, footstep surface, render role, and zone ID. Game rules consume those meanings; an atlas only decides how a meaning looks.

The generator owns topology, zones, spawn/extraction, NPCs, fragments, journals, the map pickup, props, clue/vault pairing, and vault reward. It is synchronous and performs no I/O.

The generator reserves the school locker journal, the library returns note and the station cashbox and note before placing survivors. It adds ordinary furniture after the objectives. A solid prop occupies its base tile only if the surrounding routes stay connected. Loose paper, books and petals remain walkable. The renderer and movement system read the same prop entities. The navigation grid includes solid furniture for chart distances, mouse clicks and guided walks. Visibility and lantern light still use the wall grid.

### Determinism

All generation decisions use seeded random substreams for layout, content, NPCs, vaults, and decoration. A content-catalog change can change which excerpt appears without moving the vault or rebuilding the topology. rot.js exposes a singleton RNG, so `withRotSeed` saves and restores both its seed and state around map-building calls.

Generation validates each candidate and retries deterministically up to 20 times. If no candidate satisfies the contract, it uses a deterministic fallback for that theme. The result records whether that fallback was necessary.

Never use `Math.random()` or wall-clock time inside `src/game/expeditions/`. Create another named `SeededRandom` stream if a new concern must vary independently.

### Theme topology contracts

| Theme ID | Generator contract |
| --- | --- |
| `scriptorium` | rot.js Digger rooms and corridors, including manuscript and stack zones |
| `cathedral` | custom cross-plan with nave, transepts, chapels, cloister, narthex, and crypt |
| `university` | rot.js-assisted academic rooms connected around a traversable courtyard loop |
| `gardens` | rot.js Cellular field with named clearings, connected paths, and a flooded pavilion |
| `harbor` | Finger piers, a cross pier and a shallow crossing to the lighthouse |
| `theatre` | Horseshoe aisles around the stalls, with backstage passages and a prompter’s booth |
| `observatory` | Domes linked by ridge paths and an ice bridge |
| `caravan` | A tiled court, market stalls and offset lanes through the inn |
| `school` | Classrooms on both sides of the seventh-grade hallway and two doors into the auditorium |
| `library` | Parallel stacks and cross aisles between the circulation desk and a round children’s room |
| `rec` | A walking track around a shallow pool, with a pottery studio and game room on opposite sides |
| `depot` | A waiting room flanked by the ticket office and bookshop, with a concourse connecting two platforms |

The mission picker groups [`TRANSPORTER_ORDER`](../src/game/expeditions/themes.ts) into pages of six. “Surprise me” uses the stable `EXPEDITION_THEME_IDS` order. Page changes move focus to the first destination on the new page. Opening the picker reserves one expedition ID until departure or dismissal. The picker and `ExploreScene` both call [planExpedition](../src/game/expeditions/runtime.ts) with that ID and the saved shelf. The card counts include loose pages and any fragment reserved for a vault, even when the generator retries a layout.

The optional `workplaces` map assigns each survivor a preferred room. The generator leaves space to approach a vault when the keeper works in the same room.

Eight destinations each have a clue and vault. The school, library, rec center and station omit `vault` in the theme and generate `vault: null`. Every recoverable fragment there is a loose pickup. Booked Solid gets the first loose page at the station, even when the collection lacks just one fragment.

Haven, the library cat, moves independently of the player’s routes and never blocks a tile. When he rests within reach, the interaction system offers **Pet Haven** after checking fixed landmarks. Each press checks his current pose, visibility and reach around furniture. He stays off the chart and out of save data.

During a successful pet, the archivist kneels on the floor or reaches up to a perch. The camera uses the final fragment’s easing and magnification, holding through the second stroke. The actors keep their grid positions throughout. Walking interrupts the gesture, and reduced motion holds one drawing with the camera still.

An independent random draw makes one library visit in twelve eligible for a game of tag. Haven needs a recent footstep, a clear approach from behind and a quiet moment. Starting the chase uses his one chance even if the player moves and he turns back. Waiting for pets or pausing clears the trail. Reduced motion keeps him settled and available for petting.

The semantic adapter in `semanticTilemap.ts` converts this output to the compatibility shape used by Phaser systems. Rendering code should consume `renderRole` and `surface`; it should not infer collision or audio behavior from a tile-frame number.

## Content pipeline

`public/content/` holds the narrative catalogs, dialogue data and literary excerpts. Typed adapters turn YAML and excerpt files fetched from stable `/content/...` URLs into game records. A root-level `content/` directory is forbidden because it would create a second, build-time-only truth.

The [directory](../public/content/ship-directory.json), [crew script](../public/content/ship-crew.json) and [inventory](../public/content/inventory.json) supply ship labels, captions and recording text. Venn’s in-person lines stay separate from the [intercom rotation](../public/content/captain.json).

`scripts/validate-content.js` checks required fields, unique IDs, text paths, source metadata, allowed theme IDs, two NPCs per theme and Project Gutenberg boilerplate. It requires one vault per site in `VAULT_THEMES` and rejects vaults elsewhere. The production build runs content validation first.

The [static text route](../src/app/content/fragment-texts/route.ts) reads each listed file at build time. On startup, `getAllFragments` fills its text cache from a single `/content/fragment-texts` response and requests any missing file separately. The game supplies this catalog to the generator. Callers without a catalog use `DEFAULT_FRAGMENT_CATALOG`.

[The index generator](../scripts/refresh-game-index.mjs) reads `sites.yaml` for `EXPEDITION_THEMES` and `books.yaml` for the fallback fragment IDs and affinities. It writes [contentIndex.ts](../src/game/expeditions/contentIndex.ts) so generation remains synchronous. It runs at the start of development and production builds. Run `node scripts/refresh-game-index.mjs` to refresh it independently. The catalog tests verify both exports against the YAML.

See [Content authoring](CONTENT_AUTHORING.md) for exact schemas and [Theme authoring](THEME_AUTHORING.md) for registry wiring.

## Save v8

Zustand writes the following fields to `starship-alexandria-save` under schema version 8.

- Player identity
- Six supply slots, equipped gear and the saved state of the shipboard find
- The preferred request board finish (`oak`, `orbits` or `null`)
- Collected fragment IDs
- Visited maps, discovered NPCs, read non-vault journals and collected artifacts
- Completion of How to Play onboarding and the first surface hints
- Narration, intercom, SFX, ambience, music, master volume and motion preferences
- The previously selected destination
- The stable ID of the last ship stop reached, or `null` for the archive dome’s central floor

It does not store excerpt bodies, player coordinates, an active procedural map, modal state, or an expedition clue. On hydration, every historical save shape migrates to v8 and the player safely returns to the ship. Older saves start with empty supplies and equipment. A malformed inventory triggers the save warning and leaves the original data intact. The v6 welcome flag maps to the onboarding flag so established players are not forced through the new guide. After content loads, the game resolves fragment IDs against the canonical catalog and skips unknown IDs.

Vault clues are scoped to the active expedition and vault ID. They are never migrated into durable journal progress, so one discovered combination cannot unlock a future vault.

### Resuming aboard

Early v8 saves can lack `lastShipStop` or `boardFinish`. [Migration](../src/store/saveMigration.ts) defaults each missing field to `null`. The [Phase 1B fixture](../e2e/fixtures/phase-1b.json) exercises both fields in the [ship journey](../e2e/ship-journey.spec.ts). Free walking records a stop when the player releases the movement keys or uses the station. Guided walks and clicks record the destination on arrival. Passing a landmark en route leaves the previous stop intact.

The launch screen names the stop. After Resume, the archivist stands at its current approach with no conversation or walk in progress. The event log and recorded narration identify the location. Choosing a destination keeps the stop until beam-down succeeds. An interrupted Earth trip resumes on the central floor with recovered pages intact. An actual beam-up records the pad and can trigger the crew welcome or a new binding. Reloading there leaves the crew at work.

The game protects a save with an unknown stop or finish in case it belongs to a newer build. A failed write or a change in another tab also leaves the original bytes intact. The warning appears in text. When narration is enabled, its recording waits for the audio gate and an available speech channel.

### The archive on return

`LibraryShelf` uses acquisition order to assign each fragment a position in a bay of 21 bindings. Only the displayed bay needs sprites. A selector appears on deck when more than one bay is occupied. The searchable catalog groups fragments by work and can change sort order without moving a binding. Closing a reading view restores the previous catalog selection and filters. A recovered title offers both Felix’s reading of the archivist’s note and a separate conversation with him. The Curiosities tab plays each keepsake description on request. The catalog stays mounted while he speaks, then returns focus to the same button. On the final recovery the epilogue waits for shelving and can be replayed on deck.

`GameContainer` pairs each vault opening with the first uncollected keepsake for its site, if any. The [site assignments](../src/game/lamplight/keepsakes.ts) cover only the Scriptorium, Cathedral, Collegium and Athenaeum. The Curiosities tab displays the site and catalog description for each collected ID. A visit can award at most one keepsake. The epilogue depends only on recovered fragments.

## Audio and motion policy

The desktop launch screen offers How to Play for new players and a collection summary on return. During synchronization, the meter counts Phaser file requests as they finish. Large files take longer than small ones. The status changes to “Preparing the deck” while assets decode and the catalog and deck finish loading. Begin or Resume becomes available only when the deck can accept input.

Players can start or stop the ship hum while waiting. The loop follows the saved ambience and volume settings, quiets during guide narration and stops on readiness, failure, film playback or leaving the tab. It never unlocks the game mixer. Begin and Resume unlock game audio. A first Begin offers a skippable opening before the deck. The phone preview waits for an explicit request before fetching the game or the film.

The ship and East Branch soundscapes load with the game. Other sites request their soundscape on the first trip there and reuse the cached audio. The Scriptorium, Cathedral and Collegium share one recording. A failed request leaves the site playable in silence.

- Phaser plays local sound effects, footsteps and ambience.
- All game speech uses local recordings. [Story cues](../src/content/storyVoice.ts) and [navigation cues](../src/game/audio/navigationNarration.ts) pair the printed text with an ordered list of clip IDs. The [speech player](../src/utils/speech.ts) checks the whole list, buffers the next clip and ducks music once per sequence. A new request or dismissal cancels the entire sequence, including any pending keyboard hint. A reading can pause and resume at the same position.
- The player retries a failed MP3 with the same performance in OGG on compatible browsers before playback starts. Text remains available if both fail. A failed manifest request can retry on the next line. The player never invokes system speech. Screen-reader labels and the text log remain independent of narration.
- Music and hum continue across room changes. [Room sounds](../src/game/audio/shipSounds.ts) share the ambience channel and yield to speech. A change of room cancels the previous sound, including a pending download.
- [Captain Venn’s intercom](../src/game/audio/intercom.ts) counts five minutes of focused time on deck or in the library. The Bridge pauses broadcasts and the timer for the entire visit, including reading. Elsewhere reading counts toward the interval, but a pending notice waits for an unobstructed deck and a free speech channel. Leaving the ship resets the timer. Each set plays all thirteen notices before reshuffling. Options stores the intercom preference separately.
- Both systems respect the player's settings and the global audio lock.
- A locked vault and a successful opening have separate audio cues. Reopening a vault plays neither. The dialogue gives the outcome even if sound is disabled or a cue failed to load. Four-digit combinations stay together in the visible text.
- Each successful step draws from four shuffled sounds for the landing surface, with slight variation in pitch and volume. Each surface remembers its last sound across shuffles. The ship uses the wood set.
- A blocked move plays one short impact through the effects channel. Holding the direction against a wall does not repeat it or interrupt narration.
- Approaching a fragment gives a short location cue. A new recovery rings D4, A4 and E5 as the page opens. The final fragment at the site adds A5 and D6. The count includes an unread vault excerpt and is checked before the save changes. Rereads never replay these bells.
- George announces the room and what remains in it. The screen reader log includes the same inventory. A vault is named as locked or open, separately from loose fragments. Walking up to it adds a compass direction. Finding its clue leaves it locked until the player opens it. Interaction chimes and controls work immediately. The current spoken prompt waits for the introduction to end. Leaving early cancels that introduction and allows a new attempt on return.
- Hidden pages pause ambience.
- CSS and Phaser share the `system | reduce | full` motion preference.

## Accessibility boundary

Every essential cue has an alternative outside the canvas. The HTML layer provides these controls and updates.

- A focusable game region and centralized keyboard routing
- A scrolling How to Play guide and labeled utility controls with discoverable shortcuts
- Focus trapping and return, inert backgrounds and explicit Close buttons for overlays
- ARIA live updates for movement, discoveries and status
- Semantic tabs and tab panels in the library and ship directory
- A text map with location, room names, landmarks, compass bearings and walking distances
- Visible equivalents for sound cues and reduced-motion alternatives for effects

The browser suite runs axe against major overlays. The release checklist also includes a manual keyboard and screen-reader pass.

## Testing layers

See [Measuring sustained play](PERFORMANCE.md) for silent release checks of walking speed, narration, input latency and memory across repeated expeditions.

| Layer | What it protects |
| --- | --- |
| Vitest unit tests | pure movement/interaction results, RNG behavior, migrations, loaders, audio gate, input routing |
| Generator fuzz tests | 250 seeds per theme: dimensions, topology, reachability, collisions, placement counts, references, clue/vault access, retry bounds |
| Integration tests | store/content boundaries, strict subscription cleanup, content/assets validation |
| Playwright | onboarding/resume, persistent settings/help, all seeded themes, keyboard movement/interactions, persistence, focus, reduced motion, textual map, and failure/retry paths |
| Visual snapshots | stable guide, settings, ship, picker, destination, map, and reader states at desktop sizes and HTML overlays at 200% zoom |

Playwright derives routes through the semantic map with BFS and sends real keyboard input; it does not warp the player or depend on fixed sleeps. Development E2E builds may expose a read-only `window.__STARSHIP_E2E__` snapshot. The adapter must be absent unless the E2E build flag is enabled and must never ship in production.

### Manual keyboard and VoiceOver pass

Automated checks cannot judge whether the canvas/HTML handoff forms a coherent screen-reader experience. Before a showcase release, test a production build in Safari with macOS VoiceOver, using a temporary browser profile or known fixture save:

1. Traverse the first-run How to Play guide without a pointer. Confirm its heading structure, reading order, loading status, non-dismissible Escape behavior, and disabled/enabled Begin state are announced sensibly. Play and stop its prerecorded narration. Verify the visible status changes and no browser speech voice replaces the committed clip.
2. Begin, confirm focus moves to the game-controls region, open Options with both its HUD button and `O`, and turn narration off for one pass so VoiceOver and game narration do not talk over one another. Close Options after each route and confirm focus returns to its invoking button or the game-controls region.
3. Walk to the reading desk and use `E`. Browse by title, filter the catalog, open a recovered fragment if available and check focus on return. Visit Curiosities, close the archive and reopen it with `L`. Close it and follow the [ship directory route](SHIP_EXPANSION.md#walking-and-the-ship-directory). Pack a meal at the pantry counter and confirm it in `I`. Press `Enter` from game controls to choose a destination. Press `Page Down` to reach the second page and check focus on the Aurora Observatory. Listen for the fragment count. Use `Page Up` to return. Choose a destination and confirm the transition is announced once.
4. On Earth, request the `I` status summary. Move, encounter a blocked tile, collect the area map, speak to a survivor and read a journal and excerpt. At a site with a vault, find the clue and open the vault. If it has a keepsake left, check that its description is announced. At a site without a vault, check that the final loose page completes the count shown at departure.
5. Open the textual map with `M`. Use the arrows to check room names, bearings, step counts and known landmarks. Walk to the pad with `Enter`, stop partway using `Escape`, then reopen the map and finish the walk. Confirm that the return trip and shelf update are understandable without the canvas.
6. Open How to Play with both its HUD button and `?`. Play and stop the same prerecorded guide narration. At each guide, dialogue, map, reader, mission picker, and Options view, verify focus enters the overlay, stays inside it, and returns to the invoking control/region after Close or `Escape`. Confirm closing the guide stops narration and neither utility shortcut stacks a dialog over another overlay.
7. Reload into the Resume gate and repeat one full interaction with narration on. Confirm no audio begins before Resume.
8. Repeat the guide, Options, and other major overlays at 200% browser zoom and with Reduce Motion enabled. Check that text is not clipped, focus remains visible, and motion-free state changes carry the same information.

Record the date, macOS/Safari versions, input commands used, save/seed, failures, and any intentionally deferred issue in the release notes. A pass is incomplete if essential state is available only through canvas position, color, animation, or sound.

Use both commands for a full local check.

```bash
npm run check
npm run test:e2e
```

### Recovered chart and guided walking

Picking up the area map unlocks the chart for that expedition. A breadth-first traversal from the current tile supplies the distances, route preview and walk destinations. The chart knows room outlines. Landmark markers require a previously seen tile, except for the extraction pad. Solid furniture, survivors and vaults are obstacles, including before discovery.

Arrow keys preview a destination. Enter starts a walk using the same movement controller, collision checks, field of view and footstep rules as manual movement. It never interacts automatically. Escape, a manual direction, loss of window focus or opening another overlay cancels the remaining steps. The current step finishes on its tile. Landmark and route data stay out of the save.

On Earth, a click on explored ground or a visible landmark also uses the route planner, even before the chart is found. The player can interact once in range using the action prompt. Pickups and the transporter require standing on the target. Survivors and vaults require standing beside them. The route planner checks the same interaction priority as the E key when choosing an approach, so it can steer around a competing pickup or a nearby keeper.
