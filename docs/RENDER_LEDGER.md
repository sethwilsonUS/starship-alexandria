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

## Nocturne · 14 December 2026 UTC

The Archive now grows through four rooms. Every room has its own sunrise, day, sunset and night render. The [deck recipe](../scripts/lamplight-ship/README.md), [orbital weather](../scripts/lamplight-ship/ORBIT.md), [Earth sets](../scripts/lamplight-ruins/NOCTURNE.md) and [film](../scripts/lamplight-film/README.md) describe how to rebuild them.

We opened at 2767.69 CU with no active assignments. The previous sessions used an estimated 6.059 CU, leaving 43.941 of the approved 50 CU before this run. The table uses elapsed time from the start request through confirmed release. This includes transfer, setup and the unsuccessful launch. Times are UTC. The weather bake uses an outer interval of 30 seconds.

| Assignment | GPU | Start | Released | Seconds | CU/hour | Estimated CU |
| --- | --- | --- | --- | ---: | ---: | ---: |
| Resolution and sampling study | L4 | 04:09:41 | 04:13:29 | 228 | 2.73 | 0.172900 |
| Orbital weather | T4 | 04:10:35 | 04:11:05 | 30 | 1.32 | 0.011000 |
| Cinematic shots | L4 | 04:15:06 | 05:34:52 | 4,786 | 2.73 | 3.629383 |
| Eight sites | T4 | 04:18:29 | 04:35:17 | 1,008 | 1.32 | 0.369600 |
| Stopped launch, argument parsing | T4 | 04:35:39 | 04:36:26 | 47 | 1.32 | 0.017233 |
| Earthlight and wren | T4 | 04:38:37 | 05:04:32 | 1,555 | 1.32 | 0.570167 |
| Observatory pickup | T4 | 05:04:41 | 05:11:15 | 394 | 1.32 | 0.144467 |
| Room plates (garden, hearth) | T4 | 05:11:19 | 07:30:11 | 8,332 | 1.32 | 3.055067 |
| Room plates (orrery, rose) including disconnection | L4 | 05:35:02 | 06:47:10 | 4,328 | 2.73 | 3.282067 |
| Room plates (orrery) including disconnection | L4 | 06:47:19 | 07:03:56 | 997 | 2.73 | 0.756058 |
| Room plates (garden) | L4 | 07:04:02 | 07:26:12 | 1,330 | 2.73 | 1.008583 |

The new work totals **13.016525 CU** by time, or **19.075525 CU** including the earlier runs. The account balance fell by 12.19 CU during this pass to 2755.50 CU. That is 17.86 CU below the original balance of 2773.36. Several assignments ran together. Summing their individual observations of the same account would count some debits more than once. Using the larger cumulative figure leaves **30.924475 CU** within Seth’s allowance at close. The CLI reported zero active assignments and zero CU/hour, and the session list was empty.

### Resolution and lighting

We played three different silhouettes at 1,024 × 768 and 1,440 × 864. The conservatory left the horizon open. The central dial in the oculus was more legible than the busy crossing of the transept. We kept the open view for the homecoming, the flowers for the first dozen fragments, and saved the high ribs and glass for the fifth full shelf.

The L4 study kept the camera on the same 512 × 384 area of the crown and railing. All four outputs were downsampled to compare them at the scale of the game. The two columns of errors use the 8K version as a reference. They measure the combined change in resolution and sampling.

| Master width | Sample cap | Seconds | Mean absolute channel difference out of 255 | Channels differing by more than 5 |
| ---: | ---: | ---: | ---: | ---: |
| 4,672 | 96 | 12.152 | — | — |
| 4,672 | 256 | 18.764 | 2.211 | 9.40% |
| 6,424 | 320 | 41.044 | 1.289 | 2.36% |
| 8,176 | 384 | 77.545 | reference | reference |

Most of the visible gain survived at 6K. We kept 8K for the fine gold tracery against the coloured glass. The online request is one 2,336 × 1,312 room image plus the matching sky. A four-exposure set stays in the production archive.

### Render receipts

Checked the hashes of all **443 files across 30 jobs**. The Cycles device records all report an active GPU and OptiX. The cloud and aurora volumes use a separate CUDA kernel. Local composition studies and the neutral studio inspection views use no Colab units. Two L4 connections failed during job start, once before the clock-gallery sunset and once before garden sunrise. We confirmed the kernels had no output directories for those jobs, released the affected assignments and resumed from the first missing view each time. Elapsed costs include both interruptions. Other device requests that ran into capacity limits received no assignments.

