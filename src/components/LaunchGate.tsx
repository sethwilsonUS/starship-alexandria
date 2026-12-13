'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { EventBridge } from '@/game/EventBridge';
import { useGameStore } from '@/store/gameStore';
import { cancelSpeech, unlockAudioSystem } from '@/utils/speech';
import OpeningFilm from './OpeningFilm';
import { useReducedMotion } from './useReducedMotion';
import HowToPlayContent from './HowToPlayContent';
import { useModalFocus } from './useModalFocus';
import styles from './LaunchGate.module.css';

export default function LaunchGate() {
  const dialogRef = useRef<HTMLDivElement>(null);
  const open = useGameStore((state) => state.session.launchGateOpen);
  const ready = useGameStore((state) => state.session.contentReady);
  const error = useGameStore((state) => state.session.contentError);
  const returning = useGameStore((state) => state.hasSeenHowToPlay);
  const collected = useGameStore((state) => state.library.length);
  const actions = useGameStore((state) => state.actions);

  const still = useReducedMotion();
  const [watching, setWatching] = useState(false);
  const watch = useRef<HTMLButtonElement>(null);
  const restoreWatch = useRef(false);
  const closeFilm = useCallback(() => {
    restoreWatch.current = true;
    setWatching(false);
  }, []);

  useModalFocus(open, dialogRef, watching ? closeFilm : undefined);
  useEffect(() => {
    if (watching || !restoreWatch.current) return;
    restoreWatch.current = false;
    watch.current?.focus();
  }, [watching]);
  // Keep keyboard focus in the dialog until Resume is enabled. Never take
  // focus from someone already using Watch while the archive loads.
  useEffect(() => {
    const panel = dialogRef.current;
    if (!open || watching || !returning || !panel) return;
    if (document.activeElement === document.body || document.activeElement === panel) {
      if (ready || error) panel.querySelector<HTMLButtonElement>('[data-autofocus]')?.focus();
      else panel.focus();
    }
  }, [open, returning, ready, error, watching]);
  if (!open) return null;

  if (watching) {
    return (
      <div className={styles.gate}>
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="opening-title"
          aria-describedby="opening-description"
          tabIndex={-1}
        >
          <OpeningFilm still={still} onClose={closeFilm} />
        </div>
      </div>
    );
  }

  const begin = () => {
    cancelSpeech();
    unlockAudioSystem();
    actions.acceptLaunchGate();
    EventBridge.emit('launch-accepted');
    requestAnimationFrame(() => {
      // Modal cleanup can already have returned focus. A fast reader may
      // even have opened the archive and selected a tab by the next frame.
      if (document.activeElement === document.body) document.getElementById('game-controls')?.focus();
    });
  };

  return (
    <div className={styles.gate}>
      <div
        ref={dialogRef}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={returning ? 'resume-title' : 'how-to-launch-title'}
        aria-describedby={returning ? 'resume-description' : 'how-to-launch-title-intro'}
        tabIndex={-1}
      >
        <div className={styles.poster}>
          <div
            className={styles.ship}
            role="img"
            aria-label="Sunrise over Earth. Warm light shines through the domes of the orbiting library ship."
          />
          <div className={styles.masthead}>
            <div className={styles.crest} aria-hidden="true" />
            <span className={styles.shipClass}>Starship</span>{' '}
            <span className={styles.shipName}>Alexandria</span>
          </div>
          <div className={styles.launch}>
            <div className={styles.status} role={error ? 'alert' : 'status'} aria-live="polite">
              {error
                ? 'Archive loading failed. ' + error
                : ready
                  ? 'Archive synchronized'
                  : 'Synchronizing archive…'}
            </div>
            <button
              type="button"
              className={styles.begin}
              onClick={error ? () => window.location.reload() : begin}
              disabled={!ready && !error}
              data-autofocus={returning ? '' : undefined}
            >
              {error
                ? 'Retry synchronization'
                : returning
                  ? 'Resume aboard Alexandria'
                  : 'Begin recovery mission'}
              <svg aria-hidden="true" viewBox="0 0 28 20" width="28" height="20" fill="none">
                <path d="M1 10h25m-9-8 9 8-9 8" stroke="currentColor" strokeWidth="2" />
              </svg>
            </button>
            <button
              type="button"
              ref={watch}
              aria-describedby="film-audio"
              className={styles.watch}
              onClick={() => {
                cancelSpeech();
                setWatching(true);
              }}
            >
              {still ? 'Play opening with still image' : 'Watch opening film'} · 22 s
            </button>
            <p id="film-audio" className={styles.audio}>
              Film with AI voices. Audio starts on play or {returning ? 'resume' : 'launch'}.
            </p>
          </div>
        </div>

        {returning ? (
          <div className={styles.welcome}>
            <p className={styles.eyebrow}>Library deck</p>
            <h1 id="resume-title">Welcome back, Archivist.</h1>
            <p id="resume-description">
              {collected === 0
                ? 'Your first recovery awaits. Choose a destination when you’re ready.'
                : collected === 1
                  ? 'Your first fragment is on the shelf. Visit the reading desk to open it again.'
                  : 'You’ve brought home ' +
                    collected +
                    ' fragments. Visit the reading desk to browse your collection.'}
            </p>
            <p>
              Press <kbd>L</kbd> for the library or <kbd>Enter</kbd> to plan a new expedition.
            </p>
          </div>
        ) : (
          <div className={styles.guide} tabIndex={0} role="region" aria-label="How to Play guide">
            <HowToPlayContent titleId="how-to-launch-title" titleLevel={1} />
          </div>
        )}
      </div>
    </div>
  );
}
