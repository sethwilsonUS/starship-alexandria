import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { useGameStore } from '@/store/gameStore';
import { isNarrationBusy, onNarrationActivity } from '@/utils/speech';
import styles from './LaunchGate.module.css';

/** Phaser is still loading. Play the short ship loop only on request, without
 * unlocking the game mixer or competing with a guide or film. */
export default function LoadingHum() {
  const enabled = useGameStore((s) => s.settings.ambienceEnabled);
  const volume = useGameStore((s) => s.settings.masterVolume);
  const button = useRef<HTMLButtonElement>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<'off' | 'on' | 'failed'>('off');

  const stop = useCallback(() => {
    audio.current?.pause();
    audio.current = null;
    setState('off');
  }, []);

  useLayoutEffect(() => {
    const toggle = button.current;
    const quiet = () => { if (document.hidden) stop(); };
    const unsubscribe = onNarrationActivity((active) => {
      if (audio.current) audio.current.volume = volume * (active ? 0.04 : 0.12);
    });
    document.addEventListener('visibilitychange', quiet);
    window.addEventListener('pagehide', stop);
    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', quiet);
      window.removeEventListener('pagehide', stop);
      audio.current?.pause();
      audio.current = null;
      // Synchronization can remove the control while a keyboard user is on it.
      if (toggle && toggle === document.activeElement) {
        const gate = toggle.closest('[role="dialog"]');
        queueMicrotask(() => {
          if (document.activeElement === document.body) gate?.querySelector<HTMLButtonElement>('[data-entry]')?.focus();
        });
      }
    };
  }, [stop, volume]);

  if (!enabled || !volume) return null;

  async function play() {
    let loop: HTMLAudioElement | null = null;
    try {
      loop = new Audio('/game-assets/audio/ambience/ship-engine.mp3');
      audio.current = loop;
      loop.loop = true;
      loop.muted = process.env.NEXT_PUBLIC_E2E === '1';
      loop.volume = volume * (isNarrationBusy() ? 0.04 : 0.12);
      setState('on');
      await loop.play();
    } catch {
      if (audio.current !== loop) return;
      audio.current = null;
      setState('failed');
    }
  }

  return (
    <button ref={button} type="button" className={styles.hum} onClick={state === 'on' ? stop : play}>
      {state === 'on' ? 'Stop ship hum' : state === 'failed' ? 'Retry ship hum' : 'Play ship hum'}
    </button>
  );
}
