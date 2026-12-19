# Phase 1B · Explore the expanded ship

Part of the [Catacombs plan](CATACOMBS.md#1b-explore-the-expanded-ship). The [walk from the transporter](CATACOMBS.md#a-walk-from-the-transporter) describes the ship. This page covers what the player can do there before setting foot on Earth and what changes when they return.

Start with an empty shelf or an existing save. The whole ship is open. A player in a hurry can leave immediately. A player who stays can finish [Kit’s story](#the-missing-thimble), prepare for a future descent and meet Venn.

- [Delivery order](#before-phase-1a), [layout](#room-to-explore) and [room sounds](#what-the-player-hears)
- [Walking and the ship directory](#walking-and-the-ship-directory), [departure and resume](#leaving-and-coming-back)
- [Inventory and preparation](#inventory-and-preparation), [the folding table](#the-folding-table) and [the Bridge](#captain-venn-and-the-fleet)
- [Implementation checks](#implementation-checks)

## Before Phase 1A

**Phase 1B comes first.** The expanded ship uses the [twelve-destination surface game](CATACOMBS.md#surface-recovery). The transporter reports the pages assigned to this trip. The same site can offer new pages on the next visit. Permanent fragment homes and stable maps belong to Phase 1A.

**Scope for 1B.** All seven spaces open on day one. Finish the shipboard story, prepare a meal and a charm, save a request board finish and hear a briefing on an empty shelf. Construction, underground item use, loans and recruitment come later.

Choose the same Earth destination twice. Even if the next trip offers more pages, the ship remembers the first recovery. Use the [1B save with ship progress](../e2e/fixtures/phase-1b.json) to test the later [1A migration](CATACOMBS.md#1a-finish-a-surface-for-good). The two phases meet at East Branch in Phase 2.

**Interrupted surface trip.** Set out from the Bridge, recover a page on Earth and reload before returning. Resume on the archive dome’s central floor with the recovered page and shipboard choices intact. A fresh launch must not play a false beam-up or restore an unfinished surface map. The rule for [resuming beside Venn](#leaving-and-coming-back) applies when the player closed the game aboard.

## Room to explore

**Archive dome.** The [open central floor](../src/game/lamplight/ship.ts) gives the archivist 264 logical pixels of walking depth, up from 162 in the [original reading room](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/e2e/__screenshots__/visual.spec.ts/ship-chromium.png). Start near the middle, with the shelves and wren on the far wall, Kit’s worktable to the left and Felix’s to the right. The reading desk has a quiet alcove on the left. From the transporter bay on the right, walk straight across the floor to the glass passage.

**Lending dome.** The largest floor has a clear circuit around the folding table. From left to right along the far wall are the pantry, the armory, the space for the request board, Red’s workshop and the lift. The glass passage opens below the lift. Keep the aisles clear when a project is previewed or later built.

The [side rooms](../src/game/lamplight/shipStops.ts) each have 288 logical pixels of walking depth. Step back from a crewmate to choose a station or the exit without competing prompts. On the Bridge, Venn and the fleet window have separate stops. In the glass passage the player can watch passing hulls or replay the view description from either direction.

**Playtest.** Walk a complete circuit of the table, enter all three side rooms and turn around inside each. Check that a free walk and a guided walk can each reach the crew, the work area and the way back out. Try this on a narrow window at high zoom. Allow room for the archivist’s feet, faces and action labels to stay clear of one another.

## What the player hears

Music and the ship’s hum continue through doors, the lift and directory trips. [Room sounds](../src/game/audio/shipSounds.ts) share the ambience setting and yield to voices. Every useful clue, including the change at Kit’s bench, also belongs in the room or station description. Pair spoken lines with local recordings, captions and replay controls.

Check that walking and direct travel give the same orientation at all 25 [named stops](../public/content/ship-directory.json).

| Room | Named stops | Sound |
| --- | --- | --- |
| Archive dome | Glass passage door, Reading desk, Kit’s bench, Central shelves, Felix’s desk, Transporter | The wren winding down, joined later by Kit’s stitching |
| Glass passage | Lending dome door, Passage window, Archive dome door | A faint creak of the window frame |
| Lending dome | Pantry door, Armory door, Folding table, Workshop door, Lift to the Bridge, Passage entrance | Paper shifting under a brass weight |
| Pantry | Pantry counter, Pantry exit | Stacked plates settling |
| Armory | Armory exit, Fitting bench | A clasp clicking shut |
| Red’s workshop | Red’s workbench, Book cart, Workshop exit | A ratchet turning |
| Bridge | Captain’s station, Fleet window, Lift to the lending dome | A soft radio squelch |

Change rooms quickly, then replay the description. Check that only the current room can be heard, music has kept its place and an old prompt cannot interrupt the new description. Repeat with ambience disabled and with all sound muted.

## Walking and the ship directory

**[Named stops](adr/0006-named-ship-stops.md).** Use the same lasting places for guided walks, direct trips and resuming aboard. Keep the place’s identity stable when art, dialogue and available actions change. **Passage window** is a useful listing before and after the find. The directory can lead there without giving away the answer. At the window, the view remains available after the object is gone.

Open **Ship directory** with **M** or its labeled button. It always opens on **Here**, even after a direct trip. **I** opens the [inventory](#inventory-and-preparation) aboard. The [Earth controls](../README.md#controls) keep their current meanings for this phase.

**Here.** Replay the room description and check the direction, route around the table and available actions for each local landmark. From the folding table, choose **Walk to Pantry door**. Hear the footsteps, stop within reach and hear the action to open it. Crossing the threshold takes a separate action. The guide stays inside the current room. Close the panel to walk freely.

Follow the [existing guided walk](ARCHITECTURE.md#recovered-chart-and-guided-walking) when interrupted. Escape, steering, leaving the window or opening an overlay stops the walk. Check that the next action uses the archivist’s actual location and that closing a menu cannot restart a cancelled walk.

**Whole ship.** Use **Go to** to reach any room or station directly. Arrive at the same place a walk would end. Announce the destination, nearby people, exits and available actions, then wait. Going to the transporter leaves the archivist on the pad. Going to Kit’s bench lets the player choose what to do there. Restore focus after a conversation or inspection. Keep the route back to the transporter obvious. A player who wants to beam down immediately can bypass the tour.

**At a station.** Press **E** or activate the labeled prompt. One action runs directly, as at a door. For several actions, open a short list of named choices. At Kit’s bench after appraisal, offer **Talk to Kit** and **Return Kit’s thimble**. Escape leaves the thimble in the inventory. After a handoff the return action disappears. Restore focus to the remaining station control and announce the result. A held direction must never carry the archivist through another door.

Keep the [existing shortcuts](../src/game/input/InputActionRouter.ts) for players who already know what they want. From game controls anywhere aboard, **K** and **F** visit Kit and Felix and start a conversation. From another room, travel to the crew member’s stop in the archive dome and remember that stop. Leaving the Bridge this way resumes the intercom clock just like taking the lift. **L** opens the archive in place and leaves the room, saved stop and Bridge pause alone. **Enter** or **Space** opens the Earth destination picker. Activating a focused directory control with Enter must never open that picker as a side effect.

**Keyboard playtest.** The [input router tests](../src/game/input/__tests__/InputActionRouter.test.ts) distinguish ship and Earth controls. Check that focused buttons and dialogs keep their own keyboard behavior.

1. Starting in the archive dome, open **M**, switch to **Whole ship** and go to the folding table. Check that the table is within reach and the project is still closed.
2. Reopen **M**. Verify **Here** names the lending dome, locates the pantry door and offers the walk. Try cancelling halfway, then finish a walk. Open the door, inspect the pantry and close the inspection. Check focus and the return route.
3. Go directly to the transporter and check the prompt. Press **M** again to hear where you are. Close the directory without moving. Only a fresh action should open the picker.

Run the route using the keyboard alone, then VoiceOver with game narration off and on. Repeat at 200% zoom and with reduced motion. Check the active control, arrival announcement and next available action at each stop without relying on the canvas, footsteps or a timed hint.

## The missing thimble

A little metal object turns slowly in the glass passage. Take it to Red for appraisal, then return the thimble to Kit. This is the first optional shipboard story. The player can finish it before visiting Earth or skip it and still visit every room or leave on the first expedition.

**Discovery.** At the passage window, choose **Inspect the small object**, then **Take the small object** to start the story. The clue in [Kit’s fourth conversation](../src/game/lamplight/bookbinder.ts) on an empty save is optional. The window description and inspection work on foot and through the directory, with motion or sound off. The inventory calls it a **Small metal object** until Red identifies it.

**Handoff.** After Red identifies the object, choose **Talk to Kit** or **Return Kit’s thimble** at **Kit’s bench**. Press **E**, use the prompt or click the open book on the bench for those choices. The **K** shortcut and a click on Kit still start a conversation. Talking never hands over the thimble, and returning it leaves her greeting available. Bring back fragment 155 with the thimble in hand and Kit still has her red silk line, whichever action the player chooses first.

**Home again.** Kit wears the thimble as she works. A little tap accompanies the stitching. The archive description and [Kit’s conversation](../public/content/ship-crew.json) remember the return. If the archivist has recovered the map from *Treasure Island*, Kit also tells the story of a letter to Felix. The lasting change to Kit’s workbench is the reward. The thimble contributes nothing to Curiosities or archive completion.

**Continuity check.** Leave the ship or reload after finding the object, after appraisal and after the handoff. In each case resume from the last completed step. There is only one thimble. With sound muted, open **M** at Kit’s bench. The archive description should tell the player what changed.

## Inventory and preparation

From game controls anywhere aboard, press **I** or choose **Inventory**. Review the six supply slots, equipped weapon, armor and charm, and any story finds. Give each section a name and an explicit empty state. Keep the [pack](CATACOMBS.md#packing-for-a-descent) separate from equipment and story finds. The inventory is for review. Make changes at the relevant station.

Check the mystery object before and after Red’s appraisal. Its entry changes name in place and leaves the inventory when Kit gets it back. It never occupies a supply slot. Use a test save with all six slots occupied to check this since the pantry only supplies one helping in 1B. A player can still replay Red’s identification at the workshop.

**Persistence check.** Pack food and change gear. Review them from the Bridge, cancel departure, reload, then complete a surface trip. The confirmed choices are still there for the first descent in Phase 2. Surface play uses nothing up and requires no equipment. On Earth, **I** continues to give the existing status summary.

### Pantry

At the pantry counter, talk to **Nessa Pike** about the [pancakes Venn promised](../public/content/captain.json) or inspect the counter for a clue about the clock. Neither action changes the meal in the pack.

Choose **Pack a meal** for one free helping. Compare soup for healing with a night-shift pancake for extra magic in the next encounter. Confirm with **Pack this meal**. Both are available at every hour, even at sunrise with an empty shelf. The night shift has waited long enough.

Swap freely at the pantry. Choosing the other meal replaces the existing starter helping in its slot. Choosing the same one again, leaving the room, visiting Earth or reloading never adds another helping. Cancelling a swap keeps the current meal. Consumption and the exact effect values belong with the first playable descent.

### Armory

At the fitting bench, talk to **Otis Hale** or inspect his work without changing gear. Otis and Nessa are crew from the outset. Neither takes a future recruit’s place.

Use **Choose a charm** to compare the current choice with two interchangeable starter charms. A brass book clasp offers protection after a wrong answer. A spare wren spring restores extra magic when guarding. The inventory shows the empty weapon and armor slots. Their equipment and the numerical effects of both charms can wait for Phase 2.

Confirm with **Equip this charm**. Equipping one leaves the other available at the bench. Compare again and cancel, then swap and check the inventory. Only one charm can be equipped. Neither charm uses a supply slot or changes play on the surface.

### Red’s workshop

Visit empty-handed and meet **Red**, Alexandria’s maintenance robot. Before the find, he can mention a faint metallic tick against the passage window. At the separate **Book cart** stop, choose **Inspect the repair** to hear why a wheel needs a switch. This story remains available after the mystery is solved.

Bring the object to Red’s workbench for a free appraisal. The name inside the rim gives him the answer. The inventory entry and the handoff at Kit’s bench change in the same saved step. Red stops giving the search clue as soon as the player takes the object. **Hear Red’s report again** remains available even after returning the thimble.

## The folding table

Choose **Inspect the folding table** to learn where readers will borrow books. **Preview the request board** shows where readers will pin up requests and names the missing part, the courier route book from beneath East Branch. This is the proposed part for [Phase 2](CATACOMBS.md#2-one-full-size-floor-at-east-branch). The returns desk is a separate project.

Compare **Carved oak**, with two rows of pegs, and **Brass orbits**, with a star-shaped clip. Each preview shows the board in place and offers a description to read or hear. **Save this finish** remembers the choice for construction later. Closing the preview leaves the wall bare and all routes clear. A saved choice spends nothing, builds nothing and opens no commissions. If the save fails, the panel labels the choice **This session’s finish**.

**Playtest.** Save one finish, try another and back out. Go to the Bridge and reload. At the folding table the first choice should still be selected. Change it deliberately and check again. The [first useful build](CATACOMBS.md#2-one-full-size-floor-at-east-branch) belongs to Phase 2.

## Captain Venn and the fleet

Take the lift above the lending dome. Both stops on the Bridge are available on day one, even with the intercom switched off.

- **Captain’s station.** Choose **Talk to Captain Venn** or **Hear the briefing and browse the log**. Arriving starts neither. Venn’s welcome and log reflect what the archivist has brought home.
- **Fleet window.** Choose **Look out over the fleet** for Venn’s [school ship story](CATACOMBS.md#the-view-from-the-bridge), then **Watch the tug** for the story behind the wave. Neither requires a briefing.

**Venn’s log.** Lead with the latest briefing the shelf has earned. Earlier entries are available by choice, with text and replayable speech, even if the player never visited the Bridge when those milestones passed. Never queue a backlog of speeches. A player meeting Venn at 155 fragments gets a welcome for the archivist who filled the shelves and access to the whole log. Reading an entry cannot trigger or dismiss the archive epilogue.

**[Briefing milestones](../src/game/lamplight/shipCrew.ts).** The log opens with **The cargo register** at zero fragments. **The first page** follows at 1, **A full shelf** at 21, **The rose window** at 105 and **First Lines** at 155. Try going from 20 to 22 without speaking to Venn. The current entry should be **A full shelf**. Check a new save for future spoilers and a completed save for missing entries.

**Intercom.** Broadcasts and their timer pause throughout the Bridge visit, even while reading or looking out over the fleet. Elsewhere aboard, the [five-minute rhythm](../src/game/audio/intercom.ts) continues across room changes. A due announcement waits for directions, reading and dialogue to finish. Leave the Bridge with ten seconds left on the timer and check that ten more eligible seconds bring the next notice once the arrival description has finished.

**Production check.** Keep [in-person lines](../public/content/ship-crew.json) out of the [broadcast rotation](../public/content/captain.json). Test a notice coming due during an interaction, with captions alone as well as with audio. Switching the intercom off leaves both Bridge activities available.

## Leaving and coming back

**Departure.** Open the Earth picker wherever the archivist is. Remain there while [preparing the destination](../src/components/MissionPicker.tsx). Cancel from the Bridge or let loading fail and the archivist is still beside Venn, with the option to retry. A cancelled trip never moves the saved stop.

Once the destination is ready, cut from the other room to the **approach** to the archive transporter. Show the archivist taking the last few steps onto the pad before the [familiar beam-down](../src/game/scenes/ShipScene.ts). If already in the archive dome, walk from the current position. Keep the reduced-motion departure cue and skip the animated walk and camera movement. A real return from Earth lands on the pad, even if the player set out from the Bridge.

**Resume aboard.** Remember the [last named stop](adr/0006-named-ship-stops.md) reached in the current room. The entrance counts until the archivist reaches another stop. If the game closes halfway to the pantry door from the folding table, resume at the table. If it closes beside Venn, resume beside her. Reload immediately after taking the mystery object and return to the passage window with the object in inventory and no second pickup. After the audio launch gate, announce the location and restore control with conversations closed and confirmed choices intact. A walk in progress stays cancelled.

New players and [older saves](../src/store/saveMigration.ts) start in the archive dome. Preserve shelf order, previous discoveries, settings and epilogue access. Test the ship on a full legacy shelf and after a [failed write or a change in another tab](../src/store/browserStorage.ts). Keep the last good save intact and report a failure in text and speech. Future descents still require [resuming on the exact turn](CATACOMBS.md#leaving-and-returning).

## Implementation checks

See the [ship journey report](SHIP_JOURNEY.md) for the test environment, findings and remaining checks.

The [seven-room journey](../e2e/ship-journey.spec.ts) exercises the shared stops, crew, inventory and saves. Keep trips through interior doors distinct from returning from Earth. They must never retrigger shelving or an epilogue.

- **First expedition.** Visit every room before leaving the ship. The first trip to Earth still gets its [surface hints](../src/store/gameStore.ts). Ship rooms never enter the history of Earth visits. Check the first empty-handed [welcome home](../e2e/deck-restoration.spec.ts) after the tour.
- **One stay aboard.** Start with an empty shelf. Speak to Felix, cross the glass passage, come back and speak to him again. The third conversation should still reach the [wren story](../src/game/lamplight/keeper.ts). Switching rooms must not [restart the crew’s conversations](../src/game/scenes/ShipScene.ts) or replay the welcome.
- **Gallery changes.** Try the same route at 0, 84, 105 and 147 fragments. The [exterior galleries, rose window and Dome of the Index](../src/game/lamplight/ship.ts) can change the view without changing directions. Orbital light advances every three fragments. An empty shelf stays at sunrise, so every day-one service must work at sunrise.
- **Redesigned deck.** Check the [artwork and walkable floor together](../scripts/lamplight-ship/verify.mjs). Match pointer targets, approach points, spoken directions and the flight of a new binding from the pad to the shelf. Test both Canvas and WebGL across the four lighting phases. Check a narrow window and a failed optional artwork download. The player should still be able to reach the correct station and hear a description of the room on screen.
- **Last return.** Bring back fragment 155 and leave the archive dome as soon as the controls are available. A pending [ending](../e2e/earned-ending.spec.ts) must survive the trip through the door and play once when free. Try again with immediate manual replay. Check that a second presentation never interrupts the next conversation.