| Source | Receipt | GPU | Files |
| --- | --- | --- | ---: |
| `scale` | `eedd5a4390` | L4 · OptiX | 5 |
| `orbit/production` | `ca2e9f9c29` | T4 · CUDA | 41 |
| `earth/production/dapple` | `6546d302f0` | T4 · OptiX | 103 |
| `earth/production/glass` | `fe7298e542` | T4 · OptiX | 99 |
| `earth/production/marks` | `58fe364ace` | T4 · OptiX | 5 |
| `earth/production/quay` | `25a87abf01` | T4 · OptiX | 3 |
| `earth/production/summit` | `7f90477ade` | T4 · OptiX | 3 |
| `earth/production/summit-initial` | `0b0dec5020` | T4 · OptiX | 3 |
| `earth/production/wear` | `899e98d7a3` | T4 · OptiX | 5 |
| `film/work/watch` | `fbcd5d8f37` | L4 · OptiX | 3 |
| `film/work/evening` | `220988c4ae` | L4 · OptiX | 3 |
| `film/work/signal` | `affa101145` | L4 · OptiX | 3 |
| `rooms/gleam` | `0230d8d9db` | T4 · OptiX | 27 |
| `rooms/wren` | `152b9cd2cb` | T4 · OptiX | 99 |
| `masters/garden/day` | `74f5e69d18` | L4 · OptiX | 2 |
| `masters/garden/night` | `2cd87271d8` | L4 · OptiX | 2 |
| `masters/garden/sunrise` | `d123c7bd1d` | L4 · OptiX | 3 |
| `masters/garden/sunset` | `2ac355a755` | T4 · OptiX | 2 |
| `masters/hearth/day` | `b676ca18d2` | T4 · OptiX | 2 |
| `masters/hearth/night` | `f90f0b05ba` | T4 · OptiX | 2 |
| `masters/hearth/sunrise` | `4a9ad57280` | T4 · OptiX | 8 |
| `masters/hearth/sunset` | `460283b651` | T4 · OptiX | 2 |
| `masters/orrery/day` | `80d6269a2a` | L4 · OptiX | 2 |
| `masters/orrery/night` | `43bef4a08d` | L4 · OptiX | 2 |
| `masters/orrery/sunrise` | `28a3c21c32` | L4 · OptiX | 3 |
| `masters/orrery/sunset` | `4c6d055016` | L4 · OptiX | 2 |
| `masters/rose/day` | `95b8e24563` | L4 · OptiX | 2 |
| `masters/rose/night` | `d2e0f46b8b` | L4 · OptiX | 2 |
| `masters/rose/sunrise` | `aa5f0c1f79` | L4 · OptiX | 3 |
| `masters/rose/sunset` | `b88c63b371` | L4 · OptiX | 2 |

### Visual checks

- Inspected the neutral elevations and the view through the game camera. The raised floor sits above a subfloor at −0.275 m. The bird’s feet curl around the perch below its pin. The light pass is deliberately cropped, so an uncropped studio copy was used to inspect the geometry too.
- Moved the reading case and adjusted the posts, balcony tips and planters. The sky and moving light stay behind the mullions. The shelf sockets have the same coordinates in every image. Testing at 32:9 and 200% browser zoom caught a prompt over the traveller’s legs and a camera that could outrun a northward walk.
- Reworked the Observatory cable towers after snow read as floating white bars. Moved the lighthouse and fountain behind the navigation outline. The placement audit covered 2,400 generated maps. The two animated Earth layers close on their starting frame before packing.
- The three new orbital shots contain 371 Cycles frames at 3,200 × 1,800. The flight home retains the continuous book animation. In the last colour pass we softened the brass behind the book, leaving the gilt wren in focus. A clean extraction of the source ZIP reproduced all five standalone MP4s byte for byte.

## The Fifth Light · 15 December 2026 UTC

Seth lifted the project CU cap for this pass. The starting balance was 2,755.50 CU with zero live sessions. The following conservative estimate includes allocation queues, setup, transfer and confirmed release, including an interrupted connection. All completed cloud plates used Blender 5.3.0, Cycles and L4 OptiX. Elapsed time is measured outside the command at 2.73 CU/hour. Billing can post later.

| Assignment | UTC start to release | Seconds | Estimated CU | Delivery |
| --- | --- | ---: | ---: | --- |
| 1691141eca | 04:33:21–04:34:44 | 83 | 0.062942 | Choir, 192 samples, 24.279 s |
| e05cfd5cce | 04:40:28–04:46:59 | 391 | 0.296508 | Locket and cylinder, 96 outputs |
| 30c6482b87 | 04:47:07–04:51:50 | 283 | 0.214608 | Six more keepsakes, 25 outputs |
| 1c3459962b | 04:55:05–04:57:53 | 168 | 0.127400 | Connection lost during setup, no render, release confirmed |
| a31826fba7 | 04:58:02–05:01:20 | 198 | 0.150150 | Harbour, 160 samples plus a two-sample matte, 33.908 s |

Total time 1,123 seconds, **0.851608 CU**. The earlier refused concurrent request 381660fb24 created no assignment. With 19.075525 CU for Nocturne, this puts the two passes at 19.927133 CU, leaving 30.072867 CU on the former 50 CU reference. The immediate post-render check reported 2,755.44 CU, zero active assignments, zero hourly rate and no live or tracked sessions. The balance change and the elapsed estimate overlap.

