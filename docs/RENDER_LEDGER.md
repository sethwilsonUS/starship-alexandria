# After the deluge · render ledger

13 December 2026 · Blender 5.3.0 · Cycles

## Compute

We timed two Colab sessions from startup to release. Both include scene preparation, retakes, encoding, transfers and idle time. Some of the work ran in parallel.

| GPU | Session seconds |
| --- | ---: |
| T4 | 6,020 |
| L4 | 3,861 |

The table below measures only render time. Sample counts are maximums for adaptive passes. The atlas includes an eight-sample normal pass. All cloud jobs in this table reported GPU mode, OptiX and the specified NVIDIA card. The local control reported Metal. Every delivered job file was checked against its SHA-256 receipt. For the five final sequences we also checked contiguous per-frame timing records.

| Pass | Device | Sample cap | Render seconds |
| --- | --- | ---: | ---: |
| Glasshouse · local reference | Metal | 64 | 11.690 |
| Glasshouse · capacity fallback | T4 | 64 | 45.257 |
| Glasshouse · matched reference | L4 | 64 | 10.086 |
| Rotunda · first lighting study | T4 | 256 | 388.985 |
| Rotunda · hanging lamp | L4 | 256 | 87.431 |
| 53 damage pieces + normals | L4 | 128 | 32.687 |
| Deck · four phases and five detail passes | T4 | 256 | 1,516.247 |
| Orbit · first two UHD proofs | L4 | 128 | 38.283 |
| Orbit · first cut, 168 frames | L4 | 32 | 373.495 |
| Orbit · revised UHD pair | L4 | 128 | 36.204 |
| Orbit · 168 frames | L4 | 32 | 374.005 |
| Flooded city · 126 frames | L4 | 24 | 1,035.725 |
| Cloud dive · 42 frames | L4 | 24 | 1,061.657 |
| Binding and gallery · 144 frames | T4 | 32 | 2,210.617 |
| Athenaeum · 106 frames | T4 | 32 | 1,690.513 |
| Book and gallery · UHD pair | L4 | 128 | 91.765 |
| Lantern · UHD | L4 | 128 | 46.809 |
| Ferry and clock tower · UHD | L4 | 128 | 160.264 |

The first L4 request met a capacity error. G4 and H100 were also unavailable. The T4 handled production while an L4 became available. A missing output argument ended the initial deck job before rendering. Two dropped connections required retries on the same L4. The two previous dawn passes and the first rotunda lighting study are included even though they were replaced.

## What survived at game size

### The Athenaeum

The Apple M2 Max and L4 used the same glasshouse scene, camera, material setup, seed 1508 and fixed 64 samples at 1,792 × 1,008. At 11.690 and 10.086 seconds respectively, the L4 was 1.16 times as fast on this scene. The mean absolute channel difference after compositing over `#101d30` was 0.062 on a scale of 0 to 255. This small test still favors local layout iteration. The benefit of the cloud was running full sequences and supersampled sets while the local machine worked on the game.

At 4,480 × 2,520, individual cracks and ripples read clearly. At 336 × 189 the important changes were the holes in the glass dome, the dark waterline and a bright, readable source in the arch. We replaced a wash of orange with a caged lamp suspended beneath a brass compass. A smaller lamp lights the books to the left. The browser receives a 672 × 378 WebP. The [ruins build](../scripts/lamplight-ruins/README.md) also covers the 53 additional pieces shared across eight sites.

### The orbital archive

The original [deck](../scripts/lamplight-ship/README.md) used four 2,880 × 1,728 lighting renders with matching crops for the manuscript, galleries, bridge and crown. Light advances every three recoveries. Key architectural milestones occur at 7, 21, 42, 84 and 147. Today’s 155 fragments fill seven shelves and eight places on the eighth. The 1,000-fragment study exercises later lamps and paging with synthetic data.

### Film and motion

Five new 1,920 × 1,080 Cycles shots supply 586 frames at 30 fps. The first orbit was re-rendered to keep the ship’s exhaust continuous. Six additional 3,840 × 2,160 frames preserve details of the ship, flooded city, glasshouse and binding. The cut combines Cycles, existing Metal views, recorded play, the original radio performances and an extended score. The [film guide](../scripts/lamplight-film/README.md) includes the rebuild steps. The game ships only the 720p opening. Each playback uses one of the two encodes. Excluding the film folder, the files in `public/lamplight` shrank from 28.86 MB to 26.90 MB compared with the previous release.

