# Memory across expeditions

Rapid trips to the Ruined Scriptorium exposed an interrupted audio fade when narration was off. The fix released the old loops. That explains one specific leak. We still do not know why WebKit process memory grew in the longer stress test.

## Repeating the journey

Use a local production build with the normal audio mixer. Install the Playwright browsers, run `npm run build` and start `npm run start`. Run each [expedition check](../scripts/performance/expeditions.mjs) separately in another shell.

```sh
node scripts/performance/expeditions.mjs --browser webkit
node scripts/performance/expeditions.mjs --browser webkit --gc
node scripts/performance/expeditions.mjs --browser webkit --gc --quiet --trips 12
node scripts/performance/expeditions.mjs --browser firefox --gc --trips 12
node scripts/performance/expeditions.mjs --browser chromium --gc --trips 12
node scripts/performance/expeditions.mjs --browser webkit --full-motion --trips 3
```

Each run uses disposable browser storage, Standard graphics, a 1440 × 900 viewport and keyboard controls. The [test output guard](../scripts/performance/silence.mjs) mutes media elements and routes Web Audio through zero gain inside the test page. Playback code still runs. System volume stays unchanged. The archivist steps off and back onto the pad twice, returns empty-handed and waits for the beam to finish. The default 100 trips use reduced motion, an eight-second rest every 25 trips and 15 seconds idle at the end. Use `PLAYWRIGHT_BASE_URL` for a different local port. The `--quiet` option also disables automatic narration in the game while leaving music and ambience enabled.

Each output line is JSON. For a quick check, compare the first sample with the final line. Keep comparisons within the same engine and build. Trip time includes deliberate pauses and automation overhead. Movement times run from keydown to the pad status changing and to the next animation callback. Neither measures physical display latency.

- The default run leaves garbage collection to the browser. The `--gc` run requests collection at the first, every 25th and final return and after idle. Weak references can include objects awaiting collection.
- Canvas pixels describe dimensions. Net texture handles count creation minus explicit deletion. Neither estimates actual GPU memory. Chromium also reports heap and backing bytes and listener counts.
- Player counts include audio elements for cues. Outstanding Web Audio sources are grouped by rounded buffer duration, including scheduled playback. Phaser can schedule a second source for each loop. Short sounds can still be finishing at a return.

## What the checks found

The baseline was release 61b1c95 on macOS 27.0.1, Apple M2 Max. The following measurements used a development version of the journey with additional Inspector and process sampling. The checked-in script uses public Playwright APIs. For a native Safari comparison, use a muted tab in a disposable profile, repeat the same route and take Web Inspector heap snapshots at matched returns and after idle. Record WebContent and GPU residency separately in Activity Monitor. The measurements here used Playwright WebKit 27.2, outside Safari’s browser UI.

### Interrupted fades

With narration off, we took WebKit Inspector snapshots after requesting collection at returns 1 and 12 and after ten seconds idle. We followed Phaser’s sound manager to its sounds array and counted objects holding both a source and a scheduled loop source.

| Release | First return | Twelfth return | After idle |
| --- | ---: | ---: | ---: |
| Before cleanup | 4 | 5 | 5 |
| With scene shutdown cleanup (18eaae2) | 2 | 2 | 2 |

Before cleanup, three entries still referenced the same decoded buffer after idle. The first trip’s source pair for another entry also survived all twelve returns. When a scene closed before its fade timer finished, outgoing loops could miss their release. With cleanup, only the two expected loops remained and all 48 pad changes still registered. The comparison build also includes the focus recovery change. These counts measure remaining objects, without assuming that each source was audible. Both runs used reduced motion.

### Longer sessions

WebKit with narration on registered all 400 pad changes in both 100-trip runs. The table shows macOS resident MiB sampled by process ID for the page and GPU processes individually. These process sizes can include shared pages. Times are median round trips in seconds for trips 2–5 and 97–100.

| Collection | Page at 1 / 100 / idle | GPU at 1 / 100 / idle | Early / late |
| --- | ---: | ---: | ---: |
| Browser managed | 857 / 1,622 / 1,622 | 191 / 520 / 506 | 1.26 / 1.41 |
| Inspector checkpoints | 961 / 936 / 947 | 184 / 201 / 177 | 1.26 / 1.24 |

The Inspector run used WebKit’s `Heap.gc` and `Heap.snapshot` at returns 1, 25, 50, 75, 100 and after idle. The sum of reported node sizes was 419, 414, 415, 415, 415 and 416 MiB. This includes 305 MiB attributed to the WebGL context and 51 MiB to decoded audio. Do not add these figures to process residency. Each snapshot showed one registration per game scene, 204 scene property references, 339–340 occupied event names across emitters and 86 net textures. The inactive exploration scene held the last expedition’s skylight image wrappers through its ruins cleanup closure. Later expeditions replaced that set.

### Input and collection across browsers

These runs requested collection at checkpoints. Compare trips 2–5 with the final four. The pad column gives the median of each trip’s second-fastest response among four steps, timed from the key event timestamp. The player counts are live audio elements at the first return, last return and after idle.

| Engine | Trips | Narration | Median trip in seconds | Pad response in ms | Players |
| --- | ---: | --- | ---: | ---: | ---: |
| WebKit 27.2 | 100 | On | 1.26 → 1.24 | 3 → 2 | 1 / 1 / 0 |
| WebKit 27.2 | 12 | Off | 1.26 → 1.25 | 3 → 2 | 0 / 1 / 1 |
| Chromium 160, Metal | 12 | On | 1.24 → 1.24 | 0.95 → 0.95 | 1 / 1 / 0 |
| Firefox 162 | 12 | On | 1.27 → 1.22 | 2 → 2 | 5 / 24 / 1 |

All 48 movements registered in each short run. The Firefox player count fell after ten seconds idle. Chromium’s collected JavaScript heap went from 15.0 to 16.6 MiB over twelve returns with 692 listeners and 17.9 MiB of backing storage at both checkpoints. Firefox exposed no comparable heap counter here. Both engines settled at 86 net textures and twelve observed canvases totaling 1,901,107 pixels after idle. The original full-motion WebKit control registered all 112 steps across fourteen trips at a median 30 fps.

**Next check.** Repeat the paired runs on the same Safari version with an allocation timeline during slow play. Look for native memory that grows across collections while game object counts remain steady. Collection and inspection perturb residency, and timing varies with machine load. The measurements do not establish why the original process footprint grew. Avoid forcing collection in the game.
