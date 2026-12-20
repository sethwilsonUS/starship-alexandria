# Measuring sustained play

Compare each browser with itself. Log the release, browser version, display rate, measured frame intervals, renderer, narration and motion settings. Use a fresh context for each trial and run one trial at a time. The first trip after launch includes work that repeat trips avoid.

## Run a release build

Install the Playwright browsers, run `npm run build` and then `npm start`. From another shell, run the [ship journey](../scripts/performance/ship.mjs) against localhost. Use `PLAYWRIGHT_BASE_URL` for a different local port. For a historical comparison, keep this checkout for the runner and serve the older release from another directory.

```sh
for browser in chromium firefox webkit; do
  node scripts/performance/ship.mjs --browser "$browser"
  node scripts/performance/ship.mjs --browser "$browser" --mode focus
done
node scripts/performance/ship.mjs --browser chromium --canvas --reduce --quiet
node scripts/performance/ship.mjs --browser chrome --graphics enhanced
node scripts/performance/ship.mjs --mode interruptions
node scripts/performance/ship.mjs --mode tour --complete
```

The default is WebKit at 1440 × 900, 2× pixel density, Standard graphics, full motion and automatic narration. Each run loads a disposable returning player's save. The [test page](../scripts/performance/silence.mjs) mutes media elements and sends Web Audio through zero gain. The release mixer and recorded clips still run. System sound, other tabs and saved games stay untouched. Muting can affect autoplay policies. Neither a resolved play request nor a measured buffer proves what a player hears.

| Mode | What it checks |
| --- | --- |
| smoke | Click through the directory, tour all seven rooms, interrupt two conversations, open the inventory, hold Right and take a guided walk from desk to pad, land at the Scriptorium and return. |
| focus | Alternate three ordinary and three refocused crossings per route. A child frame takes focus and gives it back. Check trusted blur and focus events, arrival and the absence of a surprise dialog. |
| interruptions | Make 456 direct hops and open 513 menus. Count distinct players asked to play voice clips separately from cues. The old release should fail the two-player check after printing its timings. |
| tour | Repeat the circuit for at least six minutes. Compare the first and last five laps and allow time for Venn's intercom off the Bridge before departing. The complete save uses every fragment in the book manifest. |

JSON output uses milliseconds. Each menu sample starts in the keydown handler and ends when a dialog appears in the DOM. The next animation callback gives another measure of delay. Neither includes the physical keyboard or display. Frame samples use animation callbacks independently of Phaser. Walks end at the accessible Transporter action. Holding Right reaches its range sooner than a guided walk reaches its centre. The two tour medians appear in that order.

Repeat flagged runs. Check a focus difference over 10%, a late walking slowdown over 10% or a menu delay increase exceeding an early 95th-percentile frame. Review smaller, repeatable changes too. Compare ordinary crossings across builds to catch a slowdown common to both conditions. The [controlled clock regression](../e2e/ship-focus.spec.ts) belongs in CI. Real-time performance comparisons depend on the environment.

## What changed

The reference release was 61b1c95. The desktop measurements used macOS 27.0.1 on an M2 Max with a 30 Hz display. Browser callbacks can run at a different rate from the display.

### Returning focus

At 30 fps the original WebKit held walk took 2.39 seconds normally and 4.47 after refocus. The guided walk took 2.83 and 4.86 seconds. Phaser 4.3 capped each of the next 120 frame deltas at 16.7 ms. The [game configuration](../src/game/main.ts) now guards two frames. It keeps smoothing, stall protection and the existing 60 fps target.

Feeding the installed Phaser clock controlled intervals for roughly three seconds gave these totals after focus, in milliseconds. This isolates clock behaviour from hardware refresh. A separate sequence including two-second stalls still kept each smoothed step under 18 ms.

| Frame intervals in ms | Elapsed | Before | After |
| --- | ---: | ---: | ---: |
| 33.33 | 3000 | 1500 | 2892 |
| 16.67 | 3000 | 3000 | 3000 |
| 8.33 | 3000 | 3000 | 3000 |
| Alternating 17 and 49 | 3036 | 1533 | 2922 |
| Repeating 8, 8, 17, 33 and 50 | 3016 | 1754 | 2954 |

