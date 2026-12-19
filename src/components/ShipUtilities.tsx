'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { EventBridge, type EventBridgeEvents } from '@/game/EventBridge';
import { SHIP_INTERIORS, shipStop, type ShipHere, type ShipStopId } from '@/game/lamplight/shipStops';
import { useGameStore } from '@/store/gameStore';
import StationActivity from './StationActivity';
import { guide } from '@/game/lamplight/shipCrew';
import LineNarration from './LineNarration';
import { useModalFocus } from './useModalFocus';
import directory from '../../public/content/ship-directory.json';
import styles from './ShipUtilities.module.css';

type Choice = EventBridgeEvents['choose-ship-action'];
type Activity = EventBridgeEvents['open-station-panel'];
type Panel = { kind: 'directory'; here: ShipHere } | { kind: 'station'; choice: Choice | Activity };

function localDetail({ roomId, find }: ShipHere) {
  if (roomId === 'passage' && find === 'unseen') return guide('tick');
  if (roomId === 'archive' && find === 'returned') return guide('stitch');
}

export function directoryRecording(here: ShipHere) {
  const ids = ['nav.ship.rooms.' + here.roomId, 'nav.ship.descriptions.' + here.roomId, 'nav.ship.controls.here'];
  const text = [here.room, directory.descriptions[here.roomId], directory.controls.here];
  const cue = localDetail(here);
  if (cue) {
    ids.splice(2, 0, cue.voiceLineId as string);
    text.splice(2, 0, cue.text);
  }
  for (const stop of here.stops) {
    ids.push('nav.ship.stops.' + stop.id, 'nav.ship.directions.' + stop.direction);
    text.push(stop.name, directory.directions[stop.direction]);
    if (stop.via) {
      text.push(directory.routes[stop.via]);
      ids.push('nav.ship.routes.' + stop.via);
    }
    for (const action of stop.actions) {
      ids.push('nav.ship.actions.' + action.id.toLowerCase());
      text.push(action.label);
    }
  }
  return { ids, text: text.join(' ') };
}

function travel(station: ShipStopId, mode: 'walk-ship-stop' | 'go-to-ship-stop') {
  flushSync(() => useGameStore.getState().actions.closeUtility());
  document.getElementById('game-controls')?.focus({ preventScroll: true });
  EventBridge.emit(mode, { station });
}