## Follow-up renders · 14 December UTC

| Pass | Device | Output |
| --- | --- | --- |
| Wren glide | L4, OptiX | 46 frames |
| Shelf approach | L4, OptiX | 22 frames |
| Two-story gallery | L4, OptiX | Four 4,672 × 2,624 exposures and five detail layers |

The glide and approach sessions took 204 and 193 seconds respectively, 397 seconds in total. The desktop edit reuses the approved animation. All 21 game clips were recaptured, including the new crew and the handoff from the transporter to the shelf.

The L4 gallery session lasted 821 seconds, including 748.93 seconds of Cycles rendering at up to 256 samples.

The gallery receipt verifies eleven files including the editable scene and render metadata. Four-angle inspection covered the floor extensions, ladder, dome and hanging lights. The subfloor sits below the walking plane by design. Canvas and WebGL checks covered empty shelves, a full collection, the synthetic 1,000-fragment case and paging during a book’s flight.

## Visual review

- Checked the Blender contact sheets and the game camera separately. Single-object warnings about origin, height, triangle count and source file size also apply to complete sets, off-axis atlas pieces, foundations under water and large fog volumes. These scenes are baked to images or film. The game loads no Blender meshes.
- Checked lamps and candles in 150 generated maps per site. Across 1,200 maps, all 8,452 placements were on walkable dry ground, clear of occupants and at least 20 artwork pixels from other detail anchors. The sweep caught repeated lamps, candles under clues and lights in shallow water before the final run.
- Compared Canvas and WebGL. Canvas now colors the warm lamps, cool projector and stained glass even when it ignores sprite tints. Checked the last-page salute with the camera moving, with reduced motion, paused in Options and at 200% browser zoom.

## Nocturne · 14 December 2026 UTC

The Archive now grows through four rooms. Every room has its own sunrise, day, sunset and night render. The [deck recipe](../scripts/lamplight-ship/README.md), [orbital weather](../scripts/lamplight-ship/ORBIT.md), [Earth sets](../scripts/lamplight-ruins/NOCTURNE.md) and [film](../scripts/lamplight-film/README.md) describe how to rebuild them.

The table uses elapsed time from the start request through confirmed release. This includes transfer, setup and the unsuccessful launch. The weather bake uses an outer interval of 30 seconds.

| Assignment | GPU | Seconds |
| --- | --- | ---: |
| Resolution and sampling study | L4 | 228 |
| Orbital weather | T4 | 30 |
| Cinematic shots | L4 | 4,786 |
| Eight sites | T4 | 1,008 |
| Stopped launch, argument parsing | T4 | 47 |
| Earthlight and wren | T4 | 1,555 |
| Observatory pickup | T4 | 394 |
| Room plates (garden, hearth) | T4 | 8,332 |
| Room plates (orrery, rose) including disconnection | L4 | 4,328 |
| Room plates (orrery) including disconnection | L4 | 997 |
| Room plates (garden) | L4 | 1,330 |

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

Checked the hashes of all **443 files across 30 jobs**. The Cycles device records all report an active GPU and OptiX. The cloud and aurora volumes use a separate CUDA kernel. We ran the composition studies and neutral studio inspections locally. Two L4 connections failed during job start, once before the clock-gallery sunset and once before garden sunrise. We confirmed the kernels had no output directories for those jobs, released the affected assignments and resumed from the first missing view each time. Other device requests that ran into capacity limits received no assignments.

