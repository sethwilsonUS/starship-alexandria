'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { visit } from '@/analytics/browser';
import { PLAY_URL } from '@/analytics/visit';
import OpeningFilm from './OpeningFilm';
import styles from './PhonePreview.module.css';
import gate from './LaunchGate.module.css';

export default function PhonePreview({ onContinue }: { onContinue: () => void }) {
  const [copy, setCopy] = useState<'idle' | 'copied' | 'manual'>('idle');
  const [watching, setWatching] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const manual = useRef<HTMLInputElement>(null);
  const close = useCallback(() => {
    setWatching(false);
    requestAnimationFrame(() => opener.current?.focus());
  }, []);

  useEffect(() => { visit.preview(); }, []);
  useEffect(() => {
    if (copy === 'manual') {
      manual.current?.focus();
      manual.current?.select();
    }
  }, [copy]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(PLAY_URL);
      setCopy('copied');
      visit.copied();
    } catch {
      setCopy('manual');
    }
  }

  if (watching) {
    return (
      <div className={gate.gate}>
        <OpeningFilm
          source="phone"
          still={window.matchMedia('(prefers-reduced-motion: reduce)').matches}
          onClose={close}
        />
      </div>
    );
  }

  return (
    <div className={styles.preview}>
      <div className={styles.intro}>
        <div className={gate.crest} aria-hidden="true" />
        <h1><span className={gate.shipClass}>Starship</span>{' '}<span className={gate.shipName}>Alexandria</span></h1>
        <p>Explore Earth by lantern light. Bring lost pages home to a library in orbit.</p>
        <button type="button" className={gate.watch} ref={opener} onClick={() => setWatching(true)}
          aria-describedby="film-details">Play opening film · 24 s</button>
        <p id="film-details" className={styles.note}>With audio description, AI voices and captions.</p>
      </div>
      <div className={styles.link}>
        <h2>Play on a computer</h2>
        <p>You’ll need a keyboard or mouse. Save the link for later.</p>
        <button type="button" className={gate.begin} onClick={copyLink}>Copy game link</button>
        <div role="status">
          {copy === 'copied' && 'Game link copied.'}
          {copy === 'manual' && 'Select the game link below and choose Copy.'}
        </div>
        {copy === 'manual' && (
          <input ref={manual} readOnly aria-label="Game link" value={PLAY_URL} onFocus={(e) => e.target.select()} />
        )}
        <button type="button" className={gate.watch} onClick={onContinue}>Continue with keyboard or mouse</button>
        <p className={styles.note}>Progress stays in this browser on this device. We count anonymous visits and game milestones.</p>
      </div>
    </div>
  );
}
