import { choiceVoiceId, prompts, readChoice, transporterLine, vaultParts } from '../../src/content/storyScript.mjs';

// These are private documents. Let the owner read them, with a change of
// thought on the second line. The delivery of a joke can be perfectly serious.
// Zahra's mother keeps the dye-yard accounts. The child writing to Miss Byrne
// is also the one who designed the ferry. Neither needs a cartoon voice.
const journals = {
  'journal-diary-1':       [['imani', 'pensive'], ['imani', 'quietly']],
  'journal-memo':          [['felix', 'formal'], ['felix', 'weary']],
  'journal-child':         [['george', 'tenderly']],
  'journal-cathedral-hymnal':   [['anselm', 'dryly'], ['anselm', 'earnest']],
  'journal-cathedral-memorial': [['anselm', 'matter-of-factly'], ['anselm', 'solemn']],
  'journal-university-memo':  [['bea', 'formal'], ['bea', 'firmly']],
  'journal-university-notes': [['rowan', 'thoughtful'], ['rowan', 'questioning']],
  'journal-garden-log':       [['noor', 'tired'], ['noor', 'earnest']],
  'journal-garden-specimens': [['theo', 'reflective'], ['theo', 'gently']],
  'journal-harbor-crossings': [['tomas', 'matter-of-factly'], ['tomas', 'deadpan']],
  'journal-harbor-lens':      [['cora', 'earnest'], ['cora', 'matter-of-factly']],
  'journal-theatre-programme': [['lucien', 'formal'], ['nell', 'hushed']],
  'journal-theatre-stitches':  [['bea', 'briskly'], ['bea', 'thoughtful']],
  'journal-observatory-plates':  [['yuna', 'reflective'], ['yuna', 'fondly']],
  'journal-observatory-repairs': [['ivo', 'hopeful'], ['ivo', 'deadpan']],
  'journal-caravan-recipe': [['kit', 'patiently'], ['kit', 'teasing']],
  'journal-caravan-ledger': [['zahra', 'dryly'], ['samir', 'puzzled']],
  'journal-school-yearbook': [['dot', 'tenderly'], ['dot', 'amused']],
  'journal-school-substitute': [['luis', 'helpfully'], ['luis', 'deadpan']],
  'journal-library-holds': [['june', 'thoughtful'], ['june', 'surprised']],
  'journal-library-deliveries': [['walter', 'patiently'], ['walter', 'wryly']],
  'journal-library-haven': [['june', 'playfully'], ['walter', 'deadpan']],
  'journal-rec-swim': [['denise', 'proudly'], ['denise', 'fondly']],
  'journal-rec-clay': [['ravi', 'carefully'], ['ravi', 'dryly']],
  'journal-depot-transfers': [['pearl', 'gently'], ['pearl', 'softly']],
  'journal-depot-cashbox': [['benji', 'puzzled'], ['benji', 'amused']],
  'journal-depot-specials': [['benji', 'announcing'], ['benji', 'exasperated']],
};

// Late visits reveal the words people left behind after the books were gone.
const lastNotes = {
  scriptorium: ['martha', 'warmly'],
  cathedral: ['imani', 'thoughtful'],
  university: ['rowan', 'firmly'],
  gardens: ['noor', 'gently'],
  harbor: ['cora', 'confidently'],
  theatre: ['lucien', 'wryly'],
  observatory: ['yuna', 'tenderly'],
  caravan: ['kit', 'matter-of-factly'],
};

const quotes = {
  'scriptorium.clue.1.quote': ['martha', 'thoughtful'],
  'cathedral.clue.1.quote': ['anselm', 'gently'],
  'theatre.locked.1.quote': ['bea', 'fondly'],
};

const discoveries = {
  scriptorium: 'quietly',
  cathedral: 'reverently',
  university: 'dryly',
  gardens: 'softly',
  harbor: 'warmly',
  theatre: 'curious',
  observatory: 'awed',
  caravan: 'gently',
};

