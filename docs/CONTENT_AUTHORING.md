# Content authoring

All runtime narrative content lives under `public/content/`. Edit that tree directly; do not create a second root-level `content/` directory. The validator rejects a legacy root tree so local play, tests, and production cannot read different versions of the archive.

No TypeScript change is required when editing an existing excerpt, NPC line, journal, or vault line. Reference each new NPC, journal and vault ID in its destination’s entry in [sites.yaml](../public/content/sites.yaml). See [Theme authoring](THEME_AUTHORING.md) for an example.

## Files

| File | Purpose |
| --- | --- |
| `public/content/sites.yaml` | Destination names, field notes, room names, workplaces, vault locations and content references, keyed by site ID |
| `public/content/books.yaml` | Work, edition, source, excerpt metadata, and the shelf's `archivistNote` |
| `public/content/texts/<work-id>/*.txt` | Displayed public-domain excerpt bodies |
| `public/content/npcs.yaml` | Destination NPC identity, first meeting, return visits and any vault dialogue |
| `public/content/ship-crew.json` | In-person conversations, Venn’s log, descriptions and confirmations aboard ship |
| `public/content/journals.yaml` | Themed environmental writing |
| `public/content/vaults.yaml` | One clue and vault story for each of the eight destinations with a vault |
| `public/content/dialogue.yaml` | Transporter choices and dynamic hint templates |
| `public/content/gameloop.yaml` | Opening transmission, empty Curiosities hint and collection-completion dialogue. The final line may carry `choices` (e.g. the `epilogue-reading:<fragment-id>` action opens a recovered excerpt) |
| `public/content/how-to-play.json` | Shared visible guide copy and spoken control phrasing |
| `public/content/artifacts.yaml` | Persistent curiosity metadata |

## Refresh the game index

`npm run dev` and `npm run build` generate [contentIndex.ts](../src/game/expeditions/contentIndex.ts) from the site and book catalogs. During an editing session, run `node scripts/refresh-game-index.mjs` after changing a site, an excerpt ID, the excerpt order in the YAML or any affinities. Include the regenerated file with the YAML changes. Editing the text of a passage alone needs no refresh.

## Add a public-domain excerpt

Each excerpt pairs a plain text file with a catalog entry.

1. Confirm that the exact edition is public domain in the United States. Record the source before editing the excerpt.
2. Copy only the intended passage into a UTF-8 `.txt` file below `public/content/texts/`. Preserve the edition's wording, spelling, capitalization, lineation, and punctuation.
3. Remove Project Gutenberg headers, footers, transcriber boilerplate, and navigation material.
4. Add or update the work in `public/content/books.yaml`.
5. For a new work, write an `archivistNote` in the ship archivist’s voice. Add its SVG under `public/lamplight/plates/` and register its ID in [bookplates.ts](../src/game/lamplight/bookplates.ts). Works without an illustration use the ship’s emblem.
6. Refresh the game index and run `npm run validate-content` and `npm test`. The tests compare the generated data with the YAML.

The production build bundles the listed text files into one static response at `/content/fragment-texts`. Keep editing the individual files. The loader can fetch any missing passage from its original URL.

Use a blank line between paragraphs. For new prose, let the reader wrap each paragraph to fit the page. Keep the original line breaks in poetry, songs and speaker cues.

If an existing recording uses a fixed-width transcription, mark its wrapped paragraphs with `proseLines` in the fragment entry. Each pair gives the first and last source lines of one paragraph, counted from 1, including both ends. For example, `proseLines: [[2, 15]]` leaves Bottom’s name on line 1 and wraps his speech as one paragraph. Ranges cannot overlap or contain blank lines. This affects display only. The narration script and its source text stay intact.

```yaml
books:
  - id: paradise-lost
    title: Paradise Lost
    author: John Milton
    source:
      provider: Project Gutenberg
      ebookNumber: 26
      edition: Twelve-book edition prepared from the Joseph Raben etext
      url: https://www.gutenberg.org/ebooks/26
      publicDomainNote: Public domain in the USA
    archivistNote: "Milton dictated a lost world he could not see. We carried one back to him."
    fragments:
      - id: paradise-lost-book-1
        label: The Invocation (Book I)
        order: 1
        textFile: paradise-lost/book-1-invocation.txt
        sourceLocation: Book I, opening invocation
        themeAffinities: [cathedral, scriptorium]
```

### Work fields

