'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { GraphicsControl, GraphicsMode } from '@/game/viewport';
import { visit } from '@/analytics/browser';
import { hasSeenOpening } from './openingHistory';
import { EventBridge, type EventBridgeEvents } from '@/game/EventBridge';
import LoadingHum from './LoadingHum';
import { useGameStore } from '@/store/gameStore';
import directory from '../../public/content/ship-directory.json';
import { cancelSpeech, unlockAudioSystem } from '@/utils/speech';
import SaveNotice from './SaveNotice';
import OpeningFilm from './OpeningFilm';
import { useReducedMotion } from './useReducedMotion';
import HowToPlayContent from './HowToPlayContent';
import { useModalFocus } from './useModalFocus';
import styles from './LaunchGate.module.css';

export default function LaunchGate({ graphics }: { graphics?: GraphicsControl }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const open = useGameStore((state) => state.session.launchGateOpen);
  const ready = useGameStore((state) => state.session.contentReady);
  const error = useGameStore((state) => state.session.contentError);
  const returning = useGameStore((state) => state.hasSeenHowToPlay);
  const lastStop = useGameStore((state) => state.lastShipStop);
  const collected = useGameStore((state) => state.library.length);
  const actions = useGameStore((state) => state.actions);

  const still = useReducedMotion();
  const volume = useGameStore((state) => state.settings.masterVolume);
  const [watching, setWatching] = useState<'begin' | 'title' | 'trailer' | null>(null);
  const [mode, setMode] = useState<GraphicsMode>('standard');
  const [files, setFiles] = useState<EventBridgeEvents['loading-files']>();
  useEffect(() => EventBridge.subscribe('loading-files', setFiles), []);
  useEffect(() => {
    if (open && !performance.getEntriesByName('guide-visible').length) performance.mark('guide-visible');
  }, [open]);
  useEffect(() => {
    if (!open) return;
    if (error) visit.loadFailed();
    else if (ready) visit.ready();
  }, [open, ready, error]);

  const board = useCallback(() => {
    if (!useGameStore.getState().session.launchGateOpen) return;
    graphics?.apply(mode);
    actions.acceptLaunchGate();
    EventBridge.emit('launch-accepted');
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) document.getElementById('game-controls')?.focus();
    });
  }, [actions, graphics, mode]);
  const watch = useRef<HTMLButtonElement>(null);
  const trailer = useRef<HTMLButtonElement>(null);
  const restoreWatch = useRef<'title' | 'trailer' | null>(null);
  function playOptional(film: 'title' | 'trailer') {
    cancelSpeech();
    setWatching(film);
  }
  const closeFilm = useCallback(() => {
    restoreWatch.current = watching === 'begin' ? null : watching;
    setWatching(null);
    if (watching === 'begin') board();
  }, [board, watching]);

  useModalFocus(open && !watching, dialogRef);
  useEffect(() => {
    if (watching || !restoreWatch.current) return;
    const opener = restoreWatch.current === 'trailer' ? trailer : watch;
    restoreWatch.current = null;
    opener.current?.focus();
  }, [watching]);
  // Keep keyboard focus in the dialog until Resume is enabled. Never take
  // focus from someone already using Watch while the archive loads.
  useEffect(() => {
    const panel = dialogRef.current;
    if (!open || watching || !returning || !panel) return;
    if (document.activeElement === document.body || document.activeElement === panel) {
      if (ready || error) panel.querySelector<HTMLButtonElement>('[data-autofocus]')?.focus();
      else {
        panel.focus();
        const progress = panel.querySelector('[data-loading]');
        if (progress && progress.getBoundingClientRect().bottom > window.innerHeight) {
          progress.scrollIntoView({ block: 'center' });
        }
      }
    }
  }, [open, returning, ready, error, watching]);
  if (!open) return null;
  const loading = !ready && !error;
  const preparing = files && files.done === files.total;

  if (watching) {
    return (
      <div className={styles.gate}>
        <OpeningFilm still={still} volume={volume} source={watching} onClose={closeFilm} />
      </div>
    );
  }

  const begin = () => {
    const film = !returning && !hasSeenOpening();
    visit.start(returning ? 'resume' : 'begin', film);
    cancelSpeech();
    unlockAudioSystem();
    if (film) setWatching('begin');
    else board();
  };

  return (
    <div className={styles.gate}>
      <div
        ref={dialogRef}
        className={styles.panel}
        data-graphics={graphics ? true : undefined}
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
            <div className={loading ? styles.loading : undefined} data-loading={loading ? '' : undefined}>
              <div className={styles.status} role={error ? 'alert' : 'status'} aria-live="polite">
                {error
                  ? 'Archive loading failed. ' + error
                  : ready
                    ? 'Archive synchronized'
                    : preparing ? 'Preparing the deck…' : 'Loading game files…'}
              </div>
              {loading && (
                <>
                  {files && !preparing && (
                    <div className={styles.meter} role="progressbar" aria-label="Game files"
                      aria-valuenow={files.done} aria-valuemax={files.total}
                      aria-valuetext={`${files.done} of ${files.total} files checked`}>
                      <span style={{ width: (files.done / files.total) * 100 + '%' }} />
                    </div>
                  )}
                  {files && !preparing && (
                    <span className={styles.count} aria-hidden="true">{files.done} / {files.total}</span>
                  )}
                  <LoadingHum />
                </>
              )}
            </div>
            <SaveNotice place="launch" />
            <button
              type="button"
              className={styles.begin}
              data-entry=""
              aria-describedby={returning && !error ? 'resume-place' : undefined}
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
            <div className={styles.films}>
              <button
                type="button"
                ref={watch}
                aria-describedby="film-audio"
                className={styles.watch}
                onClick={() => playOptional('title')}
              >
                {still ? 'Play opening' : 'Watch opening film'} · 24 s
                {still && <span className={styles.stillHint}> with still image</span>}
              </button>
              <button
                type="button"
                ref={trailer}
                aria-describedby="film-audio"
                className={styles.watch}
                onClick={() => playOptional('trailer')}
              >
                Watch trailer · 2:04
              </button>
            </div>
            {graphics && (
              <div className={styles.graphics}>
                <label htmlFor="launch-graphics">Graphics</label>
                <select
                  id="launch-graphics"
                  disabled={!ready}
                  value={mode}
                  aria-describedby="graphics-note"
                  onChange={(event) => setMode(event.target.value as GraphicsMode)}
                >
                  <option value="standard">Standard</option>
                  <option value="enhanced">Enhanced · 1080p at 16:9</option>
                  <option value="ultra">Ultra · 1440p at 16:9</option>
                </select>
                <span id="graphics-note" aria-live="polite" aria-atomic="true">
                  {mode === 'standard'
                    ? 'Higher settings are experimental and last until reload.'
                    : 'Experimental. Return to Standard in Options (O) if the game slows down.'}
                </span>
              </div>
            )}
            <p id="film-audio" className={styles.audio}>
              {returning ? 'Audio starts on play or resume.' : 'Begin includes the skippable 24-second opening.'}
              <br />Both films have audio description, AI voices and captions.
              <br />We count anonymous visits and game milestones.
            </p>
          </div>
        </div>

        {returning ? (
          <div className={styles.welcome}>
            <p className={styles.eyebrow} id="resume-place">
              {lastStop ? directory.stops[lastStop] : directory.save.center}
            </p>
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
