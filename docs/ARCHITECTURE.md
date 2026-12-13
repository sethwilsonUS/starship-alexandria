# Architecture

Starship Alexandria is a client-side desktop web game inside a Next.js application. React provides the accessible document interface; Phaser renders and presents the spatial world. A pure expedition domain sits between content and rendering so procedural behavior can be tested without a browser or canvas.

## System map

```mermaid
flowchart LR
  C["public/content YAML + text"] --> L["Typed content loaders"]
  L --> B["BootScene catalog cache"]
  B --> G["Pure expedition generator"]
  T["Expedition theme registry"] --> P["React mission picker"]
  T --> G
  G --> S["Semantic cells, zones, entities, vault"]
  S --> A["Tilemap adapter"]
  A --> PH["Phaser scenes and systems"]
  PH <--> E["Typed EventBridge"]
  E <--> R["React overlays"]
  R <--> Z["Zustand store"]
  PH <--> Z
  Z --> V7["localStorage save v7"]
```

The arrows describe data flow, not import permission. In particular, the generator does not import Phaser, React, or Zustand.

## Runtime ownership

### React

React owns the parts of the experience that are documents rather than places:

- first-run How to Play, the returning-player audio gate, and persistent player options;
- destination selection;
- dialogue choices and explicit close controls;
- the library and reading view;
- the visual and textual maps;
- focus trapping, focus return, tabs, and keyboard behavior inside overlays;
- the ARIA live event log and other non-canvas equivalents.

The game canvas remains mounted behind these overlays. `GameContainer` marks the world inert while a modal is open so canvas input and background controls cannot compete with the active dialog.

### Phaser

Phaser owns the 1024×768 world and uses `FIT` scaling with centered, nearest-neighbor pixel art. Its three active scenes are:

- `BootScene`: preload local assets and typed content catalogs;
- `ShipScene`: present the Alexandria, its library terminal, and transporter;
- `ExploreScene`: render an expedition and coordinate FOV, movement, interactions, footsteps, and scene effects.

Phaser is a presentation and spatial-runtime layer. It must not decide persistent progression or parse narrative YAML.

### Zustand

Zustand owns progression, settings, and modal/game-phase state. Components select only the fields they need and invoke store actions instead of mutating nested state directly.

The store deliberately contains both durable and expedition-scoped data. The persistence boundary, not the TypeScript object shape, decides which values survive a reload.

### Event bridge and input

