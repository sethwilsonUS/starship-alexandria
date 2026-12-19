import { useEffect, useRef } from 'react';
import { EventBridge, type EventBridgeEvents } from '@/game/EventBridge';
import { shipStop, type ShipRoomId, type ShipStopId } from '@/game/lamplight/shipStops';
import directory from '../../public/content/ship-directory.json';
import { prompts } from '@/content/storyScript.mjs';
import { useGameStore } from '@/store/gameStore';
import { speak } from '@/utils/speech';

type Station = EventBridgeEvents['deck-station']['station'];

function announceStation(station: ShipStopId, roomId?: ShipRoomId) {
  const { name, actions } = shipStop(station);
  const text = [name, ...actions.map((a) => a.label), directory.controls.interact];
  const voiceLineId = [
    'nav.ship.stops.' + station,
    ...actions.map((a) => 'nav.ship.actions.' + a.id.toLowerCase()),
    'nav.ship.controls.interact',
  ];
  if (roomId) {
    text.unshift(directory.rooms[roomId], directory.descriptions[roomId]);
    voiceLineId.unshift('nav.ship.rooms.' + roomId, 'nav.ship.descriptions.' + roomId);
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
      if (id in prompts) stop = speak(prompts[id as keyof typeof prompts], { voiceLineId: id });
      else if (station) stop = announceStation(station);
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
      EventBridge.subscribe('ship-stop-reached', ({ station, roomId }) => {
        stop = announceStation(station, roomId);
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
