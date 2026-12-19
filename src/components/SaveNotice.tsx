'use client';

import { useEffect, useRef, useState } from 'react';
import { useSaveProblem } from '@/store/browserStorage';
import { useGameStore } from '@/store/gameStore';
import { hasShownSaveWarning, markSaveWarningShown } from '@/store/saveWarning';
import { isNarrationBusy, speak } from '@/utils/speech';
import { save } from '../../public/content/ship-directory.json';
import styles from './SaveNotice.module.css';

type Place = 'launch' | 'options' | 'reader' | 'game';

function Warning({ place, message }: { place: Place; message: string }) {
  const [first] = useState(() => !hasShownSaveWarning());
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    if (!first) return;
    markSaveWarningShown();
    if (place !== 'game') return;
    const timer = window.setTimeout(() => setExpired(true), 12_000);
    return () => window.clearTimeout(timer);
  }, [first, place]);

  // Keep reminders readable without announcing them on every modal open.
  if (expired || (!first && (place === 'game' || place === 'reader'))) return null;
  return (
    <p className={styles.warning} data-place={place} role={first ? 'alert' : undefined}>
      {message}
    </p>
  );
}

export default function SaveNotice({ place = 'game' }: { place?: Place }) {
  const problem = useSaveProblem();
  // A reader or Options dialog must own its live region while the world is inert.
  const playing = useGameStore(({ session }) =>
    !session.launchGateOpen && !session.activeUtility &&
    (session.gamePhase === 'ship' || session.gamePhase === 'exploring'),
  );

  // The always-mounted game notice owns a single spoken warning, even
  // when the alert first appeared behind the audio gate or in a reader.
  const enabled = useGameStore((state) => state.settings.narrationEnabled);
  const spoken = useRef(false);
  const message = problem ? save[problem] + ' ' + save.temporary : '';
  useEffect(() => {
    if (place !== 'game' || !problem || !playing || !enabled || spoken.current) return;
    let stop: (() => void) | undefined;
    const announce = () => {
      if (isNarrationBusy()) {
        timer = window.setTimeout(announce, 250);
        return;
      }
      stop = speak(message, {
        voiceLineId: ['nav.ship.save.' + problem, 'nav.ship.save.temporary'],
        onStart: () => { spoken.current = true; },
      });
    };
    // Leave the first second clear for the deck orientation hint.
    let timer = window.setTimeout(announce, 1100);
    return () => {
      window.clearTimeout(timer);
      stop?.();
    };
  }, [enabled, message, place, playing, problem]);

  if (!problem) {
    if (place === 'launch') return <p className={styles.local}>Progress stays in this browser on this device.</p>;
    if (place === 'options') return <p>Options save automatically.</p>;
    return null;
  }
  if (place === 'game' && !playing) return null;
  return <Warning place={place} message={message} />;
}
