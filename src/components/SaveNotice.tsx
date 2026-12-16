'use client';

import { useEffect, useState } from 'react';
import { useSaveProblem } from '@/store/browserStorage';
import { useGameStore } from '@/store/gameStore';
import { hasShownSaveWarning, markSaveWarningShown } from '@/store/saveWarning';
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

  if (!problem) {
    if (place === 'launch') return <p className={styles.local}>Progress stays in this browser on this device.</p>;
    if (place === 'options') return <p>Options save automatically.</p>;
    return null;
  }
  if (place === 'game' && !playing) return null;
  const reason = problem === 'unreadable'
    ? 'We couldn’t read your save. The original was left untouched.'
    : problem === 'unchanged'
      ? 'Saving is unavailable. Your last save is unchanged.'
      : 'Saving is unavailable.';
  return <Warning place={place} message={reason + ' You can keep playing, but new progress will be lost on reload.'} />;
}