- `id`: stable lowercase identifier; do not repurpose an existing ID for another work.
- `title`, `author`: reader-facing catalog copy.
- `archivistNote`: one or two sentences in the ship archivist's voice, shown on the library shelf once the work has a recovered fragment. Required.
- `source.provider`: currently must be exactly `Project Gutenberg`.
- `source.ebookNumber`: positive integer from the Gutenberg record.
- `source.edition`: specific translation, editor, publication, or edition represented by the text.
- `source.url`: exactly `https://www.gutenberg.org/ebooks/<ebookNumber>`.
- `source.publicDomainNote`: exactly `Public domain in the USA`.
- `fragments`: the excerpts included in this game.

Do not add `totalFragments`. Collection progress is the number of included `fragments`; the loader derives it.

### Fragment fields

- `id`: globally unique, stable save identifier.
- `label`: reader-facing passage title.
- `order`: integer used to sort excerpts within the work.
- `textFile`: path relative to `public/content/texts/`; it may not escape that directory.
- `sourceLocation`: exact book/chapter/canto/scene/line context for the selected edition.
- `themeAffinities` accepts one or more of `scriptorium`, `cathedral`, `university`, `gardens`, `harbor`, `theatre`, `observatory`, `caravan`, `school`, `library`, `rec` and `depot`.
- `editorialContext`: optional concise context written by the project, clearly separate from the source text.

Affinities guide placement without making excerpts exclusive to a site. The generator prefers uncollected excerpts with the matching affinity, reserving a vault reward first if the site has one. For example, Luis taught *Treasure Island* in room twelve, so the school is a good place to find a page from his class set.

Because fragment IDs are persisted, renaming one makes an older save lose that collected reference. If a rename is unavoidable, add an explicit migration and a regression test.

## Add or revise an NPC

Each destination has exactly two eligible NPCs. An expedition places one or two of them without duplication. For a site without a vault, follow Dot’s example in [npcs.yaml](../public/content/npcs.yaml) and write just `firstMeet` and `return`. A character assigned to any site with a vault needs all four stages.

```yaml
npcs:
  - id: imani
    name: Imani Vale
    role: Choral historian
    themeIds: [cathedral]
    firstMeet:
      - speaker: Imani
        text: "Careful on the nave stones."
    return:
      - speaker: Imani
        text: "The hymnal's figures are not a page number."
    returnWithClue:
      - speaker: Imani
        text: "So the hymnal surfaced. Take it down to the crypt."
    postVault:
      - speaker: Imani
        text: "The reliquary is open? Then the last note resolved after all."
```

- `firstMeet` is used before this NPC has been discovered.
- Every spoken line needs a local recording. For a new line with variable text, provide a sequence of recordings for all possible substitutions, as in Martha’s room list.
- `return` is the usual conversation on later visits.
- `returnWithClue` replaces `return` when the player has the clue and the vault is still sealed. Acknowledge the clue and point toward the vault.
- `postVault` is used after the current vault opens.
- Give each survivor line a speaker. Put narrated stage directions and variable phrases in the [story script](../src/content/storyScript.mjs) and assign a reader before adding them to the dialogue.

Either survivor may appear alone. Give each a reason to be there and a way to help the player find the books or the clue. Keep the site’s `npcIds` in `sites.yaml` synchronized with this pool. Use `workplaces` to associate a character with a named room, such as Bea in the wardrobe.

## Add a journal

Every destination needs at least one eligible journal. The game uses `themeIds` in `journals.yaml` to build each pool. Also list new entries in `sites.yaml` under `journalIds` for generation without a loaded catalog.

Three entries have fixed locations in [the generator](../src/game/expeditions/generateExpedition.ts). Preserve these IDs so the notes stay with their surroundings. The generator also picks one entry from the remaining pool when available.

| Journal ID | Location |
| --- | --- |
| `journal-school-yearbook` | By the lockers |
| `journal-library-haven` | At the circulation desk |
| `journal-depot-cashbox` | Beside the open cashbox in Booked Solid |

```yaml
journals:
  - id: journal-university-notes
    title: Lecture notes on forbidden knowledge
    themeIds: [university]
    lines:
      - text: "Discovery does not excuse the discoverer from consequence."
      - text: "Who is allowed to learn, and who benefits from calling the distinction natural?"
```

Journal IDs are durable progression identifiers except for vault clues. Do not use a general journal entry as a cross-expedition vault key.

## Author a vault loop

