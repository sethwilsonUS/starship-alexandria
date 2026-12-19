import { useEffect, useRef } from 'react';
import { EventBridge, type EventBridgeEvents } from '@/game/EventBridge';
import { guide } from '@/game/lamplight/shipCrew';
import { availableStop, type ShipRoomId, type ShipStopId } from '@/game/lamplight/shipStops';
import directory from '../../public/content/ship-directory.json';
import { prompts } from '@/content/storyScript.mjs';
import { useGameStore } from '@/store/gameStore';
import { speak } from '@/utils/speech';

type Station = EventBridgeEvents['deck-station']['station'];

function announceStation(station: ShipStopId, roomId?: ShipRoomId, resume = false) {
  const find = useGameStore.getState().inventory.thimble;
  const { name, actions } = availableStop(station, find);
  const text = [name, ...actions.map((a) => a.label), directory.controls.interact];
  const voiceLineId = [
    'nav.ship.stops.' + station,
    ...actions.map((a) => 'nav.ship.actions.' + a.id.toLowerCase()),
    'nav.ship.controls.interact',
  ];
  const cue = find === 'unseen' && (station === 'passage-window' || roomId === 'passage') ? 'tick'
    : find === 'returned' && station === 'kit' ? 'stitch' : null;
  if (cue) {
    text.splice(1, 0, guide(cue).text);
    voiceLineId.splice(1, 0, 'nav.ship.guide.' + cue);
  }
  if (roomId) {
    if (!resume) {
      text.unshift(directory.descriptions[roomId]);
      voiceLineId.unshift('nav.ship.descriptions.' + roomId);
    }
    text.unshift(directory.rooms[roomId]);
    voiceLineId.unshift('nav.ship.rooms.' + roomId);
  }
  return speak(text.join(' '), { voiceLineId });
}

/** Allow time for someone walking past a station. Opening a reading, the
 * picker or a conversation always takes precedence over the E reminder. */
export function useDeckHints(station: Station, deferred: boolean) {
  const active = useGameStore(({ session }) => session.gamePhase === 'ship' &&
    !session.launchGateOpen && !session.activeUtility && session.contentReady);
  const last = useRef<Station | undefined>(undefined);
  useEffect(() => {
    // Two trips can land on the same pad without crossing another station.
    // Forget that visit in transit, but keep it when closing a menu on deck.
    if (deferred) {
      last.current = null;
      return;
    }
    if (!active || last.current === station) return;
    const firstVisit = last.current === undefined;
    if (!station && !firstVisit) {
      last.current = null;
      return;
    }
    const id = `story.deck.${station ?? 'walk'}` as const;
    let stop: (() => void) | undefined;
    const timer = setTimeout(() => {
      last.current = station;
      if (!station) {
        stop = speak(directory.save.center + ' ' + prompts['story.deck.walk'], {
          voiceLineId: ['nav.ship.save.center', 'story.deck.walk'],
        });
      } else if (id in prompts && !(station === 'kit' &&
        ['identified', 'returned'].includes(useGameStore.getState().inventory.thimble))) stop = speak(prompts[id as keyof typeof prompts], { voiceLineId: id });
      else stop = announceStation(station);
    }, firstVisit ? 950 : 200);
    return () => {
      clearTimeout(timer);
      stop?.();
    };
  }, [active, deferred, station]);
}

/** Announce the destination on arrival, never as a delayed proximity hint.
 * The cleanup only owns this request, so it cannot interrupt a new speaker. */
export function useGuidedArrival() {
  useEffect(() => {
    let stop: (() => void) | undefined;
    const cancel = () => { stop?.(); stop = undefined; };
    const off = [
      EventBridge.subscribe('ship-stop-reached', ({ station, roomId, resume }) => {
        stop = announceStation(station, roomId, resume);
      }),
      EventBridge.subscribe('deck-station', cancel),
      EventBridge.subscribe('input-action', ({ action }) => {
        if (action.startsWith('move.')) cancel();
      }),
      useGameStore.subscribe(({ session }) => {
        if (session.gamePhase !== 'ship' || session.activeUtility) cancel();
      }),
    ];
    return () => { off.forEach((fn) => fn()); cancel(); };
  }, []);
}