The [harbour](../scripts/fifth/README.md) passed four file hashes and a four-angle Metal inspection. Its 204,276 triangles include the submerged ends of the mooring piles at −0.2188 scene units. Only a 142,538-byte painting and a small animated light canvas are needed on the landing. We kept the deeper composition and retired the isolated tower and boats from that view. The [choir](../scripts/fifth-choir/README.md) retains the arch and wet sill. Its underwater roofs, the binding table and the ferry floor deliberately cross the studio ground plane. The [bench](../scripts/fifth-bench/README.md) includes a closer local Metal lid retake. The [film](../scripts/fifth-film/README.md) used Metal plus the original ship renderer. The cup, print, school drawing, score, reader and audio used local tools. No new cast lines were recorded for this release.

## Neighborhoods · 15 December 2026 UTC

The [four neighborhood destinations](../scripts/lamplight-ruins/README.md#around-the-neighborhood) share 80 new miniatures. The continuity review put the last two books under the shop sign, opened up the rails, scattered the desks around a leak and gave the pottery studio a clay floor and drying shelf. The continuity render used Blender 5.3.0, OptiX and 128 Cycles samples. Job `29cdf3f37f` rendered the 4,096 × 2,432 material pass and 2,048 × 1,216 normal pass in 52.48 seconds. The game loads the two [packed atlases](../public/lamplight/ruins/neighborhoods.json) at 2,048 × 1,216.

The first two passes and one interrupted connection used an estimated 0.2362 CU. The continuity pass added 161.1 seconds of assigned time, or about 0.0895 CU. A fifth assignment added the circulation desk with its paw-stamped receipt printer. Job `f11e96dfb2` rendered both passes in 53.66 seconds on an L4 with the same settings. The isolated desk stood on all four feet in the local inspection at 1,846 triangles. Its 121.98 seconds of assigned time added 0.0678 CU.

The library now has three wider chestnut boards per block. The grain turns at each joint to preserve the weave. Across the three floor tiles the standard deviation of eight-bit grayscale values fell from 31.3 to 6.4, while the mean moved from 103 to 104. L4 job `f1bd3a5586` rendered both passes in 52.6 seconds. We replaced only `tileParquet0` through `tileParquet2` in the packed sheets and verified the other 77 frames were pixel-identical to the printer pass. An isolated panel sat at 0 m in the four-angle inspection at 1,308 triangles.

The final 151.84 seconds of assigned time added 0.0844 CU, bringing the colab-force estimate for all six assignments to **0.4779 CU**. The last balance check showed 2,754.33 CU and zero active assignments. The [destination paintings and Haven](../scripts/lamplight-objects/README.md), [survivor portraits](../scripts/lamplight-cast/README.md) and [ambience](../scripts/lamplight-ambience/bake.py) were drawn or synthesized locally.

## East Branch film · 16 December 2026 UTC

The [opening](../scripts/lamplight-film/README.md#the-late-watch) and both East Branch trailers share a new lighthouse sweep. Colab job `d44e3410ca` rendered 126 frames at 1920 × 1080, 30 fps and 64 samples on an NVIDIA L4 with Blender 5.3.0 and Cycles OptiX. The lamp stays inside the steel cage. The light catches the edge of the railing as it turns. The packed scene, frame timings and take matched all three hashes in the receipt. The take’s SHA-256 is `e1f2badff8430c5a2f114b2dcfde4b929c108fcf3466eae41f778f4a08c34fbc`.

Colab Force estimated 1.4042 CU for 2,527.56 seconds of assigned time, including 2,417.58 seconds in Blender. The earlier printer insert for the trailer used 1,165.13 seconds on an L4 under job `fbd2a75a13`. The final balance check showed 2,751.82 CU and zero active assignments. Both 720p game encodes kept all 660 frames, the original audio streams and all eleven caption cues.

## Haven’s things · 16 December 2026 UTC

The food and water, litter tray, mouse and yarn occupy four spare rectangles at the end of the [neighborhood atlas](../scripts/lamplight-ruins/README.md#around-the-neighborhood). Blender 5.3.0 job `d9832da8b9` used the local M2 Max with Cycles Metal. The 128-sample color and eight-sample normal passes took 50.198 seconds together. Both sets of 80 earlier frames retain their exact coordinates and pixel values. The two PNG files grew by 47,854 bytes in total.

The packed rows sit at different heights to isolate their shadows. At their individual origins the four models passed the local four-angle inspection at 22,368 triangles together. The lowest point was the tip of the felt mouse’s tail, 0.0021 m below the plane, less than one projected pixel.

Colab declined the L4 request `0508da0a98` with HTTP 503. The CLI estimated 0.1070 CU for the failed request’s elapsed time. The account showed 2,751.59 CU before and after, with no active assignments or sessions. All rendering and inspection completed locally.