[The validator](../scripts/validate-content.js) requires one vault record for each destination in `VAULT_THEMES`. Omit the vault record and the `sites.yaml` vault field for the school, library, rec center and station. Every vault and clue ID must be unique. The player finds the clue, then interacts with the vault. The player never has to type or remember the four-digit value.

```yaml
vaults:
  - id: vault-university-special-collections
    themeId: university
    name: Special Collections Lockbox
    clue:
      id: clue-university-registrar-memo
      title: Registrar's emergency memo
      lines:
        - text: "The memo's retention code is circled in red: {code}."
    dialogue:
      locked:
        - text: "The lockbox is sealed behind a university inventory plate."
      opening:
        - text: "The registrar's memo supplies {code}. You align the manual tumblers."
      opened:
        - text: "The Special Collections lockbox remains open."
    exhaustedReward:
      journalTitle: Minutes of the last faculty meeting
      journalText: "Whatever survives us must remain available to students we will never meet."
```

At least one clue line and one opening line must include `{code}`. The runtime substitutes the expedition's deterministic code. `exhaustedReward` is used after every catalog excerpt has been collected; it supplies a lore note instead of inventing another excerpt.

Keep the vault label, preferred room and content IDs in `sites.yaml` aligned with `vaults.yaml`.

## Transporter and game-loop dialogue

`dialogue.yaml` contains the three transporter states: no new fragments, fragments still present, and all fragments recovered. Choice `action` values are runtime contracts; reuse existing values instead of inventing prose-like action names.

`gameloop.yaml` opens with the three required fields `prologue.narrator`, `prologue.readingRoom` and `prologue.alexandria`. These lines appear on the first launch. The required `archive.emptyCuriosities` hint appears until the first keepsake is recovered. Keep it aligned with the [sites that hold keepsakes](../src/game/lamplight/keepsakes.ts). The `victory` section plays once the last fragment reaches the ship.

```yaml
victory:
  lines:
    - text: The final fragment has been recovered.
```

## Recording the cast

Each survivor has a distinct ElevenLabs voice in [the cast list](../scripts/lib/survivor-cast.json). Edit the spoken words in `public/content/npcs.yaml`. Keep performance tags in [the direction file](../scripts/lib/survivor-directions.json). A single tag sets the opening delivery. An array assigns one tag per sentence, with an empty string for natural delivery. The tags stay out of the player’s transcript.

IDs use the NPC key, conversation stage and zero-based line index. Check the directions after reordering lines. Martha’s hint uses the short introduction before `{rooms}` in `dialogue.yaml` followed by the names of rooms that still contain pages. A separate clip covers the empty list. Keep the names in the same order as the Scriptorium entry in `sites.yaml`.

Aboard ship, edit [Kit’s lines](../public/content/bookbinder.json), [Felix’s lines](../public/content/felix.json) or [the captain’s announcements](../public/content/captain.json). Each key identifies one spoken line and must remain stable when the words change. For example, `ladder` becomes `npc.kit.ladder`. Kit responds to the collection and gallery milestones. Felix answers the opening call, so keep him on the same Chris voice used by Alexandria. The [voice mixer](../scripts/lib/mix-survivor-voice.mjs) gives only `npc.captain.*` clips the band-limited intercom sound. Keep cue tones separate from the spoken lines. None of these roles belongs to an Earth destination pool.

Edit [the ship script](../public/content/ship-crew.json) for Nessa, Otis, Red, the thimble story and the Bridge. Each character section uses IDs like `npc.red.report`. The mixer gives Red’s voice short reflections from inside his chassis. Kit shares her `npc.kit.*` keys with the bookbinder file. Keep each key unique across the two files. Janet plays Venn in both places. Use `npc.venn.*` for the Bridge and keep those lines out of `captain.json`, which feeds the intercom rotation. George records the `guide` section as `nav.ship.guide.*` with the navigation prompts. Use the full `npm run generate-voices` command to include these prompts.

If a take clips the final syllable, append `"[short pause]"` as the last entry of its direction array. The voice mixer trims excess silence. The [recording script](../scripts/lib/survivor-lines.mjs) supplies spoken spellings for Currer Bell, Du Bois and Noman, preserving the original spelling on screen.

