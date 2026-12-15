import { useEffect, useRef } from 'react';
import type { EventBridgeEvents } from '@/game/EventBridge';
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
