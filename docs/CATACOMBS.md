# Catacombs

The archivist can save every book without a fight. Below each destination, the creatures in those books guard the tools, treasures and unfinished business of a library that once lent them out. Bring those discoveries aboard and put the books back into circulation.

This plan targets the [twelve-destination game on main](https://github.com/sethwilsonUS/starship-alexandria/tree/e29b1fc246e7da38debd6dd74a8ac5a19da23418), including the four neighborhood destinations. Use **Catacombs** in help, controls and progress summaries. Give every destination a distinctive local name and include both names in spoken and printed entrance prompts, such as “Union Station Catacombs · Left Luggage.” Individual names and story scenes are pitches. The [glossary](../CONTEXT.md) distinguishes an expedition, a descent and a completed destination.

## Guide to the plan

- [Exploring the ship and meeting Captain Venn](#exploring-the-ship) and [the Phase 1B design](SHIP_EXPANSION.md)
- [Surface recovery](#surface-recovery) and [an example allocation of all 155 fragments](FRAGMENT_HOMES.md)
- [The lending library, recruitment and opening night](#building-the-lending-library)
- [Floors, scale and returning to a descent](#three-floors-at-every-destination)
- [Literary monsters](#monsters-from-local-books), [encounters](#encounters) and [the open-book quiz](#answer)
- [Growth and preparation](#growth-and-preparation), [difficulty and rescue](#difficulty-and-rescue)
- [Twelve local story pitches](#story-ideas-to-try)
- [Technical approach](#technical-approach) and [delivery phases](#delivery-phases)

## What players can count on

The expanded ship is available on the first day. Visit both domes, take the lift to the Bridge and meet Captain Venn before recovering a single page. **Phase 1B comes first**, with the current surface game. Phase 1A follows with permanent fragment homes and stable surfaces. The milestones below describe the full plan.

| Accomplishment | What the player earns |
| --- | --- |
| Recover all 155 surface fragments | The full, replayable archive epilogue |
| Finish a story floor | A permanent milestone and shortcut |
| Finish one local lending story | A literary spell and that story’s lasting result |
| Finish both the local story and its surface collection | An invitation for a permanent recruit |
| Finish all twelve lending stories | Opening night across the fleet |
| Take a new commission | Fresh work and optional rewards, without resetting past accomplishments |

A player who never goes downstairs can recover every fragment and see the full main epilogue without combat or trivia. See [the archive completion decision](adr/0001-archive-completion.md).

In Phase 1A each of the 155 recorded fragments will have [one permanent home](adr/0002-fragment-homes.md). Eleven destinations will have 13 fragments and one will have 12. Every missing page must be available from the first visit. Give each its own location, discovery cue, reading view and individual performance, with the existing narration and playback controls. Try the current surface dimensions first.

The underground story is about restoring a working lending library. The archive gives people aboard Alexandria something to read. The lending library gets books back into the hands of readers who can’t come aboard. A player with a complete archive still has a reason to take the first staircase.

**Playtest.** Start with one fragment missing, recover it above ground and return to the ship. The full epilogue plays and remains available for replay. A player who completed the archive before this expansion keeps that accomplishment.

## Surface recovery

Today the [transporter](../public/content/dialogue.yaml) declares an area thoroughly explored after the pages assigned to that trip are recovered. The [generator](../src/game/expeditions/generateExpedition.ts) can then draw two to four more loose fragments from the remaining archive and reserve one more for a vault where present. Visiting every destination once yields at most 56 fragments. Returning to one destination repeatedly can fill the whole archive.

In the new design, a player who leaves a 13-page site with eight fragments has five left there. Reopening the transporter, visiting another site or reloading cannot refill it. Taking the thirteenth plays the final salute. The transporter can now say “All 13 fragments recovered here” even if the player skipped a room or still has a keepsake to find.

[Generate each surface once per save](adr/0005-stable-surfaces.md). Keep rooms, page locations, map discoveries, the entrance, vault clue and open state consistent. A recovered chart stays recovered. An opened vault stays open, even if the player left its fragment inside. Make both local survivors and all the destination’s journals available from the first visit. People can change routines and dialogue, then leave for good if recruited.

- Count the vault page inside the total at the eight vault destinations. Opening the door before taking the excerpt leaves one page outstanding. Maple Street, East Branch, Riverside and Union Station keep all their fragments out in the open.
- At each of the four existing keepsake sites, leave one keepsake in the vault and place the other on the surface. Both can be found in one visit. Further vault design is out of scope.
- Keep completed destinations accessible. A player may still be looking for a second keepsake, a conversation with a survivor or a new commission. A return with no new pages should make sense even at a finished site.
- Credit existing saves by recovered fragment ID. The previous location of a recovery is irrelevant. Never require the player to collect an excerpt twice. Keep the order of existing shelf bindings.
- Derive the transporter count and collection status from the same list of missing home fragments. Reject or retry a map if any are missing or unreachable. A short placement list must never count as success.
- Extend the [navigation recordings](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/scripts/lib/navigation-lines.mjs#L65-L66) and [departure dialogue](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/scripts/lib/story-lines.mjs#L183-L188). Both cover at most five remaining pages today. Check narration at 13, 12, 6, 1 and 0, including a vault left open. Also check nearby page cues and room counts with narration enabled and with a screen reader alone.

### Surface capacity check

The following checks used the twelve-destination version linked above.

1. **Catalog fit.** All 155 fragments across 32 works can be assigned once to a destination already listed in their affinities. Any destination can take the smaller share. See [a worked allocation with links to all the excerpts](FRAGMENT_HOMES.md).
2. **Map capacity.** With 250 seeds per destination and a fresh collection, all 3,000 maps accommodated 13 individual finds, including a vault reward where present. An in-memory placement trial keeping loose pages at least four cardinal steps apart also succeeded on every map. The median walk to the nearest other loose page was six steps. The existing fallback layout ran on 32 Athenaeum seeds. A repeat using a full 155-fragment assignment with 12 at East Branch and 13 elsewhere also passed. East Branch was an example.
3. **Crowded surfaces.** The same 3,000 seeds also accommodated both survivors, all local journals, a map, applicable clues and up to 13 pages, with extra walkable journal tiles standing in for an entrance and the four additional surface keepsakes. No placement omissions, unreachable targets or spacing relaxations occurred. Test again with the actual interactions.

Try four steps of separation first. Relax spacing where necessary and always place every page. This experiment checked capacity and reachability. A playtest still needs to establish whether the rhythm of discovery, spoken prompts and uninterrupted readings feels right.

## Exploring the ship

Phase 1B opens all seven rooms on day one. Two walkable domes and one lift to the Bridge give Alexandria a sense of scale while keeping the journey to the transporter short. Press **Enter** from game controls anywhere aboard to choose an Earth destination.

### A walk from the transporter

1. **Archive dome.** Start on the [open central floor](SHIP_EXPANSION.md#room-to-explore). Kit and Felix flank the shelves and wren on the far wall. The reading desk and transporter have their own side bays. Keep the quick actions for the archive, crew and departure.
2. **Glass passage.** Walk to the lending dome. Make the passing hulls visible and give the player a brief, replayable description of what’s outside. This everyday passage is open on an empty save. The [vaulted bridge at 84 fragments](../scripts/lamplight-ship/README.md) remains a separate gallery milestone. Use “Bridge” for the command deck in directions.
3. **Lending dome.** [Preview the request board at the folding table](SHIP_EXPANSION.md#the-folding-table) and save a favorite finish for later. Three doors lead to the pantry, armory and Red’s workshop. Pack a meal at Nessa Pike’s counter, compare charms at Otis Hale’s fitting bench or ask Red to identify a find. Review [inventory](SHIP_EXPANSION.md#inventory-and-preparation) with **I** anywhere aboard.
4. **Lift and Bridge.** Take the lift from the lending dome to the Bridge. [Meet Captain Venn](SHIP_EXPANSION.md#captain-venn-and-the-fleet) in person for optional briefings that change as the archive grows. Look out over the colony fleet separately. The visit is available immediately even if the intercom is off. Broadcasts pause for the whole Bridge visit. The lift returns to the lending dome.

**[Walking and the ship directory](SHIP_EXPANSION.md#walking-and-the-ship-directory).** Walk freely or use **M**. **Here** describes the current room and offers guided walks within it. **Whole ship** takes the player directly to any room or station and waits for them to act.

**[The missing thimble](SHIP_EXPANSION.md#the-missing-thimble).** Phase 1B includes one optional shipboard story. Find the object in the glass passage, have Red appraise it and return it to Kit. Her workbench changes for good.

### The view from the Bridge

On the [intercom](../public/content/captain.json), Venn offers a look at the stars. At the [fleet window](SHIP_EXPANSION.md#captain-venn-and-the-fleet) she points out the school ship that borrows Alexandria’s biggest atlas every Thursday. A future school request could reveal what the children are planning. The tug and parcel boat are the same two ships seen from the glass passage.

See the [Phase 1B checks](SHIP_EXPANSION.md#implementation-checks) for room transitions, gallery growth and the return with the final fragment.

## Building the lending library

The lending library is a place the player walks into aboard Alexandria. Bringing things up from the catacombs lets the player build it out over time, with changes they can see, hear and explore. Survivors can come aboard. Haven, East Branch’s assistant branch manager, gets a place of honor.

Choose projects in any order. Each fixture has a fixed, named location and a small choice of finishes or decorations. Show what it costs, what’s on hand and what it will enable. Completed fixtures change the room’s appearance, description, sound and interactions. Keep paths and keyboard shortcuts stable when a project is built or decorated.

The existing archive already grows a garden, an orrery and a rose window as the shelves fill. Keep that progress legible separately from the lending library’s construction. The world already has other ships. [Nell mentions a chart of them](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/public/content/npcs.yaml#L263) and [Ravi is making mugs for the next one out](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/public/content/npcs.yaml#L552). A route to another ship and a route back to Earth give the library two kinds of borrowers.

**Possible projects.** A press lets Kit and Felix issue lending copies. A story corner gives recruits a place to read aloud. A dispatch desk carries commissions from the colony fleet. Ensure a player can finish any local lending story without building a different destination’s project first.

**Proposed transformation.** A folding table stands in a disused room. Recover the brass runners from the returns chute beneath East Branch. Fit them to the counter and hear the first parcel slide into its tray. In the room description, the unused counter becomes a working returns station. Leave the wall by the folding table for the request board. The first time Haven occupies the receipt printer, the interaction changes from “Print receipt” to “Request slow blink.”

### Finishing a destination

[Complete the surface collection and the local lending story](adr/0003-destination-completion.md) to earn a permanent recruit. Both goals are finite. A player can finish on Casual without finding every keepsake, rolling a rare drop or stepping on every tile. A new expedition can change the challenge without reopening a finished story. Recruitment is never a requirement for the main epilogue.

**Example at East Branch.** The archivist finishes the local lending story with a page still missing. Haven stays at the branch. Recovering the last page earns the invitation. After the move, Haven can be found and petted aboard ship. His basket remains at East Branch, where June is buying receipt paper again. The bulletin board still has work for the next expedition.

**Checks for the plan.** Finish the two goals in either order, or start from an existing full archive. Confirm that the same invitation becomes available once. After recruitment, reload and replay the destination. The recruit has one location, the local ending stays complete, and the remaining cast can still provide essential directions, conversations and services.

### The first loan

Proposed opening for the lending library. [Walter Hill](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/public/content/npcs.yaml#L505-L520) still has a stack of requests at East Branch. The lady in the blue house likes books with a dog on the cover. Walter always reads the last page first to make sure the dog is all right.

1. Walter hands the archivist a request slip. Under “Title” it says *Anything*. Under “Special instructions” it says *You know*.
2. Follow the route into the returns room below East Branch. Locate a parcel Walter packed on the last morning. The wrapping is intact except for one corner where he checked the ending.
3. Bring it back to Walter. The next time the archivist comes by, a different slip is on top of the pile.
4. “Same author, please. His biscuits are in the side pocket.” Walter looks in his bicycle bag. “I did tell her we had a cat.”

This is a small, complete story a player could finish at one destination. Longer term, the press, bindery and delivery routes could let the crew fill new requests using copies of the texts the player has rescued. A loan should leave the recovered original on the shelf.

### What brings the archivist back

A request board offers short commissions from readers. New descents can yield special editions, rare charms and decorations even after the destination is complete. A special edition adds something to an existing work, such as a recorded inscription from a former owner, a new illustration with a description, or a different reading. Identify fictional inscriptions as part of the game’s story and retain the original edition and source information.

All 155 archive fragments stay on the surface. A special edition gets its own collection entry, can be enjoyed after the epilogue and never changes the main completion count. Keep the existing reading available. A commission from a reader can be satisfied repeatedly across fresh descents, but turning in the same commission twice must never duplicate its rewards.

**Sample request.** A night watch officer asks for a short story to read aloud over the radio at four in the morning. Find a copy with the previous reader’s breath marks in the margins. The next transmission opens with a familiar intake of breath.

### Opening night

Completing all twelve local lending stories unlocks a fleet-wide celebration. Each destination sends back a short reply to something the player did. Recruits already aboard take part. The archive epilogue remains independent. The player can continue lending, finish missing surface collections and recruit friends after opening night.

**Proposed closing exchange.** Pearl holds up a ticket punched around every edge. The children at the island school have drawn a fleet of boats on the back of a packing slip. Captain Venn opens the channel for the first official request. A small voice asks, “Can I renew mine? Dad’s doing the voices this time.”

## Three floors at every destination

Each destination has three large story floors. Every floor has a milestone that permanently advances the lending story and opens a shortcut for future expeditions. A player can come home between milestones. After the third milestone, the catacombs remain available for fresh expeditions. There are twelve stories and 36 floor milestones to author, even if every layout is generated.

Every destination has a clearly marked entrance discoverable on its first visit. Its approach must be reachable without opening a vault or claiming a page. Stepping onto that tile never starts combat. Announce where it leads and wait for an explicit choice to descend. Leave the route to the surface transporter clear. Once discovered, the entrance is available from the ship, with direct return to the last reached waystation when available. A player who never chooses to descend keeps the existing quiet surface game.

### How big a floor feels

Every floor must contain **at least 25,000 reachable tiles**. Count distinct ground tiles reachable from arrival after walls, fixed obstacles and furnishings are in place. A disconnected annex cannot pad the count. The floor has named districts, landmark loops and a substantially shorter path to its story milestone. A player never has to survey the whole floor to advance.

Try a 200 by 200 grid divided into sixteen districts as a first measurement. At least 62.5% of those 40,000 cells would have to remain reachable. A district might be recognizable by the clatter of a conveyor or a row of numbered mail slots. Give it a name in the text and spoken room description. Place optional finds off the direct route and connect side paths back to familiar landmarks.

On Normal, target **15–25 minutes per floor** for a direct story trip. Try a safe stop every 5–8 minutes, a handful of ordinary encounters and one guardian. Optional districts can take much longer. There is no timer. Give reading and listening as much time as the player wants.

At today’s movement speed, 400 dry cardinal steps take one minute of uninterrupted movement. Count turns, navigation choices and backtracking separately when measuring a story trip. For each generated floor, check the route to the objective, exit, shortcut and any required map as well as the overall reachable area. Playtest time between meaningful decisions. A long empty corridor is a poor substitute for exploration.

### A possible descent at East Branch

1. **The courier tunnels.** Follow Walter’s old delivery marks to a buried sorting office. Recover the route book. The parcel lift can now take the archivist past the tunnels.
2. **The sorting hall.** Restart the conveyor and retrieve the brass runners for the returns desk aboard ship. A service stair opens to the last floor.
3. **The last chapter.** Find the parcel and settle the Scribbling Suit’s story. Reopen the dispatch gate so later expeditions can start at the sorting office and take a new request.

Test that completing a milestone twice can neither issue a second unique part nor close the original shortcut. A fresh request needs repeat rewards that still matter after the local recruit has moved.

### Leaving and returning

Each destination remembers [one current descent](adr/0004-persistent-descents.md). Roll a fresh seed when the player starts one. Generate a floor when it is first needed. A trip home, a visit to a different destination or a browser restart preserves that descent.

**Turning in a request.** Give the story or commission reward at handoff. Keep the old floors available until the player explicitly retires or replaces the descent. Before replacement, name the destination and warn about unfinished work, abandoned satchels and other known losses. Cancel keeps everything intact. Replacement preserves completed milestones, earned shortcuts, protected parts and recruitment. It affects only this destination.

- **Resupply trip.** Walk to a staffed waystation. Leave for the ship, restock and rejoin the descent there. An instant return to the entrance on Casual or map-equipped Easy retains discoveries and uses the last reached waystation when resuming. Use the entrance if none has been reached.
- **Interruption.** Resuming after closing the browser restores the exact position and turn, even during an encounter. Preserve the current prompt, answer ordering, resources and enemy intent. Resuming must never take a turn, award a second reward or serve as a free restock. Keep the audio launch gate.
- **Navigation.** A waystation is a place the player reaches on foot. Returning from the ship to that checkpoint is distinct from jumping between waystations in the field. A permanent shortcut survives the end of a descent.

**Test case.** On the second floor of East Branch, discover a locked room, open a nearby chest and settle an encounter. Go home, visit Union Station, collect a new surface page there and close the game. Returning to East Branch must reveal the same locked door, empty chest and clear passage. Start a new descent at East Branch and check that Union Station is unchanged.

**Save boundary.** Separate what belongs to the archivist and ship from what belongs to a descent. Carry the same player, supplies and library progress across destinations. Keep each floor’s layout, discoveries and resolved events with its descent. Preserve enough information to reproduce the original floor even after the collection changes. Loading an older save must never discard the archive or silently reroll a descent.

## Monsters from local books

Every monster has a literary source. A work with a fragment at a destination can supply a creature directly or inspire an original one through an image, object, fear or joke in the text. The connection belongs to the destination, so collecting the last page cannot empty its catacombs. A player who listens to a page should sometimes recognize a useful detail downstairs.

**Example.** In [*Little Women*, chapter 27](../public/content/texts/little-women/writing.txt), Jo’s family gauges her state of mind by her cap. An empty Scribbling Suit could be bent over a desk underground. Cap low, it guards. Cap askew, it winds up a blot of ink. Cap on the floor, it needs a kind word. Announce the cap and the impending action together, so the player can learn the pattern even without seeing the illustration or remembering the book.

**A possible future guest.** Daisy and Demi’s invisible [Naughty Kitty-mouse in *Little Men*, chapter VIII](https://en.wikisource.org/wiki/Page%3ALittle_Men_-_Alcott_%281871%29.djvu/144) is an excellent model for a monster invented by readers. The current collection contains *Little Women*. It would take a new literary connection to make the sprite a direct local encounter.

## Encounters

Monsters move when the archivist moves. Most can be avoided. The player can perceive a threat before contact and has time to decide what to do. Reading, listening, considering a menu or studying the map costs no movement. A guardian may block a story route, but a peaceful resolution must always be available.

**Befriend or disperse.** A peaceful win makes the creature friendly for the rest of this descent. A win by force disperses it into the book it came from. Either resolution clears the path, pays the same XP and loot once, and grants the same story credit. Befriending might let you return for a conversation. No permanent recruit, construction project, ending or collectible depends on the method.

**Retreat.** Flee always succeeds, including against a guardian. Return the player to safe ground and prevent immediate pursuit or automatic reentry. Restore the enemy’s original HP and trust, keep already spent supplies spent and grant no reward. A guardian still blocks its route. Flee never sends the player home.

**One turn at a time.** Offer Answer, Attack, Magic, Guard, Item and Flee. Players can change approach on any turn. A correct answer earns trust. Striking the creature reduces HP without adding trust. The first path completed ends the encounter. If you hit the Scribbling Suit once, then earn its full trust, it becomes a friend. No further enemy turn or second payout occurs.

**Tempo.** Aim for two to four turns against an ordinary creature on Normal. Give guardians a few more. Announce the next enemy action before asking for a choice. Guard reduces damage and restores magic. A correct answer prevents the enemy’s reply that turn. Spells should give both kinds of player interesting decisions.

**Magic.** Start with a few useful spells. Each completed local lending story teaches one more, inspired by a work at that destination. Equip a small selection and exchange spells aboard ship or at a waystation. No story, guardian or escape requires a spell from another site.

**Sample spellbook for a playtest.** Bookmark delays one announced attack. Mend restores health. Redact strips an enemy’s protective enchantment, exposing a chance to ask a question or strike. Try a rule that stops Bookmark from delaying the same attack repeatedly. Announce effects, duration and cost before confirmation. The Quay could teach Sea Change from *The Tempest*, turning an incoming blow into a small refill of magic.

**Interface.** Start with a short description, enemy intent and the available actions. Keep HP, magic, trust, effects and a turn history easy to review. Display the creature in the scene and give every interactive choice a real keyboard control with a stable name. Pause for input indefinitely. No precise timing, dodging or button mashing.

### Answer

Offer four untimed choices and free access to a short passage or historical note in text and audio. The reference is available even if the archivist hasn’t recovered the surface page. Consulting it does not claim the fragment. Include lifelines such as 50/50 and Ask Felix. Getting a question wrong allows the announced enemy turn, explains the answer and offers a fresh question next time. Earned trust remains. A careful player can succeed on Hard using only the game’s resources.

**Example from [*Little Women*, chapter 27](../public/content/texts/little-women/writing.txt).** Jo’s cap has just landed on the floor. What would someone in the March household infer?

- A. She is ready for company.
- B. She is in despair over her writing.
- C. She is excited by a new idea.
- D. She is settling into hard work.

**Explanation after answering.** B. Jo throws off the cap in despair. When the red bow stands up again, the family knows it’s safe to speak. The Suit repeats that gesture downstairs.

**Question bank.** Ship reviewed questions, sources and narration with the game. Start with a small East Branch set covering its literature and history. Draw without replacement until the relevant pool is exhausted. Keep the current question and remaining order through interruptions. Measure repetition across first and repeat trips in playtests, then expand the pools that run dry first.

**Content checks.** Each literary or historical question needs a verified source, a precise locator, one defensible answer in that edition, three believable distractors, an explanation and a satisfying hint. Review for translations with different names, questions that reveal another answer and answers that rely on seeing a picture. Keep the answer attached to its text when shuffling choices or removing two with a lifeline. Let players replay the prompt or reference without spending a turn.

**Playtest.** Hold a movement key or start a guided walk toward a corner. As a monster comes within warning range, stop the walk, give its name, bearing and distance in words and let the player react before another step. Keep the warning available for review. Hearing it twice or reading a nearby page has no effect on monster positions.

## Growth and preparation

The archivist has one permanent level across all destinations. Resolving an encounter by either route and reaching exploration milestones earn XP. Stats grow automatically. Any first floor should welcome a new archivist. Later floors raise the challenge, and repeat jobs can offer a tougher version for a player who wants one. A veteran can revisit early territory and feel how far they’ve come.

**Playtest.** Start a fresh save at each destination. Verify that its first floor is approachable without a visit elsewhere. Compare two characters who cleared the same milestones by opposite encounter routes. Neither should need to grind to keep up. Reentering a cleared room, repeating a conversation or loading a save cannot award the same XP again.

### Packing for a descent

In [Phase 1B](SHIP_EXPANSION.md#inventory-and-preparation), pack one free meal and equip one starter charm. Both choices survive surface trips. The first descent in Phase 2 will put them to use and introduce weapons and armor.

Equip one weapon, one suit of armor and one charm. Carry six stacks of supplies. Keep project parts, salvage, equipment and collectibles separate from those six slots. A full pack must never block a story pickup or force the loss of a unique find.

| Station | Purpose | Example to try |
| --- | --- | --- |
| Pantry | Choose healing food and temporary boosts. | Soup restores HP. A night-shift pancake gives extra magic for the next encounter. |
| Armory | Compare current and candidate gear, including effects on peaceful play. | A brass book clasp protects against one failed answer. A binder’s awl pierces armor. |
| Red’s workbench | Have the ship’s maintenance robot identify mysterious finds. | A perforated strip of brass turns out to be a music roll. Install it in the lending room and hear a tune from the Cathedral. |

**Appraisal test.** Identify an object, leave the workbench and reload. The name, description and effect stay identified. Replay the description without paying again or acquiring another copy. A required part should be recognizable on pickup. Keep the eight existing [surface keepsakes](../src/game/lamplight/keepsakes.ts) accessible in Curiosities.

## Difficulty and rescue

Always preserve story items, surface fragments, XP, equipped gear, discoveries, construction and recruitment. Tell the player at pickup whether an item is protected or at risk. A waystation or return to the ship secures loose salvage. Without a previously visited waystation, use the entrance for rescue.

Choose a setting aboard ship or at a staffed waystation. Each floor has its own chart. Changing difficulty keeps progress, claims and previous losses intact. Hard hides even a previously found chart. Switching back restores access according to the new setting. Casual grants immediate use without marking the physical chart as found on Easy or Normal.

| Setting | Underground map and return | Encounters and setback |
| --- | --- | --- |
| Casual | Map on arrival, return to entrance always available | Trivial. Prevent defeat. |
| Easy | Find the map to unlock return to entrance | Forgiving. Rescue keeps everything still carried. |
| Normal | Find the map, no fast travel | Light tactical play, around Mystic Quest. Rescue to the last waystation costs loose salvage gathered since the last deposit. |
| Hard | No map | Demanding, around Final Fantasy IV. Rescue costs newly gathered, unsecured consumables. Loose salvage stays in a recoverable satchel where the archivist fell. |

**Local information is available on every setting.** Keep the current room, exits, bearings, nearby threats, interaction prompts and repeatable descriptions available in words and sound. Hard removes the floor chart and automatic routes to distant places. A written and spoken trail from the waystation can lead back to a lost satchel. Normal allows a guided walk on a recovered chart. Steps, warnings and monsters still count. Only Casual and chart-equipped Easy offer an instant return to the entrance.

**Test case.** Defeat the archivist while carrying a unique part for Haven’s desk, some loose salvage and a newly found meal. Confirm the desk can still be built on every setting. On Hard the satchel can pay out once, even if the player reloads at the moment of recovery. Spent supplies stay spent.

## Story ideas to try

These are pitches. The passages are already in the game. A trial assignment keeping all twelve passages at the proposed locations still fits the full 155-fragment catalog. The four neighborhood stories also draw on the [survivors](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/public/content/npcs.yaml#L454) and [journals](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/public/content/journals.yaml#L122) on main.

### Ruined Scriptorium · Temporary Storage

In the [Scriptorium diary](../public/content/journals.yaml), Martha assures the staff that moving the rare books downstairs is temporary. The evacuation memo says the staff left four hundred thousand volumes. A sign at the first landing still reads *Temporary storage*. Underneath, in three successive hands, someone has added the dates of the last three inventories.

At the foot of the stairs, **The Pattern** from [*The Yellow Wallpaper*](../public/content/texts/wallpaper/pattern.txt) slips across shelves like bars. Hold the lantern steady to pin it in place. The woman behind the paper is trying to get out. The thing you fight is the cage.

**A press for Felix.** The [Scriptorium’s press has buckled](../public/content/sites.yaml). [Felix thinks there’s room for one aboard ship](../public/content/felix.json). Salvage enough to get one working. Kit binds a classroom set for [Tomás’s Friday ferry](../public/content/npcs.yaml). Next Friday the children send back a drawing of a boat for every book they finished. One has wings.

### Cathedral of the Last Canticle · The Choir Below

Follow Anselm’s unreliable staircase past the existing crypt. A **Flaming Brand** from [the closing lines of *Paradise Lost*](../public/content/texts/paradise-lost/departure.txt) sweeps across the east door. Each face on the gate sings one part of a chord. Find the pencilled part for a singer absent from the official choir list. When Imani sings it, someone supplies the harmony.

### Shattered Collegium · The Extension

[Rowan’s terminal](../public/content/npcs.yaml) wakes up. It insists that Holmes counted eighteen steps. Consult [Watson’s account](../public/content/texts/holmes/stairs.txt) and answer seventeen. A panel slides open. “Thank you. I’ve been trying to find the extra one for twenty years.” In the next room, [a yellow eye opens](../public/content/texts/frankenstein/november.txt). The **November Experiment** draws breath through an entire laboratory of bellows. Its first words are a request for a maker’s name.

### Overgrown Athenaeum · The Root Cellar

Theo’s vine has annexed a fourth bench. Its **Lion of Thorns** rushes out of the hedge, then kneels to lick the archivist’s hand as in [*The Faerie Queene*](../public/content/texts/faerie-queene/lion.txt). The print of its paw is the seal on a treaty granting the vine the benches in perpetuity and the groundskeepers right of way.

### Drowned Quay · The Old Waterline

At low tide the customs hall opens onto streets with mooring rings above the shop doors. The [mouse on Tomás’s manifest](../public/content/journals.yaml) is taking tickets. Each time the bell rings, the **Coral Ferryman** from [Ariel’s song](../public/content/texts/tempest/sea-change.txt) grows another rib and demands a fare. His pearl eyes recognize a child’s model ferry. He has been keeping a seat for its maker.

### Last Opera House · The Trap Room

Pull a counterweight and the forest goes up, leaving a ballroom door at floor level. The painted **Understudy** copies your last move, even when you guard. As in [*The Picture of Dorian Gray*](../public/content/texts/dorian-gray/mouth.txt), its mouth betrays what the mirror conceals. Retrieve the spectacles sewn into Death’s pocket. Through them, every enchanted prop carries its wardrobe label.

### Aurora Observatory · The Long Exposure

The **Negative** from [the eclipse in *The Time Machine*](../public/content/texts/time-machine/eclipse.txt) swallows the mountains on a glass plate, one peak per turn. Among the plates is a contact sheet of Yuna’s sister testing the shutter. All but one exposure is a thumb. On the back of the last, in the same hand as Yuna’s overdue notice, “You can keep it.”

### House of Caravans · The Night Register

Under the inn, a **Diamond Serpent** from [Sinbad’s second voyage](../public/content/texts/arabian-nights/valley.txt) ducks for cover whenever something broad and winged passes overhead. An open atlas casts a remarkably convincing shadow. Match the worn corners of a dozen dictionaries to the routes in the old guest register. Samir gives the ship a forwarding address for its first hundred-year renewal.

### Maple Street Middle School · Room Thirteen

The chalk treasure map leads through a service stair to a science fair that never got taken down. [Alice’s flying pack of cards](../public/content/texts/alice/cards.txt) has taken over the probability exhibit. A **Deck of Leaves** deals its next attack face up. Bring Dot a crate from the exhibit and she can send the girl on the colony a rubbing of the tape marks that tell her exactly where every crate goes.

### East Branch Public Library · The Holds Shelf

The [Scribbling Suit](../public/content/texts/little-women/writing.txt) has been rewriting an unhappy last chapter for twenty years. The wastebasket is overflowing. The book Walter packed lies underneath it. Let the Suit read the real ending. The first thing it writes of its own accord is a borrowing slip.

### Riverside Rec Center · The Deep End

In the surge tanks, [Emily Dickinson’s frog](../public/content/texts/dickinson/nobody.txt) has found an audience. **Somebody** bellows his own name. A bank of empty bleachers bellows it back. Every encore makes him stronger. The only autograph he ever gives goes on the bottom of a double-handled mug for Captain Venn.

### Union Station · Left Luggage

Two **Platform Announcers** promise news of everyone who ever left the station. [The Sirens in *The Odyssey*](../public/content/texts/odyssey/sirens.txt) have found the public address system. In the lining of a little coat are two names. Let Pearl punch a ticket all the way round again, then send it up to the boy on the colony. This time the boy punches one for her.

### Aboard Alexandria

[Captain Venn](../public/content/captain.json) mentions Red, the maintenance robot in the vents, and a night shift that always misses pancakes. In the [pantry](SHIP_EXPANSION.md#pantry), Nessa explains why the clock runs fast. She slipped Red a pancake through the grille. He sent back a receipt. “Gasket, edible.”

## Technical approach

These are engineering recommendations for the first playable tests. Keep the existing separation of [game rules, rendering, controls and saved progress](ARCHITECTURE.md). Prove the choices below against a real full-size floor before committing to a storage format or producing assets for twelve sites.

### Generating the world

1. Assign each fragment an explicit home in the existing content catalog. Validate coverage, uniqueness, totals and each creature’s connection to a local work. Build transporter counts from missing IDs instead of regenerating a dozen maps. Reserve fixed surface locations before filtering out claimed finds.
2. Choose a random seed once per descent. Derive independent sequences for each floor’s layout, encounters, treasure and scenery. Give the layout a version. A player should be able to report a seed for debugging. The game need not ship a bank of pregenerated floors. Keep authored characters, story objectives and distinct site landmarks within the generated layouts.
3. Generate a connected network of districts and loops first. Choose the direct path, entrances, waystations and milestones. Vary the local shape using site-specific rules and the project’s existing rot.js helpers where useful. Give local builders a fixed work budget. A wall-clock timeout can cause two devices to produce different layouts from the same seed.
4. Measure reachable area with a flood fill after placing blockers. The existing [terrain set](https://github.com/sethwilsonUS/starship-alexandria/blob/e29b1fc246e7da38debd6dd74a8ac5a19da23418/src/game/expeditions/semanticTilemap.ts#L25-L52) includes tiles under solid furniture. Validate the actual paths, including peaceful access to required encounters, keys before locks, a reachable map on Easy and Normal, retreat space and routes back out. Limit retries and supply a deterministic fallback that meets the same area and access rules.
5. Keep only the active floor in play. Build large layouts away from the input loop if measurements warrant it. Render nearby districts and update changed fog regions. Use actual floor bounds for visibility and discovery. The [current visibility defaults](../src/game/systems/FOVSystem.ts) stop at 50 by 50. Check both renderers at district boundaries and beyond row and column 50. Measure map-opening latency, walking responsiveness, memory and repeated floor transitions.

### Saves and recovery

The [v8 save](ARCHITECTURE.md#save-v8) keeps the archive and shipboard choices. It restores the player at a named stop aboard or on the central floor after an interrupted surface trip. It cannot resume an underground turn. Twelve concurrent descents with three visited floors each could cover at least 900,000 reachable tiles. Avoid rewriting every explored coordinate on each step.

- Prototype compact discovery masks and per-floor changes, with a versioned layout or reproducible original inputs. Keep the active position, encounter, next action, question order and random state together. Test a transactional browser store such as IndexedDB for the large records. Keep the original save intact until each migration succeeds. Test upgrades from v7, the v8 inventory introduced in 1B and the later 1A surface plans. Carry forward the ship stop, crew story, supplies, gear and preferred project finish when present. Include players who skipped a release.
- Commit a pickup, encounter outcome, appraisal, milestone or project and its consequences together. A reload may neither duplicate a reward nor consume an item twice. Preserve protection against failed writes and a newer save in another tab. Surface any save failure in text and speech.
- Test all twelve slots populated, settings retained, an update with an older generation version, unavailable storage, a full store and competing tabs. An incompatible layout needs a recovery path that preserves permanent progress and explains what happened.
- Preserve a pending epilogue if the player picks up page 155, descends, closes the browser and eventually returns from a waystation. Deliver it once on a safe return to the ship, without overlapping an invitation, opening night or project reveal. Keep manual replay available.

### Accessible play and production

The dedicated audio-only mode is out of scope. Keep the current keyboard and screen-reader experience throughout this work. Convey every essential state outside the canvas. Make named stations, local navigation, movement warnings, action costs, intent, choices, inventory comparisons, pickup risks, construction and story changes available in text. Pair new spoken lines with local audio, captions and replay controls. Respect narration settings, reduced motion and the existing speech channel.

Test keyboard-only play and VoiceOver with game narration both off and on. Check focus on encounter entry, after a reference, after a wrong answer, after a turn, on returning to the field and after reloading. At 200% zoom keep the active choice and its consequence readable. [Guided walking](ARCHITECTURE.md#recovered-chart-and-guided-walking) must respect warnings just like manual movement. Check Hard with sound muted and without looking at the canvas in separate passes.

## Delivery phases

Build **1B first, then 1A**, keeping the original phase names. Both precede the first underground floor. Finish East Branch before expanding to the other destinations. Later groupings can change after the East Branch playtest.

### 1B. Explore the expanded ship

The [expanded ship](SHIP_EXPANSION.md) connects both domes, the glass passage, three side rooms and the Bridge. Every stop is accessible on foot or through the directory on a new save. Construction, loans and recruitment come later.

**Playtest.** Start with an empty shelf, pack a meal, compare and equip starter charms, finish [the missing thimble](SHIP_EXPANSION.md#the-missing-thimble), save a request board finish and speak to Venn on the Bridge. Reload aboard, then make a trip using the existing transporter and surface generator. Repeat on an established save with the rose window, with a keyboard alone, and with VoiceOver.

### 1A. Finish a surface for good

Across all twelve destinations, an existing or new player can complete every surface in one visit each. Prove this on the crowded placement check, then in actual play. Verify narration through the largest count, permanent maps and opened vaults, lingering rewards, both survivors and all journals. Revisit an empty site. Complete and replay the archive epilogue with no descent. Keep the expanded ship and reader usable throughout. Load the [Phase 1B save](../e2e/fixtures/phase-1b.json) and check that shipboard choices survive the surface changes.

### 2. One full-size floor at East Branch

Bring the expanded ship and the new surfaces together at East Branch. Open its marked entrance. Complete a 25,000-reachable-tile floor with a short route, one waystation, an optional detour and one local guardian. Let the player take the gear and meal they packed, sneak past a creature, resolve an encounter either way, save during a question, recover a project part and build the first useful fixture back in the lending room. The courier route book could unlock a working request board with the finish chosen in 1B. Keep Haven at the branch.

**Decision before expanding.** Walk the same seed on Casual and Hard, win peacefully and by force, and time a direct Normal trip. Check actual input latency, reading pace, quiz repetition, navigation confidence, discovery density and exact resume. Revise the first floor if testers cannot reliably find a way back or describe what their trip changed aboard ship.

### 3. Complete East Branch

Finish the three-floor story, build the returns desk, earn a spell and invite Haven. Prove his move is permanent. Expand Red’s appraisals to underground finds. Include at least one special edition, one repeat commission and a deliberate replacement of the old descent. Exercise all four settings, flight, rescue, lost salvage and direct return. Verify the story and surface goals in both orders.

### 4. Prove the second destination, then expand

Try the Scriptorium next to test a vault, existing keepsakes and a different layout. Follow a lead back to East Branch without losing either descent. Build the press before and after the returns desk in separate saves. Then add destinations in small, playable groups. Each provides its three milestones, distinct district layouts, locally sourced creatures and trivia, a spell, a recruit, a library contribution, repeat work and an opening-night reply.

### 5. Open across the fleet

Complete the twelve-story celebration and continue lending afterwards. Test it before, after and on the same return as the main epilogue. Verify that neither outcome requires a particular difficulty, combat style, rare collectible or complete survey. Run the full accessibility, save migration, generator, performance and content checks against all twelve destinations before release.

### For the ticket breakdown

Split each phase into small playable changes. Use the examples and test cases above to describe observable outcomes. Start 1A with the [shipboard progress from 1B](SHIP_EXPANSION.md#before-phase-1a) intact. Keep the surface fixes independent of combat. Let the first complete East Branch floor establish what is practical before multiplying its content. Reserve final numbers for playtesting, especially encounter frequency, damage, trust, stack sizes, spell costs, lifelines, salvage prices, drop rates and question counts.

The example page assignments, names, dialogue, enemies, project costs and spell effects can change during content review. A dedicated audio-only exploration mode and a wider vault redesign are outside this plan. No phase depends on removing today’s keyboard, screen-reader or narration support.
