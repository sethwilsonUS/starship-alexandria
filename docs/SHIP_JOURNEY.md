# Walking Alexandria in Phase 1B

These checks cover [the expanded ship](SHIP_EXPANSION.md) with the twelve existing Earth destinations. Phase 1A still has to assign permanent homes to the fragments. Keep the [sample save and its expected progress](../e2e/fixtures/README.md) intact for that migration.

## Repeating the journeys

Run `npm ci` and install the Playwright browsers. On macOS or Linux, build the game with its read-only test bridge, then run the ship journeys from the repository root.

```sh
npm run build:e2e
CI=true npm run test:e2e -- --workers=1 \
  archive-floor deck-restoration ship-directory whole-ship passage \
  ship-pointer ship-journey ship-speech ship-choices resume-aboard \
  destination-art earned-ending graphics
```

Use the default projects to include both motion settings and the Firefox and WebKit checks. The CI navigation tests use Canvas in Chromium. The graphics tests keep WebGL enabled. The release build disables the test bridge. Use the release build for listening checks because the test build silences the game mixer.

## Automated observations

Local runs used macOS 27.0.1, Node 26.15.0 and Playwright with Chromium 160, Firefox 162 and WebKit 27.2. Each journey starts in isolated browser storage. The 200% layout checks use a 512 × 384 CSS viewport, equivalent to doubling browser zoom in a 1024 × 768 window.

| Journey | Result |
| --- | --- |
| [Archive route](../e2e/archive-floor.spec.ts) | With 0, 18, 84, 105 and 147 pages, the same clicks reached the desk, Kit, the shelves, Felix, the pad and the glass passage. Together the saves cover the four lighting phases, the vaulted bridge, the rose window and the Dome of the Index. |
| [Directory](../e2e/ship-directory.spec.ts) and [direct travel](../e2e/whole-ship.spec.ts) | Here opened first. A guided walk stopped at the door. Going straight to a station left its actions available. Keyboard focus wrapped in both directions in all three browsers. |
| [Seven rooms](../e2e/ship-journey.spec.ts) and [mouse tour](../e2e/ship-pointer.spec.ts) | An empty shelf allowed a full circuit, a meal, a charm, a board preview, Kit’s handoff, a briefing and the fleet view. The wall stayed bare. The intercom paused with ten seconds left on entering the Bridge, including while the library was open. |
| [Speech and replay](../e2e/ship-speech.spec.ts) | The browser played the expected local clips for the cook, armorer, meal confirmation, board finishes, current and earlier briefings and Red’s report. Zero volume stayed silent during manual replay. |
| [Departure](../e2e/destination-art.spec.ts) and [return](../e2e/resume-aboard.spec.ts) | Cancellation and a failed load kept the starting stop. A successful remote trip showed the last steps onto the pad with motion enabled. A real return landed on the pad. Reloading on Earth kept recovered pages and started on the archive floor. A stale tab could not replace a newer save. |
| [East Branch twice](../e2e/ship-journey.spec.ts) | Returning with 22 pages unlocked the first full shelf briefing. Reloading on the second visit preserved page 23, the meal, charm, completed handoff and finish. |
| [Last page](../e2e/earned-ending.spec.ts) and [Kit’s bench](../e2e/ship-choices.spec.ts) | Leaving the archive immediately kept one earned ending. Manual replay remained available. The handoff and the red silk greeting each worked in either order. |

A [WebGL download check](../e2e/graphics.spec.ts) held the optional Bridge image while the player went to the pantry. After the image arrived damaged, the meal heading retained focus. The pantry stayed active and returning to the fleet window still opened the view.

## Release build inspection

I reviewed 56 browser captures at 1280 × 768. In Chromium I visited the central shelves, passage window, folding table, pantry counter, fitting bench, Red’s workbench and fleet window. Saves with 0, 3, 6 and 9 pages gave sunrise, day, sunset and night. I repeated the route in Canvas and WebGL with reduced motion. Both renderers kept the crew, exits, fleet and interaction prompts visible. The room and action labels matched the stops, and there were no failed downloads or browser errors.

Both `@production-controls` tests passed in an ordinary production build. The capture camera and test controls stayed unavailable. To repeat locally, run `npm run build`, start `npm run start`, then in a second shell run the following command.

```sh
PLAYWRIGHT_BASE_URL=http://localhost:8080 PLAYWRIGHT_PRODUCTION_CHECK=1 \
  npm run test:e2e -- --project=chromium --grep @production-controls
```

## Release audio

In a separate production build without the test bridge, headless Chromium ran with browser output muted. Web Audio probes measured decoded samples and gain changes. All seven room sounds reached the ship mixer. The music and engine continued through door, lift and directory trips. Nessa’s voice lowered both to 35% of their previous level and they recovered afterward. Disabling ambience left the music playing. Master volume zero silenced all three channels.

A delayed passage download stayed silent in the pantry. Six rapid stops produced only the final room’s cue. A damaged Vorbis response fell back to MP3. Kit’s restored thimble and the archive wren played separately. These checks verify the signal path. They do not measure how the mix sounds through a listener’s speakers.

## Findings from inspection

- In **Here**, the hidden Whole ship panel intercepted the end of the focus loop. Only the visible panel now participates. On macOS WebKit, use Option-Tab to include native buttons.
- With motion on and narration off, focus could arrive before “Soup packed” appeared. The accessibility tree now contains the full sentence when the dialog opens. Only the visible text types in.
- A failed save warning could disappear behind the confirmation. The warning now survives the dialog and a temporary board finish is labelled for this session. Reloading kept the last good save.
- The painted pancake, soup and magnifier extended beyond the initial pointer targets. Those objects and the outer edges of the two doors now lead to their respective stations.
- When the player chose a station activity, focus returned to the station name. It now goes to the new activity heading. A keyboard test walks the choices with Tab and checks focus on entry and on Escape. Automatic narration and screen reader live updates no longer compete over those selections.
- With a completed archive at 320 × 256, the folding table prompt covered the archivist. Moving it to the side on short screens left the archivist visible. At 512 × 384 it still fits beneath the table.

## Live screen reader check

**Pending.** Keyboard journeys, accessibility-tree inspection, axe and recorded audio playback are separate checks. A live macOS VoiceOver session still needs to confirm the spoken order, interruption and return of focus.

With VoiceOver on, start with game narration off and repeat with it on. Open **M**, hear the location and exits, and walk to the passage. Press **E** to open the door. Reach the lending dome and cancel a walk around the table. Visit all three side rooms and the Bridge. Check the current selection before confirming a change, then review **I**. Return an identified find at Kit’s bench and listen for the changed description. Resume at the Captain’s station, cancel departure and check the actions again. Repeat with muted sound and reduced motion. Record the browser, zoom, speech order and any missing or repeated lines.
