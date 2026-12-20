'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import {
  EXPEDITION_THEMES,
  TRANSPORTER_ORDER,
  chooseSurpriseTheme,
  type ThemeId,
} from '@/game/expeditions';
import { previewFragmentCounts } from '@/game/expeditions/runtime';
import { siteArt } from '@/game/lamplight/objects';
import { EventBridge } from '@/game/EventBridge';
import { useGameStore } from '@/store/gameStore';
import { controls } from '../../public/content/ship-directory.json';
import { playUiCue, speak } from '@/utils/speech';
import { resolveRovingTarget } from '@/utils/rovingFocus';
import { useModalFocus } from './useModalFocus';
import styles from './MissionPicker.module.css';

const pageSize = 6;
const pageCount = Math.ceil(TRANSPORTER_ORDER.length / pageSize);

export default function MissionPicker() {
  const open = useGameStore((state) => state.session.gamePhase === 'mission-select');
  const [page, setPage] = useState(0);
  return open ? <Picker page={page} setPage={setPage} /> : null;
}

function Picker({ page, setPage }: { page: number; setPage: (page: number) => void }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const cardButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const focusAfterTurn = useRef(false);
  // Reserve the landing seed once, even if the player turns pages or opens notes.
  const [expeditionId] = useState(() => 'earth-expedition-' + Date.now());
  const savedFragmentIds = useGameStore((state) => state.savedFragmentIds);
  const countAt = useMemo(
    () => previewFragmentCounts(expeditionId, savedFragmentIds),
    [expeditionId, savedFragmentIds],
  );
  const start = page * pageSize;
  const sites = TRANSPORTER_ORDER.slice(start, start + pageSize);
  const previousThemeId = useGameStore((state) => state.previousThemeId);
  const actions = useGameStore((state) => state.actions);
  const [trip, setTrip] = useState<{ theme: ThemeId; failed: boolean } | null>(null);
  const attempt = useRef<number | null>(null);
  const cancel = useCallback(() => {
    if (attempt.current !== null) window.clearTimeout(attempt.current);
    attempt.current = null;
  }, []);
  const close = useCallback(() => {
    cancel();
    actions.closeMissionPicker();
  }, [actions, cancel]);
  useEffect(() => cancel, [cancel]);
  useEffect(() => {
    if (!trip) return;
    const panel = dialogRef.current;
    if (trip.failed) panel?.querySelector<HTMLButtonElement>('[data-retry]')?.focus();
    else panel?.focus();
    const status = trip.failed ? 'failed' : 'loading';
    return speak(controls[status], { voiceLineId: 'nav.ship.controls.' + status });
  }, [trip]);

  useModalFocus(true, dialogRef, close);
  useEffect(() => {
    playUiCue('select');
  }, []);
  useEffect(() => {
    if (focusAfterTurn.current) {
      focusAfterTurn.current = false;
      dialogRef.current?.scrollIntoView({ block: 'start' });
      cardButtonRefs.current[0]?.focus();
    }
  }, [page]);

  const showPage = (to: number) => {
    if (to < 0 || to >= pageCount || to === page) return;
    focusAfterTurn.current = true;
    playUiCue('select');
    setPage(to);
  };

  const depart = (themeId: ThemeId) => {
    if (attempt.current !== null || useGameStore.getState().session.gamePhase !== 'mission-select') return;
    playUiCue('confirm');
    // On Retry, remove the old alert right away so a second fast failure
    // gets its own announcement. Keep fast first departures quiet.
    const loading = { theme: themeId, failed: false };
    if (trip?.failed) setTrip(loading);
    // Only announce and focus once, even if a retry takes longer than 150 ms.
    const timer = window.setTimeout(() => setTrip((current) => current ?? loading), 150);
    attempt.current = timer;
    const complete = (ready: boolean) => {
      if (attempt.current !== timer || useGameStore.getState().session.gamePhase !== 'mission-select') return;
      cancel();
      if (!ready) {
        setTrip({ theme: themeId, failed: true });
        return;
      }
      actions.selectExpeditionTheme(themeId);
      EventBridge.emit('beam-down-requested', { themeId, expeditionId });
    };
    if (!EventBridge.emit('prepare-destination', { themeId, complete })) complete(false);
  };

  /**
   * Arrow keys rove focus across the destination cards. Column count is read
   * from the rendered grid so the narrow single-column layout navigates in
   * visual order, and focus on other controls (close, surprise) is left alone.
   */
  const onGridKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'PageDown' || event.key === 'PageUp') {
      event.preventDefault();
      if (!event.repeat) showPage(page + (event.key === 'PageDown' ? 1 : -1));
      return;
    }
    if (event.repeat) return;

    const buttons = cardButtonRefs.current.filter(Boolean) as HTMLButtonElement[];
    const activeIndex = buttons.findIndex((button) => button === document.activeElement);
    const columns = gridRef.current
      ? getComputedStyle(gridRef.current).gridTemplateColumns.split(' ').filter(Boolean).length
      : 1;
    const to = resolveRovingTarget(event.key, activeIndex, buttons.length, columns);
    if (to === null) return;

    event.preventDefault();
    buttons[to].focus();
  };

  const surprise = () => {
    const seed = `${expeditionId}-${useGameStore.getState().exploration.visitedMaps.length}`;
    depart(chooseSurpriseTheme(seed, previousThemeId));
  };

  if (trip) {
    const count = countAt(trip.theme);
    return (
      <div className={styles.overlay}>
        <div
          ref={dialogRef}
          className={styles.panel}
          role="dialog"
          aria-modal="true"
          aria-labelledby="mission-picker-title"
          aria-describedby="mission-picker-description"
          tabIndex={-1}
          onKeyDown={(event) => {
            if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
          }}
        >
          <div className={styles.preparing}>
            <header className={styles.header}>
              <div className={styles.crest} aria-hidden="true" />
              <div>
                <p>Transporter · {count} {count === 1 ? 'fragment' : 'fragments'}</p>
                <h2 id="mission-picker-title">{EXPEDITION_THEMES[trip.theme].title}</h2>
              </div>
            </header>
            <p id="mission-picker-description" role={trip.failed ? 'alert' : 'status'}>
              {trip.failed ? controls.failed : controls.loading}
            </p>
            <div className={styles.choices}>
              {trip.failed && (
                <button type="button" className={styles.surprise} data-retry onClick={() => depart(trip.theme)}>
                  Retry
                </button>
              )}
              <button type="button" className={styles.close} onClick={close}>Back to deck</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.overlay}>
      <div
        ref={dialogRef}
        className={styles.panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mission-picker-title"
        aria-describedby="mission-picker-description"
        tabIndex={-1}
        onKeyDown={onGridKeyDown}
      >
        <header className={styles.header}>
          <div className={styles.crest} aria-hidden="true" />
          <div>
            <p>Alexandria &nbsp; / &nbsp; Transporter</p>
            <h2 id="mission-picker-title">Choose the next recovery site</h2>
          </div>
          <div role="group" aria-label="Destination pages" className={styles.pages}>
            <button
              type="button"
              disabled={page === 0}
              aria-label="Previous page"
              aria-controls="mission-sites"
              onClick={() => showPage(page - 1)}
            >
              <svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20">
                <path d="m13 3-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" />
              </svg>
              Previous
            </button>
            <span role="status">Page {page + 1} of {pageCount}</span>
            <button
              type="button"
              disabled={page === pageCount - 1}
              aria-label="Next page"
              aria-controls="mission-sites"
              onClick={() => showPage(page + 1)}
            >
              Next
              <svg aria-hidden="true" viewBox="0 0 20 20" width="20" height="20">
                <path d="m7 3 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" />
              </svg>
            </button>
          </div>
          <button
            type="button"
            className={styles.close}
            onClick={close}
            aria-label="Close destination picker, Esc"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24">
              <path d="M5 5l14 14m-14 0L19 5" stroke="currentColor" strokeWidth="2" />
            </svg>
            <span>Esc</span>
          </button>
        </header>

        <div id="mission-sites" className={styles.grid} ref={gridRef}>
          {sites.map((id, index) => (
            <Destination
              key={id}
              id={id}
              first={index === 0}
              fragments={countAt(id)}
              previous={id === previousThemeId}
              onDepart={() => depart(id)}
              assign={(element) => {
                cardButtonRefs.current[index] = element;
              }}
            />
          ))}
        </div>

        <footer className={'mission-picker__footer ' + styles.footer}>
          <p id="mission-picker-description">
            <kbd>Arrow keys</kbd> choose a site. <kbd>Page Up</kbd> and <kbd>Page Down</kbd> turn pages. <kbd>Enter</kbd> beams down.
          </p>
          <button type="button" className={styles.surprise} onClick={surprise}>
            <svg aria-hidden="true" viewBox="0 0 26 24" width="26" height="24" fill="currentColor">
              <path d="M11 3 Q11 12 2 13 Q11 14 11 23 Q12 14 21 13 Q12 12 11 3 M20 0 Q20 5 15 5 Q20 5 20 10 Q21 5 26 5 Q21 5 20 0" />
            </svg>
            Surprise me
          </button>
        </footer>
      </div>
    </div>
  );
}