`src/game/EventBridge.ts` is the typed boundary for named React ↔ Phaser events. The browser-level keyboard listener first converts a key into a semantic action in `InputActionRouter`; the dispatcher then routes that action to React state or the game scene. Native HTML controls are excluded from global game input.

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
  vault: PlacedVault;
  generation: {
    attempts: number;
    usedFallback: boolean;
  };
};
```

Each semantic cell records terrain, walkability, opacity, footstep surface, render role, and zone ID. Game rules consume those meanings; an atlas only decides how a meaning looks.

The generator owns topology, zones, spawn/extraction, NPCs, fragments, journals, the map pickup, props, clue/vault pairing, and vault reward. It is synchronous and performs no I/O.

### Determinism

All generation decisions use seeded random substreams for layout, content, NPCs, vaults, and decoration. A content-catalog change can change which excerpt appears without moving the vault or rebuilding the topology. rot.js exposes a singleton RNG, so `withRotSeed` saves and restores both its seed and state around map-building calls.

Generation validates each candidate and retries deterministically up to 20 times. If no candidate satisfies the contract, it uses a small theme-specific fallback layout. The result records whether that fallback was necessary.

Never use `Math.random()` or wall-clock time inside `src/game/expeditions/`. Create another named `SeededRandom` stream if a new concern must vary independently.

### Theme topology contracts

| Theme ID | Generator contract |
| --- | --- |
| `scriptorium` | rot.js Digger rooms and corridors, including manuscript and stack zones |
| `cathedral` | custom cross-plan with nave, transepts, chapels, cloister, narthex, and crypt |
| `university` | rot.js-assisted academic rooms connected around a traversable courtyard loop |
| `gardens` | rot.js Cellular field with named clearings, connected paths, and a flooded pavilion |

The semantic adapter in `semanticTilemap.ts` converts this output to the compatibility shape used by Phaser systems. Rendering code should consume `renderRole` and `surface`; it should not infer collision or audio behavior from a tile-frame number.

## Content pipeline

`public/content/` is the only source of narrative data. The browser fetches its YAML and excerpt files from stable `/content/...` URLs; typed adapters turn them into game records. A root-level `content/` directory is forbidden because it would create a second, build-time-only truth.

`scripts/validate-content.js` checks required fields, unique IDs, text paths, source metadata, allowed theme IDs, one vault and two NPCs per theme, and Project Gutenberg boilerplate. The production build runs content validation first.

See [Content authoring](CONTENT_AUTHORING.md) for exact schemas and [Theme authoring](THEME_AUTHORING.md) for registry wiring.

## Save v7

The Zustand persistence key is `starship-alexandria-save`; schema version 7 stores only:

- player identity;
- collected fragment IDs;
- visited maps, discovered NPCs, read non-vault journals, and collected artifacts;
- whether How to Play onboarding has been completed;
- narration, SFX, ambience, master-volume, and motion preferences;
- the previously selected destination.

It does not store excerpt bodies, player coordinates, an active procedural map, modal state, or an expedition clue. On hydration, every historical save shape migrates to v7 and the player safely returns to the ship. The v6 welcome flag maps to the onboarding flag so established players are not forced through the new guide. After content loads, fragment IDs are resolved against the canonical catalog; unknown IDs are ignored.

Vault clues are scoped to the active expedition and vault ID. They are never migrated into durable journal progress, so one discovered combination cannot unlock a future vault.

This refresh intentionally has no mid-expedition resume.

## Audio and motion policy

Every page load begins behind an HTML launch gate. New players receive How to Play; returning players receive a compact Resume gate. Content and core assets must be ready before its action is enabled. Begin/Resume supplies the fresh browser gesture needed to unlock game audio. The first-run guide's explicit Play narrated guide control may unlock only its prerecorded briefing; Phaser audio remains gated until Begin.

Narration and game sound are coordinated but distinct:

- Phaser owns local SFX, footsteps, and ambience;
- the React narration layer owns committed voice clips plus optional browser speech synthesis for runtime-generated text;
- settings and the global audio lock gate both systems;
- footsteps occur only after a successful move and use the destination cell's semantic surface;
- hidden pages pause ambience;
- reduced-motion behavior is shared by CSS and Phaser through `system | reduce | full`.

## Accessibility boundary

Canvas pixels are never the sole carrier of essential information. The HTML layer supplies:

- a focusable game-controls region and centralized keyboard routing;
- a single scrolling How to Play document and persistent, labeled utility controls with discoverable keyboard shortcuts;
- modal focus trap and return, inert backgrounds, and explicit Close buttons;
- ARIA live updates for movement, discoveries, and status;
- semantic tabs and tab panels in the ship library;
- a textual map with current location, discovered zones, approximate direction/distance, and known contents;
- visible equivalents for sound cues and motion-free alternatives for effects.

Automated accessibility checks are useful but incomplete. The browser suite runs axe against the major overlays; the release checklist also includes a documented keyboard-only screen-reader pass.

## Testing layers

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

1. Traverse the first-run How to Play guide without a pointer. Confirm its heading structure, reading order, loading status, non-dismissible Escape behavior, and disabled/enabled Begin state are announced sensibly. Play and stop its prerecorded narration; verify the visible status changes and no browser speech voice replaces the committed clip.
2. Begin, confirm focus moves to the game-controls region, open Options with both its HUD button and `O`, and turn narration off for one pass so VoiceOver and browser speech do not talk over one another. Close Options after each route, confirm focus returns to its invoking button or the game-controls region, and request the `I` status summary.
3. From the ship, open the destination picker with the keyboard. Read all four destination cards, choose one, and confirm the transition is announced once.
4. Move, encounter a blocked tile, collect the area map, speak to an NPC, read a journal and excerpt, discover the expedition clue, open its vault, and return to extraction without using a pointer.
5. Open the textual map with `M`. Confirm current zone, discovered zones, approximate directions/distances, known contents, and the return route are understandable without the canvas.
6. Open How to Play with both its HUD button and `?`. Play and stop the same prerecorded guide narration. At each guide, dialogue, map, reader, mission picker, and Options view, verify focus enters the overlay, stays inside it, and returns to the invoking control/region after Close or `Escape`. Confirm closing the guide stops narration and neither utility shortcut stacks a dialog over another overlay.
7. Reload into the compact Resume gate and repeat one full interaction with narration on; confirm no audio begins before Resume.
8. Repeat the guide, Options, and other major overlays at 200% browser zoom and with Reduce Motion enabled. Check that text is not clipped, focus remains visible, and motion-free state changes carry the same information.

Record the date, macOS/Safari versions, input commands used, save/seed, failures, and any intentionally deferred issue in the release notes. A pass is incomplete if essential state is available only through canvas position, color, animation, or sound.

Run the complete local gate with:

```bash
npm run check
npm run test:e2e
```

### Recovered chart and guided walking

Picking up the area map unlocks the chart for that expedition. A single breadth-first traversal from the current tile supplies the distances, route preview, and walk destinations. The chart knows room outlines. Landmark markers require a previously seen tile, except for the extraction pad. Solid characters and vaults are obstacles, including before discovery.

Arrow keys preview a destination. Enter starts a walk using the same movement controller, collision checks, field of view and footstep rules as manual movement. It never interacts automatically. Escape, a manual direction, loss of window focus or opening another overlay cancels the remaining steps. The current step finishes on its tile. Landmark and route data stay out of the save.
