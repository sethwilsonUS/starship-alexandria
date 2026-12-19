# Phase 1B · Explore the expanded ship

Part of the [Catacombs plan](CATACOMBS.md#1b-explore-the-expanded-ship). The [walk from the transporter](CATACOMBS.md#a-walk-from-the-transporter) describes the ship. This page covers what the player can do there before setting foot on Earth and what changes when they return.

Start with an empty shelf or an existing save. The whole ship is open. A player in a hurry can leave immediately. A player who stays can finish [Kit’s story](#the-missing-thimble), prepare for a future descent and meet Venn.

- [Delivery order](#before-phase-1a), [layout](#room-to-explore) and [room sounds](#what-the-player-hears)
- [Walking and the ship directory](#walking-and-the-ship-directory), [departure and resume](#leaving-and-coming-back)
- [Inventory and preparation](#inventory-and-preparation), [the folding table](#the-folding-table) and [the Bridge](#captain-venn-and-the-fleet)
- [Implementation checks](#implementation-checks)

## Before Phase 1A

**Build and playtest 1B first.** Use the [current twelve-destination game](https://github.com/sethwilsonUS/starship-alexandria/tree/e29b1fc246e7da38debd6dd74a8ac5a19da23418). The transporter still reports the pages assigned to this trip. The same site can have new pages on the next visit. No shipboard action, briefing, save or test needs permanent fragment homes, stable maps, a completed surface collection or an underground entrance.

**Scope for 1B.** All seven spaces open on day one. Finish the shipboard story, prepare a meal and a charm, save a request board finish and hear a briefing on an empty shelf. Construction, underground item use, loans and recruitment come later. The crew’s dialogue, specific room sounds, briefing thresholds and charm effects remain open for content review and playtesting.

Choose the same Earth destination twice. Bring the first fragment home and check the shelf and Venn’s briefing. Even if the next trip offers more pages at that site, the ship remembers the first recovery. Keep a 1B save with ship progress to test the later [1A migration](CATACOMBS.md#1a-finish-a-surface-for-good). The two phases meet at East Branch in Phase 2.

**Interrupted surface trip.** Set out from the Bridge, recover a page on Earth and reload before returning. Exercise the [existing surface save behavior](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/src/store/gameStore.ts#L604-L637). Resume on the archive dome’s central floor with the recovered page and shipboard choices intact. A fresh launch must not play a false beam-up or restore an unfinished surface map. The rule for [resuming beside Venn](#leaving-and-coming-back) applies when the player closed the game aboard.

## Room to explore

**Archive dome.** Open up the [original reading room](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/e2e/__screenshots__/visual.spec.ts/ship-chromium.png). Its [walking area](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/src/game/lamplight/ship.ts#L4-L10) is only 162 logical pixels deep. Keep the shelves and wren as the focal point on the far wall, with Kit’s worktable to the left and Felix’s to the right. Give the reading desk a quiet alcove on the left and the transporter its own bay on the right. Start near the middle. From the pad, leave a direct path across the open floor to the glass passage.

**Lending dome.** Make this the roomiest place on the route. Let the archivist circle the central folding table. Give the pantry, armory, workshop, lift and glass passage distinct approaches. Keep a clear path around the table when a project is previewed or later built.

The side rooms should feel intimate with more walking space than the [original archive floor](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/src/game/lamplight/ship.ts#L4-L10). Leave room to step back from a crewmate, look around and choose a station or the exit without competing prompts. On the Bridge, make Venn and the fleet view separate stops. Let the player pause in the glass passage to watch passing hulls or replay the view description in either direction.

**Playtest.** Walk a complete circuit of the table, enter all three side rooms and turn around inside each. Check that a free walk and a guided walk can each reach the crew, the work area and the way back out. Try this on a narrow window at high zoom. Allow room for the archivist’s feet, faces and action labels to stay clear of one another.

## What the player hears

Keep the ship’s music and hum continuous through doors, the lift and directory trips. Add a quiet sound particular to each room. Let it recede under voices and respect the [existing audio preferences](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/src/game/audio/AudioDirector.ts#L9-L25). Every useful clue, including the change at Kit’s bench, also belongs in the room or station description. Pair spoken lines with local recordings, captions and replay controls.

Use these places to check that a walk and a direct visit give the same orientation. The sounds and precise wording are examples to try.

| Room | Named places to check | Sound to try |
| --- | --- | --- |
| Archive dome | Reading desk, central shelves, Kit’s bench, Felix’s desk, transporter | The wren winding down |
| Glass passage | Passage window, doors to both domes | A faint creak of the window frame |
| Lending dome | Folding table, three service doors, lift, passage | Paper shifting under a brass weight |
| Pantry | Serving counter, door back to the lending dome | Stacked plates settling |
| Armory | Fitting bench, door back to the lending dome | A clasp clicking shut |
| Red’s workshop | Workbench, repair in progress, door back to the lending dome | A ratchet turning |
| Bridge | Command chair, fleet window, lift | A soft radio squelch |

Change rooms quickly, then replay the description. Check that only the current room can be heard, music has kept its place and an old prompt cannot interrupt the new description. Repeat with ambience disabled and with all sound muted.

## Walking and the ship directory

**[Named stops](adr/0006-named-ship-stops.md).** Use the same lasting places for guided walks, direct trips and resuming aboard. Keep the place’s identity stable when art, dialogue and available actions change. **Passage window** is a useful listing before and after the find. The directory can lead there without giving away the answer. At the window, the view remains available after the object is gone.

Open **Ship directory** with **M** or its labeled button. It always opens on **Here**, even after a direct trip. **I** opens the [inventory](#inventory-and-preparation) aboard. The [Earth controls](../README.md#controls) keep their current meanings for this phase.

**Here.** Keep free walking. Give each room a short, repeatable description that places its people, stations and exits in relation to the archivist. Offer a guided walk to each local landmark. From the folding table, choose **Walk to pantry door**. Hear the footsteps, stop within reach and hear the action to open it. Crossing the threshold takes a separate action. The guide stays inside the current room.

Follow the [existing guided walk](ARCHITECTURE.md#recovered-chart-and-guided-walking) when interrupted. Escape, steering, leaving the window or opening an overlay stops the walk. Check that the next action uses the archivist’s actual location and that closing a menu cannot restart a cancelled walk.

**Whole ship.** Use **Go to** to reach any room or station directly. Arrive at the same place a walk would end. Announce the destination, nearby people, exits and available actions, then wait. Going to the transporter leaves the archivist on the pad. Going to Kit’s bench lets the player choose what to do there. Restore focus after a conversation or inspection. Keep the route back to the transporter obvious. A player who wants to beam down immediately can bypass the tour.

**At a station.** Press **E** or activate the labeled prompt. One action runs directly, as at a door. For several actions, open a short list of named choices. At Kit’s bench after appraisal, offer **Talk to Kit** and **Return Kit’s thimble**. Escape leaves the thimble in the inventory. After a handoff the return action disappears. Restore focus to the remaining station control and announce the result. A held direction must never carry the archivist through another door.

Keep the [existing shortcuts](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/src/game/input/InputActionRouter.ts#L92-L102) for players who already know what they want. From game controls anywhere aboard, **K** and **F** visit Kit and Felix and start a conversation. From another room, travel to the crew member’s stop in the archive dome and remember that stop. Leaving the Bridge this way resumes the intercom clock just like taking the lift. **L** opens the archive in place and leaves the room, saved stop and Bridge pause alone. **Enter** or **Space** opens the Earth destination picker. Activating a focused directory control with Enter must never open that picker as a side effect.

**Keyboard playtest.** A [current routing test](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/src/game/input/__tests__/InputActionRouter.test.ts#L121-L129) expects M to do nothing aboard. Change that expectation for ship controls and keep the existing protections for focused buttons and dialogs.

1. Starting in the archive dome, open **M**, switch to **Whole ship** and go to the folding table. Check that the table is within reach and the project is still closed.
2. Reopen **M**. Verify **Here** names the lending dome, locates the pantry door and offers the walk. Try cancelling halfway, then finish a walk. Open the door, inspect the pantry and close the inspection. Check focus and the return route.
3. Go directly to the transporter and check the prompt. Press **M** again to hear where you are. Close the directory without moving. Only a fresh action should open the picker.

Run the route using the keyboard alone, then VoiceOver with game narration off and on. Repeat at 200% zoom and with reduced motion. Check the active control, arrival announcement and next available action at each stop without relying on the canvas, footsteps or a timed hint.

## The missing thimble

Give Phase 1B one optional shipboard story the player can finish before ever visiting Earth. Find a little metal object turning slowly in the glass passage. Take it to Red for appraisal, then return the thimble to Kit. The player can skip the whole story and still visit every room or leave on the first expedition. Leave room for more crew stories later.

**Line to try for Red.** “Protective equipment. One finger. Excellent condition.”

**Discovery.** The find itself starts the story. [Kit’s clue](../public/content/bookbinder.json) currently comes on her [fourth conversation](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/src/game/lamplight/bookbinder.ts#L29-L50) on an empty save. It helps if heard first. Skip Kit entirely and the object is still there. Offer the same repeatable description in text and speech and the same inspection on foot and through the directory. Describe what is within reach even with motion off. Save the name for the appraisal.

**Handoff.** After Red identifies the object, offer **Return Kit’s thimble** at her workbench alongside **Talk to Kit**. The usual crew shortcut and [click on Kit](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/src/game/scenes/ShipScene.ts#L225-L259) still start a conversation. Give the bench its own pointer target and label the station prompt **Kit’s bench** when both actions are available. Clicking that prompt or pressing **E** opens the same choices. Talking never hands over the thimble, and returning it leaves her greeting available. Bring back fragment 155 with the thimble in hand and Kit still has her red silk line, whichever action the player chooses first.

**Home again.** Kit wears the thimble as she works. A little tap accompanies the stitching. Her workbench description and conversation remember the return, and the lost-thimble line leaves her rotation. The lasting change to Kit’s workbench is the reward. The thimble belongs to Kit and contributes nothing to Curiosities or archive completion.

**Continuity check.** Leave the ship or reload after finding the object, after appraisal and after the handoff. In each case resume from the last completed step. There is only one thimble. With sound muted, the workbench description alone should tell the player what changed.

## Inventory and preparation

From game controls anywhere aboard, press **I** or choose **Inventory**. Review the six supply slots, equipped weapon, armor and charm, and any story finds. Give each section a name and an explicit empty state. Keep the [pack](CATACOMBS.md#packing-for-a-descent) separate from equipment and story finds. The inventory is for review. Make changes at the relevant station.

Check the mystery object before and after Red’s appraisal. Its entry changes name in place and leaves the inventory when Kit gets it back. It never occupies a supply slot. Use a test save with all six slots occupied to check this since the pantry only supplies one helping in 1B. A player can still replay Red’s identification at the workshop.

**Persistence check.** Pack food and change gear. Review them from the Bridge, cancel departure, reload, then complete a surface trip. The confirmed choices are still there for the first descent in Phase 2. Surface play uses nothing up and requires no equipment. On Earth, **I** continues to give the existing status summary.

### Pantry

Meet the ship’s cook. Give the cook a name, a voice and a conversation of their own about the [pancakes Venn promised](../public/content/captain.json). A player coming in for conversation can leave with the same meal they carried in.

Pack one free helping. Choose soup for healing or a night-shift pancake for extra magic in the next encounter. Explain the future effect before packing. Both are available at every hour, even at sunrise with an empty shelf. The night shift has waited long enough.

Swap freely at the pantry. Choosing the other meal replaces the existing starter helping in its slot. Choosing the same one again, leaving the room, visiting Earth or reloading never adds another helping. Cancelling a swap keeps the current meal. Consumption and the exact effect values belong with the first playable descent.

### Armory

Meet the ship’s armorer. Give the armorer a name, a voice and a conversation separate from choosing gear. The cook and the armorer are crew from the outset. Neither takes a future recruit’s place.

Offer two interchangeable starter charms. Compare each with the current choice in words, including its use in a peaceful encounter. Try a brass book clasp that protects against a wrong answer and a spare wren spring that increases magic recovered by guarding. Show the empty weapon and armor slots. Their equipment and the numerical effects of both charms can wait for Phase 2.

Choose **Equip** at the armory. Equipping one charm leaves the other available there. Compare again and cancel, then swap and check the inventory. Only one charm can be equipped. Neither charm uses a supply slot or changes play on the surface.

### Red’s workshop

Visit empty-handed and meet Red, Alexandria’s maintenance robot. Talk to him or inspect his latest repair. Before the find, he can mention a faint metallic ticking against the glass in the passage. Give the clue in words even with sound off. His repair remains worth inspecting after the mystery is solved.

Bring the mystery object to his workbench for a free appraisal. One appraisal updates the inventory and enables the handoff at Kit’s bench in the same saved step. The report can be replayed without creating a second item. Red’s account should follow the object, so a player already carrying it never gets sent to look for it again.

## The folding table

The first project to inspect is the **request board**. Show its future position in the lending dome, what readers will use it for, the parts needed and what the archivist has. The courier route book from East Branch is the [proposed part](CATACOMBS.md#2-one-full-size-floor-at-east-branch). The returns desk is a separate project.

Preview a finish in place, with a visual change and a description the player can read or hear. Label it as a preview. Save the player’s chosen finish for construction later. Closing the preview leaves the wall bare and all routes clear. A saved choice spends nothing, builds nothing and opens no commissions.

**Playtest.** Save one finish, try another and back out. Go to the Bridge and reload. At the folding table the first choice should still be selected. Change it deliberately and check again. The [first useful build](CATACOMBS.md#2-one-full-size-floor-at-east-branch) belongs to Phase 2.

## Captain Venn and the fleet

The lift brings the archivist to the Bridge above the lending dome. Give the player two reasons to stop here, both available on the first day with the intercom switched off.

- **Speak to Captain Venn.** Meet her in person and ask for an optional briefing. As the archive grows, her briefing changes to reflect what the archivist has brought home. Use archive milestones that already exist without Phase 1A or a descent.
- **Look out over the fleet.** Let the player take in the view and hear Venn describe the ships outside independently of the briefing. The [school ship scene](CATACOMBS.md#first-visit-scene-proposal) is a possible introduction.

**Venn’s log.** Lead with the latest briefing the shelf has earned. Earlier entries are available by choice, with text and replayable speech, even if the player never visited the Bridge when those milestones passed. Never queue a backlog of speeches. A player meeting Venn at 155 fragments gets a welcome for the archivist who filled the shelves and access to the whole log. Reading an entry cannot trigger or dismiss the archive epilogue.

**Milestones to try.** Write a day-one welcome, a first recovery, the first full shelf at 21, the rose window at 105 and archive completion at 155. Try going from 20 to 22 without speaking to Venn. The current entry should be the full shelf. Check a new save for future spoilers and a completed save for missing entries.

**Intercom.** Pause broadcasts and their timer throughout the Bridge visit, including time spent looking out over the fleet. Elsewhere aboard, keep the [five-minute rhythm](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/src/game/audio/intercom.ts#L5-L23) across room changes. A due announcement waits for directions, reading and dialogue to finish. Leave the Bridge with ten seconds left on the timer and check that ten more eligible seconds can bring the next notice, once the arrival description has finished.

**Production check.** The [intercom](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/src/game/audio/intercom.ts#L25-L36) draws from every entry in the current announcement file. Keep in-person lines out of that rotation. Test a notice coming due during an interaction, with captions alone as well as with audio. Switching the intercom off leaves both Bridge activities available.

## Leaving and coming back

**Departure.** Open the Earth picker wherever the archivist is. Remain there while [preparing the destination](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/src/components/MissionPicker.tsx#L156-L168). Cancel from the Bridge or let loading fail and the archivist is still beside Venn, with the option to retry. A cancelled trip never moves the saved stop.

Once the destination is ready, cut from the other room to the **approach** to the archive transporter. Show the archivist taking the last few steps onto the pad before the [familiar beam-down](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/src/game/scenes/ShipScene.ts#L367-L414). If already in the archive dome, walk from the current position. Keep the reduced-motion departure cue and skip the animated walk and camera movement. A real return from Earth lands on the pad, even if the player set out from the Bridge.

**Resume aboard.** Remember the [last named stop](adr/0006-named-ship-stops.md) reached in the current room. The entrance counts until the archivist reaches another stop. If the game closes halfway to the pantry door from the folding table, resume at the table. If it closes beside Venn, resume beside her. Reload immediately after taking the mystery object and return to the passage window with the object in inventory and no second pickup. After the audio launch gate, announce the location and restore control with conversations closed and confirmed choices intact. A walk in progress stays cancelled.

New players and [older saves](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/src/store/gameStore.ts#L604-L637) start in the archive dome. Preserve shelf order, previous discoveries, settings and epilogue access. Test the ship on a full legacy shelf and after a [failed write or a change in another tab](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/src/store/browserStorage.ts#L42-L66). Keep the last good save intact and report a failure in text and speech. This ship rule leaves [resuming an interrupted descent](CATACOMBS.md#leaving-and-returning) unchanged.

## Implementation checks

The [existing deck](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/src/game/lamplight/ship.ts#L4-L10) uses one painted walkable area. Treat the new rooms as separate walkable spaces with connected exits and a shared list of stations for walking, clicks, prompts and the directory. Preserve the ship’s lighting cycle, shelf growth and reduced-motion behavior. Keep trips through interior doors distinct from returning from Earth. They must never retrigger shelving or an epilogue.

- **First expedition.** Visit every room before leaving the ship. The first trip to Earth still gets its [surface hints](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/src/store/gameStore.ts#L210-L224). Ship rooms never enter the history of Earth visits. Check the first empty-handed [welcome home](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/e2e/deck-restoration.spec.ts#L29-L50) after the tour.
- **One stay aboard.** Start with an empty shelf. Speak to Felix, cross the glass passage, come back and speak to him again. His third visit should still reach the [wren story](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/src/game/lamplight/keeper.ts#L6-L24). Switching rooms must not [restart the crew’s conversations](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/src/game/scenes/ShipScene.ts#L92-L102) or replay the welcome.
- **Gallery changes.** Try the same route at 0, 84, 105 and 147 fragments. The [exterior galleries, rose window and Dome of the Index](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/src/game/lamplight/ship.ts#L157-L198) can change the view without changing directions. Orbital light advances every three fragments. An empty shelf stays at sunrise, so every day-one service must work at sunrise.
- **Redesigned deck.** Check the [artwork and walkable floor together](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/scripts/lamplight-ship/verify.mjs#L139-L146). Match pointer targets, approach points, spoken directions and the flight of a new binding from the pad to the shelf. Test both Canvas and WebGL across the four lighting phases. Check a narrow window and a failed optional artwork download. The player should still be able to reach the correct station and hear a description of the room on screen.
- **Last return.** Bring back fragment 155 and leave the archive dome as soon as the controls are available. A pending [ending](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/e2e/earned-ending.spec.ts#L65-L105) must survive the trip through the door and play once when free. Try again with immediate manual replay. Check that a second presentation never interrupts the next conversation.