interface DestinationProps {
  id: ThemeId;
  first: boolean;
  fragments: number;
  previous: boolean;
  onDepart: () => void;
  assign: (button: HTMLButtonElement | null) => void;
}

function Destination({ id, first, fragments, previous, onDepart, assign }: DestinationProps) {
  const [showNotes, setShowNotes] = useState(false);
  const notesRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (showNotes) notesRef.current?.scrollIntoView({ block: 'nearest' });
  }, [showNotes]);
  const theme = EXPEDITION_THEMES[id];
  const notesId = 'notes-' + id;
  const count = fragments + (fragments === 1 ? ' fragment' : ' fragments');
  return (
    <article
      className={styles.card}
      style={{ '--mission-accent': theme.accentColor } as React.CSSProperties}
      aria-labelledby={'destination-' + id}
    >
      <div className={styles.cover}>
        <div className={styles.art} style={{ backgroundImage: 'url(' + siteArt(id) + ')' }}>
          {previous && <span className={styles.previous}>Last visit</span>}
        </div>
        <div className={styles.caption}>
          <h3 aria-labelledby={'destination-' + id}>
            <button
              type="button"
              className={'mission-card__button ' + styles.depart}
              onClick={onDepart}
              ref={assign}
              data-autofocus={first ? '' : undefined}
              aria-label={theme.title + ', ' + count + (previous ? ', last visited' : '') + '. Beam down'}
            >
              <span id={'destination-' + id}>{theme.title}</span>
              <svg aria-hidden="true" viewBox="0 0 24 16" width="24" height="16" fill="none">
                <path d="M1 8h21m-7-7 7 7-7 7" stroke="currentColor" strokeWidth="2" />
              </svg>
            </button>
          </h3>
          <div className={styles.details}>
            <span className={styles.count}>
              <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M5 2h10l4 4v15l-4-2-3 3-3-3-4 2z M14 2v5h5 M8 11h8 M8 15h5" />
              </svg>
              {count}
            </span>
            <button
              type="button"
              className={styles.notesButton}
              aria-expanded={showNotes}
              aria-controls={notesId}
              aria-label={(showNotes ? 'Hide notes for ' : 'Field notes for ') + theme.title}
              onClick={() => setShowNotes(!showNotes)}
            >
              {showNotes ? 'Hide notes' : 'Field notes'}
              <svg aria-hidden="true" viewBox="0 0 20 20" width="18" height="18">
                <path d="m4 7 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" />
              </svg>
            </button>
          </div>
        </div>
      </div>
      <div ref={notesRef} id={notesId} hidden={!showNotes} className={styles.notes}>
        <h4>{theme.kicker}</h4>
        <p>{theme.description}</p>
        <dl>
          <div>
            <dt>Terrain</dt>
            <dd>{theme.environment}</dd>
          </div>
          <div>
            <dt>Hazard</dt>
            <dd>{theme.hazard}</dd>
          </div>
          <div>
            <dt>Objective</dt>
            <dd>{theme.objective}</dd>
          </div>
        </dl>
      </div>
    </article>
  );
}
