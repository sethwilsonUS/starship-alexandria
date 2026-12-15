'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { speak, type ReadingControls } from '@/utils/speech';

interface Props {
  text: string;
  voiceLineId: string | readonly string[];
  automatic: boolean;
  reading?: boolean;
  focusAdvance?: () => void;
}

/** Mount once per line. Closing, advancing or changing pages stops the whole cue. */
export default function LineNarration({ text, voiceLineId, automatic, reading, focusAdvance }: Props) {
  const [state, setState] = useState<'idle' | 'loading' | 'playing' | 'paused' | 'error'>(automatic ? 'loading' : 'idle');
  const button = useRef<HTMLButtonElement>(null);
  const stop = useRef<(() => void) | undefined>(undefined);
  const controls = useRef<ReadingControls | null>(null);
  const play = useCallback((manualPlayback: boolean) => {
    controls.current = null;
    stop.current = speak(text, {
      voiceLineId,
      manualPlayback,
      onStart: (player) => {
        controls.current = player;
        setState('playing');
      },
      onEnd: () => {
        setState('idle');
        // The last words were “Press space to continue”. Honour that even
        // after a manual replay, without stealing focus from another control.
        if (document.activeElement === button.current) focusAdvance?.();
      },
      onCancel: () => setState('idle'),
      onError: () => setState('error'),
    });
  }, [text, voiceLineId, focusAdvance]);

  useEffect(() => {
    if (automatic) play(false);
    return () => stop.current?.();
  }, [automatic, play]);

  function toggle() {
    if (reading && state === 'playing' && controls.current) {
      controls.current.pause();
      setState('paused');
    } else if (state === 'playing' || state === 'loading') {
      stop.current?.();
    } else if (state === 'paused') {
      setState('playing');
      controls.current?.resume();
    } else {
      setState('loading');
      play(true);
    }
  }

  const action = {
    loading: 'Stop',
    playing: reading ? 'Pause' : 'Stop',
    paused: 'Resume',
    idle: 'Play',
    error: 'Play',
  }[state];
  return (
    <>
      <button ref={button} type="button" className="dialogue-box__voice-btn" onClick={toggle} data-reading={reading || undefined}>
        {action} narration
      </button>
      {state === 'error' ? (
        <span className="dialogue-box__voice-note" role="status">Audio unavailable</span>
      ) : !reading && (
        <span className="dialogue-box__voice-note">AI voice</span>
      )}
    </>
  );
}
