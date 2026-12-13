'use client';

import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import {
  EXPEDITION_THEME_IDS,
  EXPEDITION_THEMES,
  chooseSurpriseTheme,
  type ThemeId,
} from '@/game/expeditions';
import { siteArt } from '@/game/lamplight/objects';
import { EventBridge } from '@/game/EventBridge';
import { useGameStore } from '@/store/gameStore';
import { playUiCue } from '@/utils/speech';
import { resolveRovingTarget } from '@/utils/rovingFocus';
import { useModalFocus } from './useModalFocus';
import styles from './MissionPicker.module.css';

export default function MissionPicker() {
  const dialogRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const cardButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const phase = useGameStore((state) => state.session.gamePhase);
  const previousThemeId = useGameStore((state) => state.previousThemeId);
  const actions = useGameStore((state) => state.actions);
  const open = phase === 'mission-select';
  const close = useCallback(() => actions.closeMissionPicker(), [actions]);

  useModalFocus(open, dialogRef, close);
  useEffect(() => {
    if (open) playUiCue('select');
  }, [open]);
  if (!open) return null;

  const depart = (themeId: ThemeId) => {
    playUiCue('confirm');
    actions.selectExpeditionTheme(themeId);
    EventBridge.emit('beam-down-requested', { themeId });
  };

  /**
   * Arrow keys rove focus across the destination cards. Column count is read
   * from the rendered grid so the narrow single-column layout navigates in
   * visual order, and focus on other controls (close, surprise) is left alone.
   */
  const onGridKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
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
    const seed = `${Date.now()}-${useGameStore.getState().exploration.visitedMaps.length}`;
    depart(chooseSurpriseTheme(seed, previousThemeId));
  };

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
          <button
            type="button"
            tabIndex={0}
            className={styles.close}
            onClick={close}
            aria-label="Close destination picker"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" width="24" height="24">
              <path d="M5 5l14 14m-14 0L19 5" stroke="currentColor" strokeWidth="2" />
            </svg>
            <span>Esc</span>
          </button>
        </header>

        <div className={styles.grid} ref={gridRef}>
          {EXPEDITION_THEME_IDS.map((themeId, index) => (
            <Destination
              key={themeId}
              id={themeId}
              index={index}
              previous={themeId === previousThemeId}
              onDepart={() => depart(themeId)}
              assign={(element) => {
                cardButtonRefs.current[index] = element;
              }}
            />
          ))}
        </div>

        <footer className={'mission-picker__footer ' + styles.footer}>
          <p id="mission-picker-description">
            Use the arrow keys to choose a site. Press <kbd>Enter</kbd> to beam down.
          </p>
          <button type="button" tabIndex={0} className={styles.surprise} onClick={surprise}>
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
  index: number;
  previous: boolean;
  onDepart: () => void;
  assign: (button: HTMLButtonElement | null) => void;
}

function Destination({ id, index, previous, onDepart, assign }: DestinationProps) {
  const [showNotes, setShowNotes] = useState(false);
  const theme = EXPEDITION_THEMES[id];
  const notesId = 'notes-' + id;
  return (
    <article
      className={styles.card}
      style={{ '--mission-accent': theme.accentColor } as React.CSSProperties}
      aria-labelledby={'destination-' + id}
    >
      <div className={styles.art} style={{ backgroundImage: 'url(' + siteArt(id) + ')' }}>
        <span className={styles.index}>
          <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
          {previous ? ' · Last visit' : null}
        </span>
      </div>
      <div className={styles.caption}>
        <h3 id={'destination-' + id}>{theme.title}</h3>
        <button
          type="button"
          tabIndex={0}
          className={'mission-card__button ' + styles.depart}
          onClick={onDepart}
          ref={assign}
          data-autofocus={index === 0 ? '' : undefined}
          aria-label={'Lock coordinates for ' + theme.title + (previous ? ', last visited' : '')}
        >
          Lock coordinates
          <svg aria-hidden="true" viewBox="0 0 24 16" width="24" height="16" fill="none">
            <path d="M1 8h21m-7-7 7 7-7 7" stroke="currentColor" strokeWidth="2" />
          </svg>
        </button>
      </div>
      <button
        type="button"
        tabIndex={0}
        className={styles.notesButton}
        aria-expanded={showNotes}
        aria-controls={notesId}
        aria-label={(showNotes ? 'Close field notes for ' : 'Field notes for ') + theme.title}
        onClick={() => setShowNotes(!showNotes)}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none">
          <path
            d="M12 6Q6 3 2 5V19Q6 17 12 20Q18 17 22 19V5Q18 3 12 6V20"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
        {showNotes ? 'Hide notes' : 'Field notes'}
      </button>
      <div id={notesId} hidden={!showNotes} className={styles.notes}>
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
