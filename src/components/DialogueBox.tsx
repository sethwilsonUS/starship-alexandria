'use client';

import Image from 'next/image';
import RedSilk from './RedSilk';
import PlateCase from './PlateCase';
import styles from './Exhibit.module.css';
import { quietRoom } from '@/game/audio/AudioDirector';
import Wings from './Wings';
import IslandSchool from './IslandSchool';
import { npcPortrait } from '@/game/lamplight/cast';
import '@/styles/conversation.css';
import { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import type { DialogueLine } from '@/types/store';
import { useGameStore } from '@/store/gameStore';
import { EventBridge } from '@/game/EventBridge';
import { cancelSpeech } from '@/utils/speech';
import { choiceVoiceId } from '@/content/storyVoice';
import LineNarration from './LineNarration';
import { unlockInteractions } from '@/game/systems/Interaction';
import { isNativeInteractiveTarget } from '@/utils/domEvents';
import { useModalFocus } from './useModalFocus';
import { useReducedMotion } from './useReducedMotion';

const EMPTY: never[] = [];
const TYPEWRITER_SPEED = 30; // ms per character

/**
 * Dialogue overlay. Renders lines one at a time with typewriter effect.
 * Advance with Space/Enter; close when dialogue ends.
 * Lines with `choices` show selectable options (press indicated key).
 * role="dialog" aria-modal="true" for accessibility.
 * Each line owns the recording and its spoken controls.
 */
export default function DialogueBox() {
  const currentDialogue = useGameStore((s) => s.session.currentDialogue);
  const ttsEnabled = useGameStore((s) => s.settings.narrationEnabled);
  const muted = useGameStore((s) => s.settings.masterVolume === 0);
  const reducedMotion = useReducedMotion();
  const closeDialogue = useGameStore((s) => s.actions.closeDialogue);
  const [lineIndex, setLineIndex] = useState(0);
  const [displayedChars, setDisplayedChars] = useState(0);
  const [isTyping, setIsTyping] = useState(false);
  const openedAtRef = useRef<number>(0);
  const typewriterRef = useRef<NodeJS.Timeout | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<'film' | 'stills' | 'plate' | null>(null);
  const [examined, setExamined] = useState<DialogueLine | null>(null);
  const inspect = useRef<HTMLButtonElement>(null);
  const advanceButton = useRef<HTMLButtonElement>(null);
  const focusAdvance = useCallback(() => advanceButton.current?.focus(), []);
  const firstChoice = useRef<HTMLButtonElement>(null);

  const lines = currentDialogue ?? EMPTY;
  const currentLine = lines[lineIndex];
  const isOpen = lines.length > 0;
  const returningToCase = currentLine === examined;
  const hasChoices = currentLine?.choices && currentLine.choices.length > 0;
  const survivor = currentLine?.survivor;
  const returned = useGameStore((s) => s.inventory.thimble === 'returned');
  // Keep the same sequence through typewriter ticks and the reveal of choices.
  const recording = useMemo(() => {
    const id = currentLine?.voiceLineId;
    if (!id || currentLine.survivor) return id;
    const prompts = currentLine.choices?.length
      ? currentLine.choices.map(choiceVoiceId)
      : [lineIndex < lines.length - 1 ? 'story.controls.continue' : 'story.controls.close'];
    return [...(typeof id === 'string' ? [id] : id), ...prompts];
  }, [currentLine, lineIndex, lines.length]);
  const fullText =
    currentLine?.speaker && !survivor
      ? `${currentLine.speaker}: ${currentLine.text}`
      : (currentLine?.text ?? '');
  const displayedText = fullText.slice(0, displayedChars);
  const isFullyRevealed = displayedChars >= fullText.length;
  const ending = currentLine?.choices?.some(choice => choice.action.startsWith('epilogue-reading:'));
  const showChoices = Boolean(hasChoices && (ending || reducedMotion || isFullyRevealed));

  const backToLine = useCallback(() => {
    setView(null);
    requestAnimationFrame(() => {
      (inspect.current ?? firstChoice.current)?.focus();
    });
  }, []);

  useEffect(() => {
    if (!view) return;
    cancelSpeech();
    dialogRef.current?.querySelector('button')?.focus();
    return quietRoom();
  }, [view]);

  const close = useCallback(() => {
    cancelSpeech();
    closeDialogue();
    unlockInteractions();
    setDisplayedChars(0);
    setLineIndex(0);
    if (hasChoices) EventBridge.emit('dialogue-choice', { action: 'cancel' });
  }, [closeDialogue, hasChoices]);

  useModalFocus(isOpen, dialogRef, view ? backToLine : close);

  // Revealing a choice line removes the focused skip button. Move to the first
  // choice only when focus was lost, preserving a deliberate focus on Close.
  useEffect(() => {
    if (showChoices && !dialogRef.current?.contains(document.activeElement)) {
      firstChoice.current?.focus();
    }
  }, [showChoices]);

  useEffect(() => {
    if (!isOpen) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const reveal = () => {
      const focused = document.activeElement;
      if (focused instanceof HTMLButtonElement && dialog.contains(focused)) {
        focused.scrollIntoView({ block: 'nearest' });
      }
    };
    const observer = new ResizeObserver(reveal);
    for (const child of dialog.children) observer.observe(child);
    return () => observer.disconnect();
  }, [isOpen, view, lineIndex]);

  // Clear typewriter timer without touching React state; callers decide state.
  const clearTypewriter = useCallback(() => {
    if (typewriterRef.current) {
      clearInterval(typewriterRef.current);
      typewriterRef.current = null;
    }
  }, []);

  // Start typewriter when line changes
  useEffect(() => {
    if (!isOpen || !currentLine || view) return;

    const frame = requestAnimationFrame(() => {
      clearTypewriter();
      if (reducedMotion || ending || returningToCase) {
        setDisplayedChars(fullText.length);
        setIsTyping(false);
        return;
      }
      setDisplayedChars(0);
      setIsTyping(true);

      typewriterRef.current = setInterval(() => {
        setDisplayedChars((prev) => {
          const next = prev + 1;
          if (next >= fullText.length) {
            clearTypewriter();
            setIsTyping(false);
          }
          return next;
        });
      }, TYPEWRITER_SPEED);
    });

    return () => {
      cancelAnimationFrame(frame);
      clearTypewriter();
    };
  }, [isOpen, lineIndex, currentLine, fullText.length, clearTypewriter, reducedMotion, view, ending, returningToCase]);

  // Skip to full text or advance
  const skipOrAdvance = useCallback(() => {
    if (isTyping) {
      // Skip to end of current line
      clearTypewriter();
      setIsTyping(false);
      setDisplayedChars(fullText.length);
      return;
    }
    // Advance to next line
    if (hasChoices) return;
    if (lineIndex < lines.length - 1) {
      setDisplayedChars(0);
      if (!reducedMotion && lines[lineIndex + 1].choices?.some(c => c.action.startsWith('epilogue-reading:'))) {
        setView('film');
      }
      setLineIndex((i) => i + 1);
    } else {
      cancelSpeech();
      closeDialogue();
      unlockInteractions();
      setDisplayedChars(0);
      setLineIndex(0);
    }
  }, [isTyping, clearTypewriter, fullText.length, hasChoices, lineIndex, lines, closeDialogue, reducedMotion]);

  const advance = useCallback(() => {
    const timeSinceOpen = Date.now() - openedAtRef.current;

    // Ignore advances within 300ms of opening (prevents accidental instant close)
    if (timeSinceOpen < 300 && !isTyping) return;

    skipOrAdvance();
  }, [skipOrAdvance, isTyping]);

  const handleChoice = useCallback(
    (action: string) => {
      cancelSpeech();
      closeDialogue();
      unlockInteractions();
      setDisplayedChars(0);
      setLineIndex(0);
      EventBridge.emit('dialogue-choice', { action });
    },
    [closeDialogue],
  );

  useEffect(() => {
    if (!isOpen) return;
    openedAtRef.current = Date.now();
    const frame = requestAnimationFrame(() => setLineIndex(0));
    return () => cancelAnimationFrame(frame);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || view) return;
    const consumeDialogKey = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;

      // Handle choice selection
      if (hasChoices && currentLine?.choices) {
        const choice = currentLine.choices.find((c) => c.key.toLowerCase() === e.key.toLowerCase());
        if (choice) {
          consumeDialogKey(e);
          handleChoice(choice.action);
          return;
        }
      }

      if (isNativeInteractiveTarget(e.target)) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        consumeDialogKey(e);
        advance();
      }
      if (e.code === 'Escape') {
        consumeDialogKey(e);
        close();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, advance, close, hasChoices, currentLine, handleChoice, view]);

  if (!isOpen) return null;

  if (view) return (
    <div className="dialogue-box" ref={dialogRef} role="dialog" aria-modal="true"
      aria-describedby={view === 'film' ? undefined : 'exhibit-description'}
      aria-label={view === 'plate' ? 'Lunar print' : 'Red silk'} tabIndex={-1}>
      {view === 'plate'
        ? <PlateCase onClose={backToLine} still={reducedMotion} />
        : <RedSilk still={view === 'stills'} onClose={backToLine} />}
    </div>
  );

  // Determine hint text based on state
  const getHintText = () => {
    if (isTyping) return 'Press Space to skip';
    if (hasChoices) return null;
    if (lineIndex < lines.length - 1) return 'Press Space or Enter to continue';
    return 'Press Space or Enter to close';
  };
  const hintText = getHintText();

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Dialogue"
      aria-describedby="dialogue-summary"
      className="dialogue-box"
      data-survivor={survivor?.id}
      tabIndex={-1}
    >
      {(currentLine?.illustration === 'count' || currentLine?.illustration === 'school') && (
        <IslandSchool counting={currentLine.illustration === 'count'} />
      )}
      {(currentLine?.illustration === 'score' || currentLine?.illustration === 'invitation') && (
        <Wings invited={currentLine.illustration === 'invitation' && (isFullyRevealed || reducedMotion)} />
      )}
      <div className="dialogue-box__inner">
        <button
          type="button"
          className="modal-close dialogue-box__close"
          onClick={close}
          aria-label="Close dialogue"
        >
          <span aria-hidden="true">×</span>
        </button>
        {survivor && (
          <div className="speaker">
            <Image alt="" unoptimized width={175} height={175} src={npcPortrait(survivor.id, returned)} />
            <div>
              <strong>{survivor.name}</strong>
              <span>{survivor.role}</span>
            </div>
            <span>
              {lineIndex + 1} / {lines.length}
            </span>
          </div>
        )}
        {/* Expose the entire line before focus enters, even when the
            visible typewriter has only just started. */}
        <p
          id="dialogue-summary"
          className="accessible-log"
          aria-live={ttsEnabled && !muted ? 'off' : 'polite'}
          aria-atomic="true"
        >
          {survivor ? `${survivor.name}, ${survivor.role}. ${fullText}` : fullText}
        </p>
        <p id="dialogue-text" className="dialogue-box__text" aria-hidden="true">
          {/* Keep each four-digit combination together. Preserve the plain
              hyphens for copying, spoken dialogue and the text log. */}
          {displayedText.split(/(\b\d-\d-\d-\d\b[.,!?]?)/).map((part, i) =>
            i % 2 ? <span key={i} className="dialogue-box__code">{part}</span> : part,
          )}
          {isTyping && <span className="dialogue-box__cursor">▌</span>}
        </p>
        {showChoices && currentLine?.choices ? (
          <div className="dialogue-box__choices" role="group" aria-label="Choices">
            {currentLine.choices.map((choice, index) => (
              <button
                key={choice.key}
                ref={index === 0 ? firstChoice : undefined}
                type="button"
                className="dialogue-box__choice"
                onClick={() => handleChoice(choice.action)}
                data-autofocus={index === 0 ? '' : undefined}
              >
                <span aria-hidden="true">[{choice.key.toUpperCase()}]</span> {choice.label}
              </button>
            ))}
          </div>
        ) : null}
        {ending && showChoices && (
          <>
            <button className={styles.trigger} onClick={() => setView('film')}>Play Red silk · 15 seconds</button>
            <button className={styles.trigger} onClick={() => setView('stills')}>Described stills</button>
          </>
        )}
        {hintText ? (
          <p className="dialogue-box__hint" aria-hidden="true">
            {hintText}
          </p>
        ) : null}
        <div className="dialogue-box__actions">
          {!showChoices && (
            <button type="button" className="dialogue-box__advance" ref={advanceButton} onClick={advance} data-autofocus>
              {!isFullyRevealed ? 'Show full line' : lineIndex < lines.length - 1 ? 'Continue' : 'Close'}
            </button>
          )}
          {recording && (
            <LineNarration
              key={lineIndex}
              text={currentLine.text}
              voiceLineId={recording}
              automatic={ttsEnabled && !returningToCase}
              focusAdvance={!hasChoices && !survivor ? focusAdvance : undefined}
            />
          )}
        </div>
        {currentLine?.illustration === 'plate' && (
          <button className={styles.trigger} ref={inspect} onClick={() => {
            // Examining the print also reveals the rest of this line. Returning
            // leaves a pending reward in place without repeating the actor.
            clearTypewriter();
            setIsTyping(false);
            setDisplayedChars(fullText.length);
            setExamined(currentLine);
            setView('plate');
          }}>
            Look at the lunar print
          </button>
        )}
      </div>
    </div>
  );
}
