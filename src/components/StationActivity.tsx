'use client';

import { useState, useMemo } from 'react';
import type { EventBridgeEvents } from '@/game/EventBridge';
import type { DialogueLine } from '@/types/store';
import type { StationChange, BoardFinish } from '@/game/shipProgress';
import { captainLog, crewLine, guide, itemLine, namedLine } from '@/game/lamplight/shipCrew';
import { useGameStore } from '@/store/gameStore';
import { useSaveProblem } from '@/store/browserStorage';
import items from '../../public/content/inventory.json';
import { controls, names } from '../../public/content/ship-directory.json';
import LineNarration from './LineNarration';
import styles from './ShipUtilities.module.css';

type Activity = EventBridgeEvents['open-station-panel'];
type ReplayLine = Required<Pick<DialogueLine, 'text' | 'voiceLineId'>>;

function control(id: keyof typeof controls): ReplayLine {
  return { text: controls[id], voiceLineId: 'nav.ship.controls.' + id.toLowerCase() };
}

function Read({ lines }: { lines: DialogueLine[] }) {
  const automatic = useGameStore((s) => s.settings.narrationEnabled);
  const text = lines.map((l) => l.text).join(' ');
  const keys = lines.flatMap((l) => l.voiceLineId ?? []).join(' ');
  // A store notification while the panel is open must not restart playback.
  const ids = useMemo(() => keys.split(' '), [keys]);
  return <div className={styles.playback}><LineNarration text={text} voiceLineId={ids} automatic={automatic} /></div>;
}

function confirm(change: StationChange, response: DialogueLine) {
  const { actions } = useGameStore.getState();
  if (!actions.confirmStationChange(change)) return;
  // Switch directly into the response. An intermediate deck frame would
  // consume the one-time save alert before the player could read it.
  actions.openDialogue([change.kind === 'finish' && useSaveProblem.getState() ? control('session') : response]);
  actions.closeUtility();
}

// Keep text available to the reader without automatically talking over
// the local recording. Muting the game still leaves live feedback.
function useActivityLive() {
  const narrated = useGameStore(({ settings }) => settings.narrationEnabled && settings.masterVolume > 0);
  return narrated ? 'off' : 'polite';
}

function Board() {
  const live = useActivityLive();
  const favorite = useGameStore((s) => s.boardFinish);
  const temporary = useSaveProblem() !== null;
  const [finish, setFinish] = useState<BoardFinish>(favorite ?? 'oak');
  const board = guide('board'), part = guide('part'), sample = guide('sample'), preview = guide(finish);
  return (
    <>
      <h3 tabIndex={-1} data-autofocus>Request board preview</h3>
      <p>{board.text.replace(/^Request board preview\. /, '')} {part.text}</p>
      {favorite && <p>{temporary ? 'This session’s finish' : 'Saved finish'} · {names[favorite]}</p>}
      <Read lines={[board, part, ...(favorite ? [control(temporary ? 'temporary' : 'favorite'), namedLine(favorite)] : []), preview, sample, control('finish')]} />
      <div className={styles.options} role="group" aria-label="Preview a finish">
        {(['oak', 'orbits'] as const).map((id) =>
          <button type="button" key={id} aria-label={names[id]} aria-pressed={finish === id} onClick={() => setFinish(id)}>
            {finish === id && <b aria-hidden="true">✓ </b>}{names[id]}
          </button>)}
      </div>
      <div className={styles.preview} aria-hidden="true" data-finish={finish} />
      <p aria-live={live} aria-atomic="true">{preview.text} {sample.text}</p>
      <button type="button" className="archive-button" onClick={() =>
        confirm({ kind: 'finish', finish }, guide(finish === 'oak' ? 'saved-oak' : 'saved-orbits'))}>
        {controls.finish}
      </button>
    </>
  );
}

const meals = ['soup', 'pancake'] as const;
const charms = ['book-clasp', 'wren-spring'] as const;
type Selection = (typeof meals)[number] | (typeof charms)[number];