### Short journey on the combined release

With narration and full motion, each browser completed the same circuit in WebGL and returned from Earth. These are single crossings in ms on the same Mac. The Chromium run used headless rendering. The reported rate measures callbacks during the circuit.

| Engine | Mean fps | Frame p95 | Menu p95 | Next callback p95 | Held | Guided |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| WebKit 27.2 | 29.9 | 35 | 6 | 31 | 2391 | 2812 |
| Firefox 162 | 29 | 34.2 | 2 | 32 | 2392 | 2824 |
| Chromium 160 | 37 | 33.4 | 1.2 | 5.9 | 2378 | 2784 |

### Interrupted narration

On the combined release (18eaae2, 35700d6 and 5fed412), the WebKit stress route used two voice players for 456 hops and 513 menus. The same route requested playback on 1,429 distinct players before the changes. That measures churn. The number still alive after collection is a different question. The 95th-percentile menu delay changed from 3 to 2 ms, the next animation callback from 35 to 33 ms and frame intervals from 45 to 34 ms at that percentile.

A shorter check alternated M and I twenty times, talked to Kit four times and played the inventory in full. All three engines went from 29 distinct players to two for 29 starts. With narration disabled there were no voice starts. The 95th-percentile menu delay stayed at or below 2 ms in all twelve runs. Times below in ms use the first resolved play request after each key, with the same nearest-rank percentiles as the journey script.

| Engine | Menu speech median | Menu speech p95 | Kit median | Range of three inventory gaps |
| --- | ---: | ---: | ---: | ---: |
| WebKit | 50 → 37 | 73 → 78 | 38 → 32 | 1–5 → 0–1 |
| Firefox | 4 → 5 | 6 → 12 | 7 → 6 | 0–1 → 0 |
| Chromium | 56.3 → 56 | 158.6 → 140.9 | 176.4 → 172.8 | 24.5–25.4 → 26.9–32.4 |

Reusing players bounded allocations. Speech timing varied. Repeat the longer pauses on Chromium before drawing conclusions from three intervals.

### Departures

Waiting for destination selection defers 41 images. Together their files weigh 12.2 MiB. One RGBA8 copy would take about 122 MiB, an estimate of pixel storage. The [expedition memory investigation](EXPEDITION_MEMORY.md) reports measured process sizes, collection and interrupted audio fades separately.

Medians in ms from two cold runs per build and profile, comparing 61b1c95 with d2f5d3b. These used Standard graphics, WebGL, 1440 × 900 at 1×, narration on and reduced motion. The slower profile added 100 ms plus 1 ms per 5,000 compressed bytes independently to each image. First landing starts at navigation and includes immediate departure to East Branch. Repeat starts at site selection in the same session.

| Browser | Profile | Ship controls | First landing | Repeat |
| --- | --- | ---: | ---: | ---: |
| Chromium 160 | Local | 1059 → 562 | 1304 → 1178 | 72 → 82 |
| WebKit 27.2 | Local | 1130 → 720 | 1386 → 1106 | 42 → 52 |
| Firefox 162 | Local | 1102 → 658 | 1361 → 1090 | 68 → 69 |
| Chromium | Slower | 982 → 721 | 1422 → 1884 | 73 → 67 |
| WebKit | Slower | 1200 → 824 | 1560 → 1892 | 36 → 38 |
| Firefox | Slower | 1105 → 888 | 1512 → 2148 | 106 → 59 |

Immediate departure on the slower profile shifted some wait to the first landing. All twelve sites and Surprise loaded in WebGL and Canvas. Firefox sometimes reused a damaged HTTP 200 image on Retry. A follow-up gave only the failed image a fresh URL on retry. All four Firefox retries then succeeded across the two profiles.

## If lag returns

Capture a timeline during the slowdown. Record focus and visibility events, raw frame intervals, Phaser deltas, movement and menu response, live media, and the page and GPU processes separately. Include tab and app switches in a native Safari check, first with narration on and VoiceOver off. Record listening and assistive technology results separately from silent automation. A missing focus event and a game that slows despite uninterrupted focus deserve separate traces.
