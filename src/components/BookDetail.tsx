'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import ReaderCover from './ReaderCover';
import SaveNotice from './SaveNotice';
import styles from './BookDetail.module.css';
import { useGameStore } from '@/store/gameStore';
import { getBookCatalogSync } from '@/data/books';
import { readingParagraphs } from '@/utils/gutenberg';
import type { Book } from '@/types/books';
import { remainingFragments } from '@/game/expeditions/recovery';
import { useReducedMotion } from './useReducedMotion';
import { cancelSpeech, playUiCue } from '@/utils/speech';
import LineNarration from './LineNarration';
import { unlockInteractions } from '@/game/systems/Interaction';
import { isNativeInteractiveTarget } from '@/utils/domEvents';
import { useModalFocus } from './useModalFocus';

function TextSizeIcon({ increase = false }: { increase?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 28 18" width="1.5em" height="1em" fill="none"
      stroke="currentColor" strokeWidth="2.8" strokeLinejoin="round">
      <path d="M2 16 7 2h1l5 14M3.5 11h8M16 9h11" />
      {increase && <path d="M21.5 3.5v11" />}
    </svg>
  );
}

/**
 * Reading a found book fragment. WCAG contrast for text.
 * Close with Space/Enter. The reader can pause and resume the recorded excerpt.
 */
export default function BookDetail() {
  const currentBookFragment = useGameStore((s) => s.session.currentBookFragment);
  const closeBook = useGameStore((s) => s.actions.closeBook);
  const gamePhase = useGameStore((s) => s.session.gamePhase);

  const areaComplete = useGameStore((s) =>
    s.session.isReadingBook && s.session.activeExpeditionId !== null && remainingFragments(s) === 0
  );
  const still = useReducedMotion();
  const automatic = useGameStore((s) => s.settings.narrationEnabled);
  const [size, setSize] = useState(100);
  const isOpen = gamePhase === 'reading' && currentBookFragment !== null;
  const openedAtRef = useRef<number>(0);
  const pageRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLElement>(null);

  const close = useCallback(() => {
    playUiCue('page-turn-1');
    cancelSpeech();
    closeBook();
    unlockInteractions();
  }, [closeBook]);

  useModalFocus(isOpen, dialogRef, close);

  // Track when the book opens
  useEffect(() => {
    if (isOpen) playUiCue('book-open');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    openedAtRef.current = Date.now();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.repeat) return; // Ignore key repeats
      // Preserve native button/link activation. In particular, Enter on the
      // Project Gutenberg source link must open the source, not close the book.
      if (isNativeInteractiveTarget(e.target) || e.target === pageRef.current) return;
      // Ignore closes within 300ms of opening (prevents accidental instant close)
      if (Date.now() - openedAtRef.current < 300) return;
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
        e.preventDefault();
        close();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, close]);

  if (!isOpen || !currentBookFragment) return null;

  let book: Book | undefined;
  try {
    const catalog = getBookCatalogSync();
    book = catalog.find((b: Book) => b.id === currentBookFragment.bookId);
  } catch {
    book = undefined;
  }

  const position = book?.fragments.findIndex((f) => f.id === currentBookFragment.id) ?? -1;
  const byline = book?.author && !book.title.includes(book.author) ? book.author : undefined;
  const description = [byline && 'book-detail-meta', 'fragment-label', areaComplete && 'area-complete']
    .filter(Boolean)
    .join(' ');
  return (
    <article
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-detail-title"
      aria-describedby={description}
      className={styles.veil}
      tabIndex={-1}
    >
      {/* The world log is inert while the reader is open. Include the final bell's meaning here. */}
      {areaComplete && <span id="area-complete" hidden>All fragments recovered in this area.</span>}
      <div className={styles.edition}>
        <div className={styles.tools}>
          <span className={styles.folio}>
            {position >= 0
              ? 'Fragment ' + (position + 1) + ' of ' + book?.fragments.length
              : 'Recovered fragment'}
          </span>
          <LineNarration
            key={currentBookFragment.id}
            text={currentBookFragment.text}
            voiceLineId={'book.' + currentBookFragment.id}
            automatic={automatic}
            reading
          />
          <div className={styles.sizing} role="group" aria-label="Reading text size">
            <button
              type="button"
              aria-label="Decrease reading text size"
              aria-disabled={size === 100}
              onClick={() => setSize((n) => Math.max(100, n - 25))}
            >
              <TextSizeIcon />
            </button>
            <span aria-live="polite" aria-atomic="true">
              {size}%
            </span>
            <button
              type="button"
              aria-label="Increase reading text size"
              aria-disabled={size === 200}
              onClick={() => setSize((n) => Math.min(200, n + 25))}
            >
              <TextSizeIcon increase />
            </button>
          </div>
          <button
            type="button"
            className={styles.close}
            onClick={close}
            aria-label="Close reading view"
            data-autofocus
          >
            <span aria-hidden="true">×</span>
          </button>
          <SaveNotice place="reader" />
        </div>
        <div
          className={styles.pages}
          ref={pageRef}
          onKeyDown={(event) => {
            // At high zoom a nested scroll pane can lose native End to the
            // viewport during reflow. Keep unmodified navigation on this page.
            if (event.target !== event.currentTarget || event.altKey || event.metaKey ||
                event.ctrlKey || event.shiftKey) return;
            if (event.key !== 'Home' && event.key !== 'End') return;
            event.preventDefault();
            const page = event.currentTarget;
            page.scrollTop = event.key === 'Home' ? 0 : page.scrollHeight;
          }}
          tabIndex={0}
          role="region"
          aria-labelledby="fragment-label"
        >
          <ReaderCover id={book?.id} still={still} key={currentBookFragment.id}>
            <h2 id="book-detail-title">{book?.title ?? 'Recovered book'}</h2>
            {byline && <p id="book-detail-meta">{byline}</p>}
            <svg
              aria-hidden="true"
              viewBox="0 0 180 28"
              width="180"
              height="28"
              fill="none"
              stroke="currentColor"
            >
              <path d="M0 14h74l6-4 6 4-6 4-6-4M180 14h-74l-6-4-6 4 6 4 6-4" />
              <path fill="currentColor" d="M90 3q1 10 6 11-5 1-6 11-1-10-6-11 5-1 6-11Z" />
            </svg>
          </ReaderCover>
          <div className={styles.paper}>
            <h3 id="fragment-label">{currentBookFragment.label}</h3>
            <p className={styles.location}>{currentBookFragment.sourceLocation}</p>
            <div style={{ fontSize: size + '%' }}>
              {currentBookFragment.editorialContext && (
                <aside className={styles.context} aria-label="Editorial context">
                  {currentBookFragment.editorialContext}
                </aside>
              )}
              <div className={styles.text}>
                {readingParagraphs(currentBookFragment).map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
              </div>
            </div>
            {book?.source && (
              <p className={styles.provenance}>
                <a href={book.source.url} target="_blank" rel="noreferrer">
                  Project Gutenberg eBook #{book.source.ebookNumber}
                </a>
                {' · '}
                {book.source.edition}
                {' · '}
                {book.source.publicDomainNote}
              </p>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
