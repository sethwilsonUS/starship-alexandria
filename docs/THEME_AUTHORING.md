# Destination theme authoring

Start with the collection. Who brought books to this place, where did they keep them, and why did they leave them behind? Give the player evidence in the landscape, field notes and conversations. At the Aurora Observatory, crews stocked a reading room before the pass closed each winter. They left their books with the people tending the telescope.

The transporter shows up to six cards per page. The library and Union Station share the first page with the Scriptorium. Choose **Next** or press `Page Down` to reach the observatory, middle school and rec center. Each card counts the fragments available on that trip. The picker and the landing share [the same expedition plan](../src/game/expeditions/runtime.ts).

## 1. Define the theme ID

Register the same stable ID in these lists.

- `EXPEDITION_THEME_IDS` in `src/game/expeditions/types.ts`
- `CONTENT_THEME_IDS` in `src/types/content.ts`
- `THEME_IDS` in `scripts/validate-content.js`

The TypeScript unions and save guard derive from those lists. Keep published IDs stable for returning players. Extend `TopologyKind` for a new layout or `ZoneKind` for a new kind of room in `src/game/expeditions/types.ts`.

Place the new ID once in [`TRANSPORTER_ORDER`](../src/game/expeditions/themes.ts). Mix neighborhood stops with grander destinations on each page. Keep the existing order of `EXPEDITION_THEME_IDS` stable so seeded “Surprise me” choices survive changes to the display order.

## 2. Register mission-facing data

In [sites.yaml](../public/content/sites.yaml), add a record keyed by the site ID. Match its `id` to that key. Use `rec` for an example with loose pages only. The eight sites in the validator’s `VAULT_THEMES` list also require a `vault` field, as shown below.

| Field | Example from the Aurora Observatory |
| --- | --- |
| `id` and `topology` | `observatory` and `constellation` |
| `kicker` | The winter reading room |
| `npcIds` and `workplaces` | `yuna` in the telescope dome, `ivo` in the mirror workshop |
| `vault.preferredZoneName` | the plate library |
| `vault.contentId` and `vault.clueContentId` | `vault-observatory-plate-case` and `clue-observatory-night-log` |

The picker shows the title and accent on the card. Use the field notes to explain the collection, terrain, hazards and objective. Match the optional `workplaces` entries and the preferred vault zone to the exact strings in `roomNames`. When an NPC works beside a vault, leave separate approach tiles for each interaction.

Run `node scripts/refresh-game-index.mjs` to regenerate [contentIndex.ts](../src/game/expeditions/contentIndex.ts) before testing. The dev and build commands also refresh it. [themes.ts](../src/game/expeditions/themes.ts) re-exports the generated registry. “Surprise me” draws from the full registry and excludes the last destination when possible.

## 3. Build a topology contract

Add a branch to `buildLayout` in [layouts.ts](../src/game/expeditions/layouts.ts). Check that `buildFallbackLayout` produces a valid map with the fixed fallback seed.

Check every generated layout for these properties.

- a rectangular `SemanticCell[][]` matching `MAP_WIDTH × MAP_HEIGHT`;
- a walkable spawn and extraction point (currently the same transporter location);
- connected, named zones with bounds and centers;
- enough reachable floor to place all required entities;
- impassable cells that are opaque walls or rubble;
- a structural signature that differs from every existing destination.

Each cell describes terrain and movement independently of its appearance.

```ts
{
  terrain: 'stone-floor',
  walkable: true,
  opaque: false,
  surface: 'stone',
  renderRole: 'floor',
  zoneId: 'observatory-archives-5',
}
```

Choose `surface` for sound and movement meaning, and `renderRole` for visual meaning. Do not infer walkability from either one.

Use the `SeededRandom` instance passed to the builder. Wrap rot.js map generation in `withRotSeed` to restore its global state. Keep `Math.random()` and wall-clock time out of generation code.

Keep concerns on named streams. Layout changes may alter cells and zones. Decoration changes should leave the clue, NPCs and vault in place. If a new concern would consume a variable number of random values, give it a separate seed suffix.

## 4. Add semantic art and sound

Runtime media is committed under `public/` and preloaded locally. The game must remain fully playable without a network connection after the page loads.

### Scenery and objects

The Lamplight renderer uses paired color and normal atlases. Follow the [Blender recipe](../scripts/lamplight-ruins/README.md) and register scenery in [ruins.ts](../src/game/lamplight/ruins.ts). See [neighborhoods.ts](../src/game/lamplight/neighborhoods.ts) and [journeys.ts](../src/game/lamplight/journeys.ts) for placement by room and [journeyWeather.ts](../src/game/lamplight/journeyWeather.ts) for reduced-motion lighting and weather. Check that walls, pickups and the archivist remain distinct at 100% and 200% zoom.