function Here({ here }: { here: ShipHere }) {
  const enabled = useGameStore((s) => s.settings.narrationEnabled);
  const recording = useMemo(() => directoryRecording(here), [here]);
  return (
    <>
      <div className={styles.current}>
        <h3>{here.room}</h3>
        <div>
          <LineNarration text={recording.text} voiceLineId={recording.ids} automatic={enabled} />
        </div>
      </div>
      <p id="ship-overview">{directory.descriptions[here.roomId]} {localDetail(here)?.text} {directory.controls.here}</p>
      <ul aria-label="Nearby stops" className={styles.stops}>
        {here.stops.map((stop) => (
          <li key={stop.id} data-here={stop.direction === 'here'}>
            <div>
              <strong>{stop.name}</strong>
              <div id={'actions-' + stop.id}>{stop.actions.map((a) => a.label).join(' · ')}</div>
            </div>
            <span className={styles.direction} id={'bearing-' + stop.id}>
              <span aria-hidden="true">{arrows[stop.direction]}</span>
              {directory.directions[stop.direction]}{stop.via && '. ' + directory.routes[stop.via]}
            </span>
            <button
              type="button"
              className={styles.walk}
              aria-describedby={'bearing-' + stop.id + ' actions-' + stop.id}
              onClick={() => travel(stop.id, 'walk-ship-stop')}
            >
              Walk to {stop.name}
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

const arrows = {
  'up-left': '↖', up: '↑', 'up-right': '↗', left: '←', here: '●', right: '→',
  'down-left': '↙', down: '↓', 'down-right': '↘',
};

const rooms = Object.values(SHIP_INTERIORS);

function WholeShip() {
  const enabled = useGameStore((s) => s.settings.narrationEnabled);
  const reading = useMemo(() => {
    const ids = ['nav.ship.controls.whole'];
    const text = [directory.controls.whole];
    for (const room of rooms) {
      ids.push('nav.ship.rooms.' + room.roomId, ...room.stops.map((s) => 'nav.ship.stops.' + s.id));
      text.push(room.name, ...room.stops.map((s) => s.name));
    }
    return { voiceLineId: ids, text: text.join('. ') };
  }, []);
  return (
    <>
      <div className={styles.playback}>
        <LineNarration {...reading} automatic={enabled} />
      </div>
      <p>{directory.controls.whole}</p>
      {rooms.map(({ roomId, name, entrance, stops }) => (
        <section key={roomId} className={styles.room} aria-labelledby={'room-' + roomId}>
          <div className={styles.current}>
            <h3 id={'room-' + roomId}>{name}</h3>
            <button type="button" className={styles.walk} onClick={() => travel(entrance, 'go-to-ship-stop')}>
              Go to {name}
            </button>
          </div>
          <ul>
            {stops.map((stop) => (
              <li key={stop.id}>
                <button type="button" onClick={() => travel(stop.id, 'go-to-ship-stop')}>
                  Go to {stop.name}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

// A new directory visit always begins on Here. Keep both controls in
// sequence for Tab users and support arrow navigation across the strip.
function Directory({ here }: { here: ShipHere }) {
  const [whole, setWhole] = useState(false);
  return (
    <>
      <div className={styles.tabs} role="tablist" aria-label="Ship directory" onKeyDown={(event) => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const next = event.key === 'Home' ? false : event.key === 'End' ? true : document.activeElement?.id === 'here-tab';
        event.currentTarget.querySelector<HTMLButtonElement>(next ? '#whole-tab' : '#here-tab')?.focus();
        setWhole(next);
      }}>
        <button type="button" role="tab" data-autofocus id="here-tab"
          aria-selected={!whole} aria-controls="here-panel" onClick={() => setWhole(false)}>Here</button>
        <button type="button" role="tab" id="whole-tab"
          aria-selected={whole} aria-controls="whole-panel" onClick={() => setWhole(true)}>Whole ship</button>
      </div>
      <div className={styles.contents} tabIndex={0} role="tabpanel" id="here-panel"
        hidden={whole} aria-labelledby="here-tab">
        {!whole && <Here here={here} />}
      </div>
      <div className={styles.contents} tabIndex={0} role="tabpanel" id="whole-panel"
        hidden={!whole} aria-labelledby="whole-tab">
        {whole && <WholeShip />}
      </div>
    </>
  );
}

function StationChoices({ choice }: { choice: Choice }) {
  const enabled = useGameStore((s) => s.settings.narrationEnabled);
  const recording = useMemo(() => ({
    text: [shipStop(choice.station).name, ...choice.actions.map((action) => action.label)].join('. '),
    voiceLineId: [
      'nav.ship.stops.' + choice.station,
      ...choice.actions.map((action) => 'nav.ship.actions.' + action.id.toLowerCase()),
    ],
  }), [choice]);
  return (
    <div className={styles.choices}>
      <div className={styles.playback}>
        <LineNarration {...recording} automatic={enabled} />
      </div>
      {choice.actions.map((action) => (
        <button
          key={action.id}
          type="button"
          className="archive-button"
          onClick={() => {
            // Release the modal before asking the scene to recheck reach and act.
            flushSync(() => useGameStore.getState().actions.closeUtility());
            EventBridge.emit('ship-action', { station: choice.station, action: action.id });
          }}
        >
          {action.label}
        </button>
      ))}
    </div>
  );
}

export default function ShipUtilities() {
  const dialog = useRef<HTMLDivElement>(null);
  const [panel, setPanel] = useState<Panel>();
  const utility = useGameStore((s) => s.session.activeUtility);
  const close = useGameStore((s) => s.actions.closeUtility);
  const open = !!panel && utility === panel.kind;
  useModalFocus(open, dialog, close);

  useEffect(() => {
    const show = (next: Panel) => {
      useGameStore.getState().actions.openShipUtility(next.kind);
      if (useGameStore.getState().session.activeUtility === next.kind) setPanel(next);
    };
    const offInput = EventBridge.subscribe('input-action', ({ action }) => {
      if (action === 'openDirectory') {
        EventBridge.emit('ship-here', { complete: (here) => show({ kind: 'directory', here }) });
      }
    });
    const offChoice = EventBridge.subscribe('choose-ship-action', (choice) => show({ kind: 'station', choice }));
    const offActivity = EventBridge.subscribe('open-station-panel', (choice) => show({ kind: 'station', choice }));
    return () => { offInput(); offChoice(); offActivity(); };
  }, []);

  if (!open || !panel) return null;
  const directoryOpen = panel.kind === 'directory';
  return (
    <div className="utility-modal">
      <div
        ref={dialog}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="ship-utility-title"
        data-directory={directoryOpen || undefined}
      >
        <header>
          <div>
            {!directoryOpen && <p className={styles.eyebrow}>Station actions</p>}
            <h2 id="ship-utility-title" tabIndex={-1} data-autofocus={directoryOpen ? undefined : true}>
              {directoryOpen ? 'Ship directory' : shipStop(panel.choice.station).name}
            </h2>
          </div>
          <button
            type="button" className="modal-close" onClick={close}
            aria-label={directoryOpen ? 'Close ship directory' : 'Cancel station action'}
          >
            <span aria-hidden="true">×</span>
          </button>
        </header>
        {directoryOpen ? <Directory here={panel.here} /> : (
          <div className={styles.contents} tabIndex={0} role="region" aria-label="Actions">
            {'activity' in panel.choice
              ? <StationActivity {...panel.choice} />
              : <StationChoices choice={panel.choice} />}
          </div>
        )}
      </div>
    </div>
  );
}
