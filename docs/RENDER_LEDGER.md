# After the deluge · render ledger

13 December 2026 · Blender 5.3.0 · Cycles

## Compute

The balance fell by **5.08 CU**. The check at 14:39 UTC confirmed zero active GPU assignments. Both named sessions were released. The local Metal runs use no Colab units.

| Assignment | Start UTC | Stop confirmed UTC | Seconds | CU/hour | Estimated CU |
| --- | --- | --- | ---: | ---: | ---: |
| T4 | 12:54:17 | 14:34:37 | 6,020 | 1.32 | 2.207 |
| L4 | 13:18:36 | 14:22:57 | 3,861 | 2.73 | 2.928 |

Elapsed time at the observed rates gives **5.135 CU**, including startup, scene preparation, retakes, encoding, transfers and warm time. The provider posts debits in batches. Session intervals overlap and balance readings cover both devices. Adding the balance changes from individual jobs would double count part of the work.

The timed renders below account for about **4.685 CU** of the session estimate. Each estimate multiplies only the time spent rendering by the observed hourly rate. Sample counts are maximums for adaptive passes. The atlas includes an eight-sample normal pass. All cloud jobs in this table reported GPU mode, OptiX and the specified NVIDIA card. The local control reported Metal. Every delivered job file was checked against its SHA-256 receipt. For the five final sequences we also checked contiguous per-frame timing records.

| Record | Pass | Device | Sample cap | Render seconds | Approx. render CU |
| --- | --- | --- | ---: | ---: | ---: |
| 1 | Glasshouse · local reference | Metal | 64 | 11.690 | 0.00000 |
| 2 | Glasshouse · capacity fallback | T4 | 64 | 45.257 | 0.01659 |
| 3 | Glasshouse · matched reference | L4 | 64 | 10.086 | 0.00765 |
| 4 | Rotunda · first lighting study | T4 | 256 | 388.985 | 0.14263 |
| 5 | Rotunda · hanging lamp | L4 | 256 | 87.431 | 0.06630 |
| 6 | 53 damage pieces + normals | L4 | 128 | 32.687 | 0.02479 |
| 7 | Deck · four phases and five detail passes | T4 | 256 | 1,516.247 | 0.55596 |
| 8 | Orbit · first two UHD proofs | L4 | 128 | 38.283 | 0.02903 |
| 9 | Orbit · first cut, 168 frames | L4 | 32 | 373.495 | 0.28323 |
| 10 | Orbit · revised UHD pair | L4 | 128 | 36.204 | 0.02745 |
| 11 | Orbit · 168 frames | L4 | 32 | 374.005 | 0.28362 |
| 12 | Flooded city · 126 frames | L4 | 24 | 1,035.725 | 0.78542 |
| 13 | Cloud dive · 42 frames | L4 | 24 | 1,061.657 | 0.80509 |
| 14 | Binding and gallery · 144 frames | T4 | 32 | 2,210.617 | 0.81056 |
| 15 | Athenaeum · 106 frames | T4 | 32 | 1,690.513 | 0.61985 |
| 16 | Book and gallery · UHD pair | L4 | 128 | 91.765 | 0.06959 |
| 17 | Lantern · UHD | L4 | 128 | 46.809 | 0.03550 |
| 18 | Ferry and clock tower · UHD | L4 | 128 | 160.264 | 0.12153 |

The first L4 request met a capacity error. G4 and H100 were also unavailable. The T4 handled production while an L4 became available. A missing output argument ended the initial deck job before rendering. Two dropped connections required retries on the same L4. Time within active sessions is included above. The two previous dawn passes and the first rotunda lighting study are included even though they were replaced.

## What survived at game size

### The Athenaeum

The Apple M2 Max and L4 used the same glasshouse scene, camera, material setup, seed 1508 and fixed 64 samples at 1,792 × 1,008. At 11.690 and 10.086 seconds respectively, the L4 was 1.16 times as fast on this scene. The mean absolute channel difference after compositing over `#101d30` was 0.062 on a scale of 0 to 255. This small test still favors local layout iteration. The benefit of the cloud was running full sequences and supersampled sets while the local machine worked on the game.