Draw one destination painting using the [object recipe](../scripts/lamplight-objects/README.md). Only sites with a vault need a clue and both vault states in the [preload list](../src/game/lamplight/objects.ts). The [cast recipe](../scripts/lamplight-cast/README.md) covers portraits and idle poses.

### Audio

Register an OGG/MP3 pair in `AUDIO_ASSETS` and map its key in `ASSET_KEYS.audio.ambience.byTheme` in [assetManifest.ts](../src/game/assets/assetManifest.ts). The [ambience generator](../scripts/lamplight-ambience/bake.py) writes the loops from the Drowned Quay through Union Station to `public/lamplight/ambience/`. Footsteps use the cell’s semantic surface.

Check the loop boundary, audio settings, page visibility and scene cleanup. Keep every essential cue available without sound.

### Provenance

Document the sources and reproduction steps in [asset credits](../ASSET_CREDITS.md). Refresh the relevant Lamplight inventory after editing a drawing or model, then run `npm run validate-assets`. The separate `npm run refresh-assets` command rebuilds the original pixel assets and imported audio.

## 5. Add themed content

Match the registry to the catalogs in `public/content/`.

1. Add exactly two NPCs with the new ID in `themeIds`. Write `firstMeet` and `return` dialogue for both.
2. Add at least one themed journal. Two allow the generator to vary the entry between trips. For a note tied to a landmark, reserve its tile before placing people, as the station does at Booked Solid.
3. Only for sites in `VAULT_THEMES`, supply `returnWithClue` and `postVault` for both survivors. Match the site to one vault with a unique clue ID, locked/opening/opened copy, `{code}` substitution and a reward for a complete collection.
4. Check excerpt affinities in `books.yaml`. These are preferences. A site can still hold a work outside its usual collection.
5. Keep the registry’s `npcIds`, `journalIds` and any vault `contentId` and `clueContentId` synchronized with the catalogs.

Either survivor may appear alone. Give each a way to guide the player toward the books. At sites with vaults, point toward the clue. Finding it should be enough to open the vault without typing a code, matching colors or recognizing sounds. Keepsakes are limited to the original four sites.

See [Content authoring](CONTENT_AUTHORING.md) for schemas.

## 6. Preserve map and accessibility equivalents

Use brief room names. Check the textual map for the following details.

- the player's current zone;
- discovered zones and approximate directions/distances;
- known NPCs and interactables;
- the route back to extraction.

New hazards must have nonvisual feedback. New effects must honor `system | reduce | full`, including a motion-free state change with the same information. Test the complete theme with narration and game audio independently disabled.

## 7. Extend the tests

Each ID in `EXPEDITION_THEME_IDS` runs through the 250-seed contract test. Add checks for the layout’s distinctive features. Update the site helpers in `e2e/support/game.ts` and the list in `e2e/themes.spec.ts` for the keyboard and screenshot tests.

Check the following behaviors.

- The same input produces a deeply equal expedition.
- Changes to decoration or excerpt selection preserve the layout and placements.
- The map dimensions and every cell satisfy their contracts.
- The player can reach every zone, entity and extraction point from spawn.
- Entities do not overlap and each blocking entity has an accessible adjacent tile.
- One or two distinct NPCs come from the theme pool.
- The transporter count matches the loose pages plus any vault excerpt.
- A site without a vault generates `vault: null`, no clue and no reserved reward.
- A vault has a reachable clue, prefers an uncollected affiliated fragment and offers its lore note once the catalog is complete.
- Attempts are bounded at 20 and the fallback is valid.
- The generator restores the rot.js RNG seed and state.
- The visual browser snapshot is distinct at both supported showcase sizes.
- A player can complete the full expedition with the keyboard alone.

Run both checks before submitting the destination.

```bash
npm run check
npm run test:e2e
```

## Completion checklist

- [ ] Theme ID is included in generation, content validation, and save migration.
- [ ] Mission card copy explains a distinct play experience.
- [ ] Primary and fallback layouts satisfy a unique topology contract.
- [ ] Semantic surfaces drive collision, FOV, and footsteps correctly.
- [ ] Local tiles, props, ambience, and provenance are registered.
- [ ] Two NPCs, at least one journal and any vault story validate.
- [ ] Textual map and reduced-motion equivalents communicate every essential state.
- [ ] Unit, 250-seed, accessibility, keyboard, and visual browser tests pass.