1. Run `npm run generate-voices:npcs` to see the number of changed recordings and input characters. This is local. Add `-- npc.bea.return.1` to select a specific line.
2. To spend included credits, set `ELEVENLABS_API_KEY` in the editor’s environment and run `npm run generate-voices:npcs -- --record`. The generator checks the plan balance and leaves a reserve. It keeps the raw takes in `.asset-cache/voices` or `VOICE_CACHE_DIR`. Keep this cache and the key out of Git. Unchanged takes are reused.
3. Review the files against the script. To try a different delivery, adjust the direction and repeat the recording step. The opening transmission and Martha’s first line are film takes. If either text changes, supply the revised master at the path printed by the planning command.
4. Use FFmpeg 8.1 with libmp3lame, libvorbis and ffprobe on the path. Run `npm run generate-voices:npcs -- --publish` to measure loudness and pack the reviewed performances in both formats. This step runs offline. To remix a reviewed cached take, use `--publish --replace` with its line ID.
5. Run `npm run validate-assets` and `npm test`. Commit the direction and cast edits, changed audio pairs and manifest together. If you retire a line, remove its two audio files, direction and manifest entry as well.

## Recording the rest of the game

`npm run generate-voices` plans the entire script offline. To work on a single performance, append its ID, for example `npm run generate-voices -- book.dickinson-hope`. Use the same review workflow as for the cast. Only `--record` contacts ElevenLabs. Put `--record` or `--publish` after the npm separator. Install FFmpeg 8.1 and ffprobe with the audio filters including `apad`, libmp3lame and libvorbis before recording navigation lists or publishing.

- Each fragment in `books.yaml` needs a reader and direction in [book-directions.json](../scripts/lib/book-directions.json). Use the same actor for a whole book. Check the [cast notes](READING_CAST.md) and listen to the title, editorial context and whole passage together. Pronunciation substitutions affect only the recording. A final pause gives the voice space to finish. Set `endPause` to false for a take that needs no extra time.
- Assign journal readers, handwritten quotations, shelf notes and changes of delivery in [story-lines.mjs](../scripts/lib/story-lines.mjs). Keep the actual dialogue in the content documents. The [shared story script](../src/content/storyScript.mjs) also supplies keyboard prompts, vault splits and transporter questions. Preserve the pauses and leading zeroes in a four-digit combination.
- [Navigation](../scripts/lib/navigation-lines.mjs) records lists of up to twelve short items together. The splitter uses word timing and quiet intervals to find boundaries. Listen to each cut in isolation and in a complete route or room announcement. For a bad join, correct the cached WAV or pick up a single line. To split a cached session again offline, repeat the same selection with `--split` before publishing.
- The visible guide and recorded briefing both use `public/content/how-to-play.json`. Keep each control’s `spoken` value natural to hear. Use `npm run generate-voices:how-to-play` to check only the guide.

For an edited take, save a reviewed WAV with the same base name as the cached MP3. Both distribution formats come from the same mix. The generator checks the included account balance conservatively. A key can have a lower quota. For large sessions, work in small selections and check actual usage between them. Keep keys, raw performances and editor files out of Git.

Run `npm run validate-assets` and `npm test` after publication. Validation compares the full authored script, roles, model, generation settings and both media hashes with the manifest. Tests assemble cues from real content, including route distances and vault combinations. Manually test pause, resume, replay, changing selections and closing a dialogue during its spoken hint.

## YAML style

- Indent with two spaces; do not use tabs.
- Quote strings when punctuation could be parsed as YAML syntax.
- Prefer `>-` for long prose that should display as one paragraph and `|` when line breaks are meaningful.
- Use typographic punctuation only when it belongs to the selected source edition or intentional project prose.
- Keep IDs lowercase and stable; use hyphens as separators.
- Do not place secrets, remote runtime URLs, or generated build output in content files.

## Validate a change

```bash
npm run validate-content
npm test
npm run typecheck
npm run build
```

Check for these common validation errors.

- Missing or duplicate IDs
- Unknown or duplicate theme references
- Missing text files or paths outside `public/content/texts/`
- Empty excerpts and Gutenberg header/footer boilerplate
- Missing or inconsistent Project Gutenberg metadata
- The deprecated `totalFragments` field
- A destination with fewer or more than two NPCs, or no eligible journal
- A missing or extra vault at a site in `VAULT_THEMES`, or any vault elsewhere
- Vault clues or opening copy without `{code}`
- Duplicate recorded-narration IDs
- A legacy root `content/` directory

Finally, play the affected destination with narration on and off. Confirm the copy makes sense when read linearly, survives narrow layouts/200% zoom, and does not rely on color, audio, or canvas position alone.