| Source | GPU | Files |
| --- | --- | ---: |
| `scale` | L4 · OptiX | 5 |
| `orbit/production` | T4 · CUDA | 41 |
| `earth/production/dapple` | T4 · OptiX | 103 |
| `earth/production/glass` | T4 · OptiX | 99 |
| `earth/production/marks` | T4 · OptiX | 5 |
| `earth/production/quay` | T4 · OptiX | 3 |
| `earth/production/summit` | T4 · OptiX | 3 |
| `earth/production/summit-initial` | T4 · OptiX | 3 |
| `earth/production/wear` | T4 · OptiX | 5 |
| `film/work/watch` | L4 · OptiX | 3 |
| `film/work/evening` | L4 · OptiX | 3 |
| `film/work/signal` | L4 · OptiX | 3 |
| `rooms/gleam` | T4 · OptiX | 27 |
| `rooms/wren` | T4 · OptiX | 99 |
| `masters/garden/day` | L4 · OptiX | 2 |
| `masters/garden/night` | L4 · OptiX | 2 |
| `masters/garden/sunrise` | L4 · OptiX | 3 |
| `masters/garden/sunset` | T4 · OptiX | 2 |
| `masters/hearth/day` | T4 · OptiX | 2 |
| `masters/hearth/night` | T4 · OptiX | 2 |
| `masters/hearth/sunrise` | T4 · OptiX | 8 |
| `masters/hearth/sunset` | T4 · OptiX | 2 |
| `masters/orrery/day` | L4 · OptiX | 2 |
| `masters/orrery/night` | L4 · OptiX | 2 |
| `masters/orrery/sunrise` | L4 · OptiX | 3 |
| `masters/orrery/sunset` | L4 · OptiX | 2 |
| `masters/rose/day` | L4 · OptiX | 2 |
| `masters/rose/night` | L4 · OptiX | 2 |
| `masters/rose/sunrise` | L4 · OptiX | 3 |
| `masters/rose/sunset` | L4 · OptiX | 2 |

### Visual checks

- Inspected the neutral elevations and the view through the game camera. The raised floor sits above a subfloor at −0.275 m. The bird’s feet curl around the perch below its pin. The light pass is deliberately cropped, so an uncropped studio copy was used to inspect the geometry too.
- Moved the reading case and adjusted the posts, balcony tips and planters. The sky and moving light stay behind the mullions. The shelf sockets have the same coordinates in every image. Testing at 32:9 and 200% browser zoom caught a prompt over the traveller’s legs and a camera that could outrun a northward walk.
- Reworked the Observatory cable towers after snow read as floating white bars. Moved the lighthouse and fountain behind the navigation outline. The placement audit covered 2,400 generated maps. The two animated Earth layers close on their starting frame before packing.
- The three new orbital shots contain 371 Cycles frames at 3,200 × 1,800. The flight home retains the continuous book animation. In the last colour pass we softened the brass behind the book, leaving the gilt wren in focus. A clean extraction of the source ZIP reproduced all five standalone MP4s byte for byte.

## The Fifth Light · 15 December 2026 UTC

All completed cloud plates used Blender 5.3.0, Cycles and L4 OptiX. The elapsed times include setup, transfers and release.

| Seconds | Delivery |
| ---: | --- |
| 83 | Choir, 192 samples, 24.279 s |
| 391 | Locket and cylinder, 96 outputs |
| 283 | Six more keepsakes, 25 outputs |
| 168 | Connection lost during setup, no render, release confirmed |
| 198 | Harbour, 160 samples plus a two-sample matte, 33.908 s |

The [harbour](../scripts/fifth/README.md) passed four file hashes and a four-angle Metal inspection. Its 204,276 triangles include the submerged ends of the mooring piles at −0.2188 scene units. Only a 142,538-byte painting and a small animated light canvas are needed on the landing. We kept the deeper composition and retired the isolated tower and boats from that view. The [choir](../scripts/fifth-choir/README.md) retains the arch and wet sill. Its underwater roofs, the binding table and the ferry floor deliberately cross the studio ground plane. The [bench](../scripts/fifth-bench/README.md) includes a closer local Metal lid retake. The [film](../scripts/fifth-film/README.md) used Metal plus the original ship renderer. The cup, print, school drawing, score, reader and audio used local tools. No new cast lines were recorded for this release.

## Neighborhoods · 15 December 2026 UTC