const keepsakes = {
  'artifact-locket': 'tenderly',
  'artifact-drawing': 'warmly',
  'artifact-music-box': 'wistful',
  'artifact-glasses': 'dryly',
  'artifact-letter': 'softly',
  'artifact-pressed-flower': 'fondly',
  'artifact-pocket-watch': 'thoughtful',
  'artifact-chess-piece': 'reflective',
};

// Spoken spellings and the few places a thought changes mid-line. These never
// change the text on screen or the text hash of the original.
const readings = {
  'archive.midsummer': [['Act II', 'Act Two']],
  'archive.souls': [['Du Bois', 'Doo Boys']],
  'journal-diary-1.0': [['March 14.', 'March fourteenth.'], ['I hope', '[softly] I hope']],
  'journal-diary-1.1': [['March 15.', 'March fifteenth.'], ['Donne', 'Dunn'], ['It feels', '[short pause] It feels']],
  'journal-memo.0': [['STAFF MEMO', 'Staff memo']],
  'journal-memo.1': [['We did', '[quietly] We did']],
  'journal-child.0': [['THE LIBRARY SHIP IS COMING BACK. DAD SAID. I DREW IT SO I REMEMBER.',
    'The library ship is coming back. Dad said. I drew it so I remember.']],
  'journal-garden-log.0': [['03:20', 'oh three twenty'], ['Opened the eastern', 'OPENED the eastern'], ['The night-blooming', '[wondering] The night-blooming']],
  'journal-garden-specimens.1': [['Plant when', '[softly] Plant when']],
  'journal-harbor-crossings.1': [['The mouse', '[short pause] The mouse']],
  'journal-depot-cashbox.1': [['There’s no box', '[softly] There’s no box']],
  'journal-theatre-stitches.1': [['Find out', '[curious] Find out']],
  'vault.caravan.note': [['Cake is', '[dryly] Cake is']],
  'artifact-letter': [['Dear Michael', '[gently] Dear Michael'], ['Please come home.', '[short pause] Please come home.']],
  'artifact-pocket-watch': [['3:47', 'three forty-seven']],
  'artifact-chess-piece': [['J.M.', 'Jay Em']],
  'transporter.none': [["You haven't recovered", "[gently] You haven't recovered"]],
  'victory.4': [['With a page.', '[short pause] With a page.']],
};

// Leave room for the last consonant on these takes. Pauses are trimmed
// in the mix. No direction becomes part of the displayed text.
const endPauses = new Set([
  'vault.theatre.opening.0.0', 'vault.scriptorium.opening.1', 'vault.university.opening.1',
  'vault.gardens.opening.1', 'vault.cathedral.opening.1', 'vault.observatory.clue.0.1',
  'vault.scriptorium.locked.0', 'vault.harbor.opened.0', 'journal-garden-specimens.1',
  'journal-garden-log.0', 'transporter.complete', 'transporter.remaining.2', 'transporter.none',
  'victory.4', 'map.found',
  'journal-depot-cashbox.0', 'journal-depot-cashbox.1',
  'journal-school-substitute.1', 'journal-library-holds.0', 'journal-library-holds.1',
  'journal-library-haven.0', 'journal-library-haven.1',
  'journal-library-deliveries.0', 'journal-library-deliveries.1', 'journal-rec-clay.1',
  'journal-depot-transfers.0', 'journal-depot-transfers.1', 'journal-depot-specials.0', 'journal-depot-specials.1',
]);

