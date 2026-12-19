import { useEffect, useRef } from 'react';
import { EventBridge, type EventBridgeEvents } from '@/game/EventBridge';
import { shipStop } from '@/game/lamplight/shipStops';
import { prompts } from '@/content/storyScript.mjs';
import { useGameStore } from '@/store/gameStore';
import { speak } from '@/utils/speech';

type Station = EventBridgeEvents['deck-station']['station'];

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
      stop = speak(prompts[id], { voiceLineId: id });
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
      EventBridge.subscribe('ship-stop-reached', ({ station }) => {
        const { name, actions } = shipStop(station);
        stop = speak([name, ...actions.map((a) => a.label)].join('. '), {
          voiceLineId: ['nav.ship.stops.' + station, ...actions.map((a) => 'nav.ship.actions.' + a.id.toLowerCase())],
        });
      }),
      EventBridge.subscribe('deck-station', cancel),
      EventBridge.subscribe('input-action', cancel),
      useGameStore.subscribe(({ session }) => {
        if (session.gamePhase !== 'ship' || session.activeUtility) cancel();
      }),
    ];
    return () => { off.forEach((fn) => fn()); cancel(); };
  }, []);
}
