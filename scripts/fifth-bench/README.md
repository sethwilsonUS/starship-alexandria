# Kit’s workbench

Open the ship library, choose Curiosities and examine any recovered object. The old illustrated catalog remains the first view. All 17 close-ups load on demand. Open the locket from its front to see the hinge in motion. Turn the key on the music box to hear the cathedral answer. Escape returns to the same catalog entry.

## Studio files

The studio archive mirrors the repository layout. In `.asset-cache/fifth/bench/`, open the Blender files in `pair` and `collection2` to edit any still. Film frames are built by `bench.py`. The wedding portraits and ship drawing are packed into the scenes and come from the game’s own `public/lamplight/keepsakes` illustrations. The letter and inscription follow `public/content/artifacts.yaml`. All meshes, lights and procedural finishes were built for this pass.

The 55 mm camera sits at (0, −3.85, 7.7), aimed at (0, 0, 0.26). This is an enlarged macro set. The 1.8 m scale pillar in the inspection sheets measures the studio model. The locket camera moves to 50 mm at the top of the hinge’s arc to keep the lid in frame. Only the finished WebP stills and silent WebM and MP4 clips ship to the browser.

The cylinder makes one revolution in 64 frames at 16 fps. The seven pin contacts at 0, 0.5, 0.75, 1.5, 2, 2.25 and 3 seconds follow `strike` in `src/game/audio/resonance.ts`. The first and last note are the basin’s B-flat. The other keepsakes use brief filtered handling sounds. The watch remains stopped at 3:47. Reduced motion uses stills, and all sound runs through the game’s effects and narration controls. The old illustration and text remain available if the large image fails.

## Rebuild from the supplied renders

Run commands from a clean project checkout with dependencies installed, including Sharp, and FFmpeg with libx264 and libvpx-vp9. The archived build used FFmpeg 9.0.2. Copy the archive’s `.asset-cache/fifth/bench` folder into the same location in the checkout. Verify the archive with `shasum -a 256 -c SHA256SUMS` from its root before editing.

```sh
node scripts/fifth-bench/pack.mjs pair collection2 lid
```

The packer checks each input against its job’s SHA-256 manifest, requires an accelerated render and checks for contiguous frames. Keep `lid` last. It supersedes the first take with a wider view during the swing.

## Render again

Use Blender 5.3.0 and colab-force. These commands create new job directories. Confirm available credits and run the two L4 jobs in sequence. Verify the backend in each `cycles.json` and check for active sessions after each job. For a small local framing test, use `--target local` with `--arg preview` on an accelerated machine.

```sh
d=.asset-cache/fifth/bench
node scripts/fifth-bench/photographs.mjs
colab-force usage
colab-force session list
colab-force blender-run scripts/fifth-bench/bench.py --target colab --gpu L4 \
  --input "$d/inserts" --arg locket --arg music-box --arg motion --out "$d/new-pair"
colab-force session list
colab-force blender-run scripts/fifth-bench/bench.py --target colab --gpu L4 \
  --input "$d/inserts" --arg pocket-watch --arg glasses --arg drawing --arg letter \
  --arg pressed-flower --arg chess-piece --out "$d/new-six"
colab-force usage
colab-force session list
scripts/fifth-bench/inspect.sh new-pair
scripts/fifth-bench/inspect.sh new-six
node scripts/fifth-bench/pack.mjs new-pair new-six
```

The current script includes the revised camera. To reproduce the separate Metal retake on an Apple GPU, run the following after rendering the pair.

```sh
COLAB_FORCE_ALLOW_METAL=1 colab-force blender-run scripts/fifth-bench/bench.py \
  --target local --input "$d/inserts" --arg locket --arg motion --arg lid-only --out "$d/new-lid"
node scripts/fifth-bench/pack.mjs new-lid
```

Inspection makes temporary duplicates without the lamp and desk. Review each `inspection/*/inspect-summary.md` and its four-view `contact-sheet.png`, then check the in-game framing at normal and enlarged text sizes. For keyboard, saved item, accessibility and playback tests, set `PLAYWRIGHT_BASE_URL` to an isolated E2E server and run `npx playwright test e2e/bench.spec.ts`.

## Render record

On 15 December 2026 UTC, the 128-sample stills were rendered at 1760 × 1100, the 26-sample clips at 960 × 600. Both L4 sessions used OptiX and were released. One simultaneous allocation request was refused and produced no assignment. After each successful run the session check found no active assignment or tracked runtime. The estimates below include setup and downloads at 2.73 CU per hour. They are conservative wall-clock estimates. Platform billing can lag.

| Job | Device | Verified files | Render time | Wall time | Estimated CU |
| --- | --- | ---: | ---: | ---: | ---: |
| pair, e05cfd5cce | L4 | 96 | 211.627 s | 391 s | 0.296508 |
| collection2, 30c6482b87 | L4 | 25 | 104.359 s | 283 s | 0.214608 |
| lid, c9c30a7046 | M2 Max | 22 | 37.848 s | local | 0 |

The 17 isolated studies passed the grounding, scale, geometry and size checks. Their largest mesh assembly was the music box at 69,728 triangles. The packaged gameplay images are 1280 × 800.