function Supplies({ food }: { food: boolean }) {
  const live = useActivityLive();
  const inventory = useGameStore((s) => s.inventory);
  const slot = inventory.pack.find((s) => s?.quantity === 1);
  const current = food ? slot?.id : inventory.equipped.charm;
  const full = food && !slot && !inventory.pack.includes(null);
  const choices = food ? meals : charms;
  const catalog = { ...items.supplies, ...items.charms };
  const [choice, setSelected] = useState<Selection>();
  const selected = choice ?? current ?? choices[0];
  const intro = guide(food ? 'meal' : 'charm');
  const submit = control(food ? 'pack' : 'equip');
  function choose() {
    if (selected === 'soup' || selected === 'pancake') {
      confirm({ kind: 'meal', meal: selected }, guide(selected));
    } else {
      confirm({ kind: 'charm', charm: selected }, guide(selected === 'book-clasp' ? 'clasp' : 'spring'));
    }
  }
  return (
    <>
      <h3 tabIndex={-1} data-autofocus>{food ? 'Pack a meal' : 'Choose a charm'}</h3>
      <p>{intro.text}</p>
      <p>Current choice · <strong>{current ? catalog[current].name : controls.none}</strong></p>
      <Read lines={choice && !full
        ? [control('selected'), itemLine(choice), submit]
        : [intro, control('current'), current ? itemLine(current) : control('none'),
          ...choices.filter((id) => id !== current).map(itemLine), ...(full ? [control('full')] : [submit])]} />
      <div className={styles.options} role="group" aria-label={food ? 'Meals' : 'Charms'}>
        {choices.map((id) => (
          <div className={styles.item} key={id}>
            <button type="button" aria-pressed={id === selected}
              onClick={() => setSelected(id)} aria-describedby={'effect-' + id}>
              {selected === id && <b aria-hidden="true">✓ </b>}{catalog[id].name}
            </button>
            <span id={'effect-' + id}>{catalog[id].effect}</span>
          </div>
        ))}
      </div>
      {full ? <p role="status">{controls.full}</p> : (
        <button type="button" className="archive-button" onClick={choose} aria-describedby="station-selection">
          {submit.text}
        </button>
      )}
      <p id="station-selection" aria-live={live}>Selected · {catalog[selected].name}</p>
    </>
  );
}

function Log() {
  const live = useActivityLive();
  const count = useGameStore((s) => s.library.length);
  const entries = captainLog(count);
  const [index, setIndex] = useState(0);
  const entry = entries[index];
  const line = crewLine('venn', entry.key);
  return (
    <>
      <h3 tabIndex={-1} data-autofocus>Captain Venn’s log</h3>
      <div aria-live={live} aria-atomic="true">
        <p><strong>{entry.title}</strong> · {index === 0 ? 'Current briefing' : 'Earlier briefing'}</p>
        <p>{line.text}</p>
      </div>
      <Read lines={[control(index === 0 ? 'latest' : 'earlier'), namedLine(entry.key), line, control('log')]} />
      <div className={styles.options} role="group" aria-label="Briefings">
        {entries.map(({ title, key }, i) =>
          <button key={key} type="button" aria-label={title} aria-pressed={i === index} onClick={() => setIndex(i)}>
            {i === index && <b aria-hidden="true">✓ </b>}{title}
          </button>)}
      </div>
    </>
  );
}

export default function StationActivity({ activity }: Activity) {
  switch (activity) {
    case 'previewBoard': return <Board />;
    case 'packMeal': return <Supplies food />;
    case 'equipCharm': return <Supplies food={false} />;
    case 'briefing': return <Log />;
    case 'inspectFind': return (
      <>
        <h3 tabIndex={-1} data-autofocus>At eye level</h3>
        <p>{guide('object').text}</p>
        <Read lines={[guide('object'), control('take')]} />
        <button type="button" className="archive-button" onClick={() => confirm({ kind: 'take' }, guide('taken'))}>
          {controls.take}
        </button>
      </>
    );
    case 'fleetView': return <Fleet />;
  }
}

function Fleet() {
  const live = useActivityLive();
  const [second, setSecond] = useState(false);
  const view = guide('fleet');
  const line = crewLine('venn', second ? 'tug' : 'atlas');
  return (
    <>
      <h3 tabIndex={-1} data-autofocus>The colony fleet</h3>
      <div className={styles.fleet} aria-hidden="true"><i /><i /><i /></div>
      <p>{view.text}</p>
      <p aria-live={live}><strong>Captain Venn</strong> · {line.text}</p>
      <Read lines={[view, line, control(second ? 'watchSchool' : 'watchTug')]} />
      <button type="button" className="archive-button" onClick={() => setSecond(!second)}>
        {second ? controls.watchSchool : controls.watchTug}
      </button>
    </>
  );
}