The [four neighborhood destinations](../scripts/lamplight-ruins/README.md#around-the-neighborhood) share 80 new miniatures. The continuity review put the last two books under the shop sign, opened up the rails, scattered the desks around a leak and gave the pottery studio a clay floor and drying shelf. The continuity render used Blender 5.3.0, OptiX and 128 Cycles samples. We rendered the 4,096 × 2,432 material pass and 2,048 × 1,216 normal pass in 52.48 seconds. The game loads the two [packed atlases](../public/lamplight/ruins/neighborhoods.json) at 2,048 × 1,216.

For the circulation desk with its paw-stamped receipt printer, we rendered both passes in 53.66 seconds on an L4 with the same settings. The isolated desk stood on all four feet in the local inspection at 1,846 triangles.

The library now has three wider chestnut boards per block. The grain turns at each joint to preserve the weave. Across the three floor tiles the standard deviation of eight-bit grayscale values fell from 31.3 to 6.4, while the mean moved from 103 to 104. An L4 rendered both passes in 52.6 seconds. We replaced only `tileParquet0` through `tileParquet2` in the packed sheets and verified the other 77 frames were pixel-identical to the printer pass. An isolated panel sat at 0 m in the four-angle inspection at 1,308 triangles.

The [destination paintings and Haven](../scripts/lamplight-objects/README.md), [survivor portraits](../scripts/lamplight-cast/README.md) and [ambience](../scripts/lamplight-ambience/bake.py) were drawn or synthesized locally.

## East Branch film · 16 December 2026 UTC

The [opening](../scripts/lamplight-film/README.md#the-late-watch) and both East Branch trailers share a new lighthouse sweep. We rendered 126 frames at 1920 × 1080, 30 fps and 64 samples on an NVIDIA L4 with Blender 5.3.0 and Cycles OptiX. The lamp stays inside the steel cage. The light catches the edge of the railing as it turns. The packed scene, frame timings and take matched all three hashes in the receipt. The take’s SHA-256 is `e1f2badff8430c5a2f114b2dcfde4b929c108fcf3466eae41f778f4a08c34fbc`.

The lighthouse session lasted 2,527.56 seconds, including 2,417.58 seconds in Blender. The earlier printer insert for the trailer used 1,165.13 seconds on an L4.

## Haven’s things · 16 December 2026 UTC

The food and water, litter tray, mouse and yarn occupy four spare rectangles at the end of the [neighborhood atlas](../scripts/lamplight-ruins/README.md#around-the-neighborhood). Blender 5.3.0 used the local M2 Max with Cycles Metal. The 128-sample color and eight-sample normal passes took 50.198 seconds together. Both sets of 80 earlier frames retain their exact coordinates and pixel values. The two PNG files grew by 47,854 bytes in total.

The packed rows sit at different heights to isolate their shadows. At their individual origins the four models passed the local four-angle inspection at 22,368 triangles together. The lowest point was the tip of the felt mouse’s tail, 0.0021 m below the plane, less than one projected pixel.

## The ship expansion · 19 December 2026 UTC

The redesigned [archive dome](../scripts/lamplight-ship/README.md) keeps the original camera, 21 shelf sockets and wren pin. Blender 5.3.0 generated sixteen paintings, five separate inserts and a 24-frame floor reflection with a closing reference. The archive rebuild reused the orbital sky, weather and wren. The [glass passage](../scripts/lamplight-ship/PASSAGE.md) has a separate local render record.

The archive jobs used 15 L4 OptiX runs and 2 Apple M2 Max Metal runs. Blender ran for 7,488.45 seconds on the L4. Before packing, we checked all 68 output hashes, each GPU device record and the projected shelf positions. The L4 connection dropped after the first view. A new session resumed at the next view. The Colab balance fell from 2751.46 to 2745.55 CU, a difference of 5.91 CU. No assignments remained after release.

The four light columns give Cycles times in seconds. Each sample count is the adaptive upper limit.

| Set | Width (px) | Samples | Sunrise | Day | Sunset | Night |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Hearth | 6,424 | 320 | 437.251 | 424.302 | 428.162 | 418.376 |
| Garden | 6,424 | 320 | 433.489 | 428.654 | 433.519 | 423.818 |
| Orrery | 6,424 | 320 | 439.176 | 434.836 | 437.755 | 1,358.071 (Metal) |
| Rose | 8,176 | 384 | 848.152 | 840.897 | 851.124 | 2,624.589 (Metal) |

A review caught the workbench feet sitting above the planks. We had already rendered all four Hearth views and Garden sunrise, so we rendered just the two sets of feet again on Metal at full quality. These two local jobs took 183.097 Cycles seconds for ten crops. All twelve output hashes matched the receipts. The logical rectangles were 192 × 112 at (368, 448) and (880, 448).

Both the masters and the new crops were fully opaque across the rectangles. At distance `d` pixels from the nearest edge in the 6,424 px master we set `t = min(1, d / 33)` and blended the corrected RGB at weight `t² × (3 − 2t)`. Every outside seam pixel matched its source. The largest mean absolute channel difference across any fade band before blending was 0.59 out of 255. The current recipe renders the corrected geometry in every full frame, so a fresh build can skip compositing the crops.

Four-angle checks included the underside of the structural floor at −0.275 m. We checked the desk and pad approaches, table collars and projected shelf positions at play size, then compared each high-resolution WebP against its matching standard view. The moving light loop closed with a mean absolute channel difference below 0.001 out of 255.
