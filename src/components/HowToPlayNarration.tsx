'use client';

import { useEffect, useId, useState } from 'react';
import { HOW_TO_PLAY, HOW_TO_PLAY_NARRATION } from '@/content/howToPlay';
import { useGameStore } from '@/store/gameStore';
import { cancelSpeech, speak, unlockAudioSystem } from '@/utils/speech';

type Recording = {
  voiceLineId: string;
  label: string;
  text: string;
};

const guide: Recording = {
  voiceLineId: HOW_TO_PLAY.voiceLineId,
  label: 'narrated guide',
  text: HOW_TO_PLAY_NARRATION,
};

type Playback = {
  recording: Recording;
  phase: 'loading' | 'playing' | 'error';
};

export default function HowToPlayNarration({ transmission }: { transmission?: string }) {
  const narrationEnabled = useGameStore((state) => state.settings.narrationEnabled);
  const [playback, setPlayback] = useState<Playback | null>(null);
  const statusId = useId();
  const recordings: Recording[] = [];
  if (transmission) {
    recordings.push({ voiceLineId: 'prologue.transmission', label: 'radio call', text: transmission });
  }
  if (narrationEnabled) recordings.push(guide);

  useEffect(() => () => cancelSpeech(), []);

  function toggle(recording: Recording, active: boolean) {
    if (active) {
      cancelSpeech();
      setPlayback(null);
      return;
    }

    // Both buttons share one speech channel. A new request cancels the other
    // recording, even when the first request is still loading the manifest.
    unlockAudioSystem();
    setPlayback({ recording, phase: 'loading' });
    speak(recording.text, {
      voiceLineId: recording.voiceLineId,
      manualPlayback: true,
      onStart: () => setPlayback({ recording, phase: 'playing' }),
      onEnd: () => setPlayback(null),
      onError: () => setPlayback({ recording, phase: 'error' }),
    });
  }

  const status = !playback
    ? 'AI voice clips.'
    : playback.phase === 'loading'
      ? `Loading ${playback.recording.label}.`
      : playback.phase === 'playing'
        ? `Playing ${playback.recording.label}.`
        : `Could not play the ${playback.recording.label}. The text is still available.`;

  return (
    <div className="how-to-guide__voice-controls">
      {recordings.map((recording) => {
        const phase = playback?.recording.voiceLineId === recording.voiceLineId ? playback.phase : null;
        const active = phase === 'loading' || phase === 'playing';
        const action = active ? 'Stop' : phase === 'error' ? 'Retry' : 'Play';
        return (
          <button
            key={recording.voiceLineId}
            type="button"
            className="dialogue-box__voice-btn"
            onClick={() => toggle(recording, active)}
            aria-pressed={active}
            aria-describedby={statusId}
          >
            {action} {recording.label}
          </button>
        );
      })}
      <span id={statusId} className="how-to-guide__voice-note" aria-live="polite">
        {recordings.length > 0 && status}
        {!narrationEnabled && ' Prerecorded guide narration is off in Options.'}
      </span>
    </div>
  );
}