At 4,480 × 2,520, individual cracks and ripples read clearly. At 336 × 189 the important changes were the holes in the glass dome, the dark waterline and a bright, readable source in the arch. We replaced a wash of orange with a caged lamp suspended beneath a brass compass. A smaller lamp lights the books to the left. The browser receives a 672 × 378 WebP. The [ruins build](../scripts/lamplight-ruins/README.md) also covers the 53 additional pieces shared across eight sites.

### The orbital archive

The original [deck](../scripts/lamplight-ship/README.md) used four 2,880 × 1,728 lighting renders with matching crops for the manuscript, galleries, bridge and crown. Light advances every three recoveries. Key architectural milestones occur at 7, 21, 42, 84 and 147. Today’s 155 fragments fill seven shelves and eight places on the eighth. The 1,000-fragment study exercises later lamps and paging with synthetic data.

### Film and motion

Five new 1,920 × 1,080 Cycles shots supply 586 frames at 30 fps. The first orbit was re-rendered to keep the ship’s exhaust continuous. Six additional 3,840 × 2,160 frames preserve details of the ship, flooded city, glasshouse and binding. The cut combines Cycles, existing Metal views, recorded play, the original radio performances and an extended score. The [film guide](../scripts/lamplight-film/README.md) includes the rebuild steps. Only the on-demand 720p opening ships with the game. A browser requests one of the two formats, about 7.5 MB, after the player chooses the film. Excluding this optional film folder, the files in `public/lamplight` shrank from 28.86 MB to 26.90 MB compared with the previous release.

## Follow-up renders · 14 December UTC

| Pass | Job | Device | Output |
| --- | --- | --- | --- |
| Wren glide | `9c4be96d4f` | L4, OptiX | 46 frames |
| Shelf approach | `cce53da27f` | L4, OptiX | 22 frames |
| Two-story gallery | `932711551c` | L4, OptiX | Four 4,672 × 2,624 exposures and five detail layers |

The glide session ran from 01:56:28 to 01:59:52 UTC (204 seconds). The approach ran from 02:00:51 to 02:04:04 UTC (193 seconds). The two sessions total 397 seconds, about 0.301 CU at 2.73 CU/hour. The desktop edit reuses the approved animation. All 21 game clips were recaptured, including the new crew and the handoff from the transporter to the shelf.

For the gallery the L4 ran from 02:30:39 to 02:44:20 UTC. The 821-second session cost approximately 0.623 CU at the same rate, including 748.93 seconds of Cycles rendering (0.568 CU, 256 samples maximum). The immediate balance difference was 0.53 CU. Including the original sessions above gives an estimated total of 6.059 CU. All three follow-up sessions have ended.

The gallery receipt verifies eleven files including the editable scene and render metadata. Four-angle inspection covered the floor extensions, ladder, dome and hanging lights. The subfloor sits below the walking plane by design. Canvas and WebGL checks covered empty shelves, a full collection, the synthetic 1,000-fragment case and paging during a book’s flight.

## Visual review

- Checked the Blender contact sheets and the game camera separately. Single-object warnings about origin, height, triangle count and source file size also apply to complete sets, off-axis atlas pieces, foundations under water and large fog volumes. These scenes are baked to images or film. The game loads no Blender meshes.
- Checked lamps and candles in 150 generated maps per site. Across 1,200 maps, all 8,452 placements were on walkable dry ground, clear of occupants and at least 20 artwork pixels from other detail anchors. The sweep caught repeated lamps, candles under clues and lights in shallow water before the final run.
- Compared Canvas and WebGL. Canvas now colors the warm lamps, cool projector and stained glass even when it ignores sprite tints. Checked the last-page salute with the camera moving, with reduced motion, paused in Options and at 200% browser zoom.
