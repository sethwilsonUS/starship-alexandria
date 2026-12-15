# Illustrated reading copies

Run `node scripts/fifth-reader/performances.mjs` at the repository root to rebuild the three SVGs in `public/fifth/reader/`. The script uses Node's filesystem API alone. It reads the original 320 × 400 bookplates in `public/lamplight/plates/`. If the source artwork changes, check the layer boundaries and inspect all three scenes before accepting new output.

| Reading copy | Action | Last moving detail |
| --- | --- | --- |
| Poems by Emily Dickinson | The bird holds the branch, closes its eye in the gust, and opens its beak for three notes. | The last note fades at 3.81 seconds. |
| The Secret Garden | A robin drawn from the Dickinson bird pushes off. A clod falls away from the original key. | The robin clears the arch by 2.59 seconds, leaving the rusty ring exposed. |
| The Wind in the Willows | The original boat, oar and shadow glide behind the willow. | The last stroke of the wake disappears at 4.74 seconds. |

The SVGs run once. All three are silent. The reader's voice, edition text, type controls and source links remain in `BookDetail`. The original stills remain the shelf art and the fallback. `ReaderCover` fetches one performance only when its book is open and the player allows motion or explicitly chooses **Play illustration**. Each replay uses a fresh object URL so WebKit restarts the SVG clock. Closing the reader, changing motion preferences or replaying releases the previous URL.

## Verification

Run `npx playwright test e2e/reader-plates.spec.ts --project=chromium --project=chromium-motion` with `PLAYWRIGHT_BASE_URL` set to the isolated E2E server. The tests use throwaway browser storage. They cover keyboard replay, motion changes, fallback, reading position, source text and Gutenberg links with 200% type in a 512 × 384 CSS viewport.

For a browser zoom check, use a 1024 × 768 viewport at 200% browser zoom, then set the reader to 200% with four presses of A+. From the ship, press **L**, find a recovered book and open a fragment. From **Close reading view**, Tab through the reading region to the illustration button. Press Enter or Space. Confirm that the picture alone moves, focus stays on the button and Escape returns to the same fragment in the library. Test **Home** and **End** with focus on the reading region.