export function storyLines(content) {
  const lines = [];
  const choices = new Map();
  const edited = new Set();
  function add(id, text, [actor, tone] = [], alternatives = []) {
    let spoken = text;
    for (const [from, to] of readings[id] ?? []) {
      if (!spoken.includes(from)) throw new Error('Check spoken wording in ' + id + ' for ' + from);
      edited.add(id);
      spoken = spoken.replaceAll(from, to);
    }
    const directed = tone ? '[' + tone + '] ' + spoken : spoken;
    const input = id.startsWith('archive.') ? directed + ' [short pause]' : directed;
    lines.push({ lineId: 'story.' + id, text, input, actor });
    for (const choice of alternatives) {
      const lineId = choiceVoiceId(choice);
      const prompt = 'Press ' + choice.key.toUpperCase() + ' for ' + choice.label + '.';
      if (choices.has(lineId) && choices.get(lineId) !== prompt) throw new Error('Ambiguous choice ' + lineId);
      choices.set(lineId, prompt);
    }
  }

  for (const journal of content.journals) {
    const cast = journals[journal.id];
    if (cast?.length !== journal.lines.length) throw new Error('Check casting for ' + journal.id);
    journal.lines.forEach(({ text, speaker }, i) => {
      add(journal.id + '.' + i, speaker ? speaker + ': ' + text : text, cast[i]);
    });
  }

  for (const { themeId, clue, dialogue, exhaustedReward } of content.vaults) {
    if (!lastNotes[themeId]) throw new Error('Cast the last note for ' + themeId);
    for (const [stage, entries] of Object.entries({ clue: clue.lines, ...dialogue })) {
      entries.forEach(({ text }, i) => {
        const id = 'vault.' + themeId + '.' + stage + '.' + i;
        for (const part of vaultParts(id, text)) {
          if (!part) continue;
          const direction = quotes[part.lineId.slice('vault.'.length)] ??
            (stage === 'opening' && i === 1 ? ['george', discoveries[themeId]] : undefined);
          add(part.lineId, part.text, direction);
        }
      });
    }
    add('vault.' + themeId + '.note', exhaustedReward.journalText, lastNotes[themeId]);
  }

  for (const { id, name, description } of content.artifacts) {
    add(id, name + '. ' + description, ['george', keepsakes[id]]);
  }

  // The keeper's pencilled notes are more intimate than his conversation.
  // Let the deadpan entries land without laughing at the punchline.
  const wry = new Set(['alice', 'holmes', 'oz', 'moby-dick', 'pride-prejudice', 'time-machine',
    'anne', 'midsummer', 'arabian-nights', 'treasure-island', 'frankenstein', 'dorian-gray']);
  const quiet = new Set(['odyssey', 'paradise-lost', 'gitanjali', 'bible-kjv', 'douglass-narrative',
    'jane-eyre', 'wallpaper', 'rubaiyat', 'dickinson']);
  for (const { id, archivistNote } of content.books) {
    const tone = wry.has(id) ? 'wryly' : quiet.has(id) ? 'quietly' : 'fondly';
    add('archive.' + id, archivistNote, ['felix', tone]);
  }
  add('archive.empty', content.gameloop.archive.emptyCuriosities, ['george', 'helpfully']);

  const ending = ['quietly', 'fondly', 'reflective', 'warmly', 'gently'];
  content.gameloop.victory.lines.forEach(({ text, choices }, i) => {
    add('victory.' + i, text, ['george', ending[i]], choices);
  });

  // At most four loose pages and a vault reward. Whole takes keep the count
  // in the flow of the question, including its singular and plural versions.
  const transport = content.dialogue.transporter;
  const departures = [transporterLine(transport, 0, 0)];
  for (let count = 0; count <= 5; count++) departures.push(transporterLine(transport, 1, count));
  for (const { voiceLineId, text, choices } of departures) {
    add(voiceLineId.slice('story.'.length), text, undefined, choices);
  }
  const read = readChoice('');
  choices.set(choiceVoiceId(read), 'Press R for ' + read.label + '.');
  for (const [lineId, text] of [...choices, ...Object.entries(prompts)]) {
    const input = text.replace('I for status. O for options.', 'Eye for status. Oh for options.');
    lines.push({ lineId, text, input });
  }
  for (const id of Object.keys(readings)) if (!edited.has(id)) throw new Error('Unused direction for ' + id);
  for (const id of endPauses) {
    const line = lines.find((candidate) => candidate.lineId === 'story.' + id);
    if (!line) throw new Error('Unused pause for ' + id);
    line.input = (line.input ?? line.text) + ' [short pause]';
  }
  return lines;
}
