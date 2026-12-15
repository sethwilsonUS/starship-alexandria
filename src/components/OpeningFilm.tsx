'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useGameStore } from '@/store/gameStore';
import prologue from '@/content/openingTranscript.json';
import styles from './LaunchGate.module.css';

export default function OpeningFilm({ still, onClose }: { still: boolean; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const volume = useGameStore((state) => state.settings.masterVolume);
  const [phase, setPhase] = useState<'loading' | 'playing' | 'paused' | 'error'>('loading');
  const playAttempt = useRef(0);
  const [caption, setCaption] = useState('');
  const [noCaptions, setNoCaptions] = useState(false);
  const [motionOverride, setMotionOverride] = useState<boolean | null>(null);
  const showMotion = motionOverride ?? !still;

  const play = useCallback((film: HTMLVideoElement) => {
    const attempt = ++playAttempt.current;
    void film.play().catch((error) => {
      // Pause, resume and a source change can all settle an older promise.
      if (attempt !== playAttempt.current) return;
      if (error.name === 'NotAllowedError' || error.name === 'AbortError') {
        if (film.paused) setPhase('paused');
      } else setPhase('error');
    });
  }, []);

  useEffect(() => {
    if (video.current) video.current.volume = volume;
  }, [volume]);

  useEffect(() => {
    // The failed player removes Pause and the motion toggle. Keep keyboard
    // focus on the remaining action, even when the failure arrives late.
    if (phase === 'error') back.current?.focus();
  }, [phase]);

  useEffect(() => {
    const film = video.current;
    if (!film) return;
    // Some Linux WebKit decoders advertise H.264 but stall after a few frames.
    // Choose a single stream, keeping MP4 for players without VP9 and Opus.
    const webm = film.canPlayType('video/webm; codecs="vp9, opus"');
    const mp4 = film.canPlayType('video/mp4; codecs="avc1.64001F, mp4a.40.2"');
    film.src = webm === 'probably' || !mp4 ? '/lamplight/film/opening.webm' : '/lamplight/film/opening.mp4';
    back.current?.focus({ preventScroll: true });
    film.closest('[role="dialog"]')?.scrollIntoView({ block: 'start' });
    // Keeping captions in a separate band gives them enough contrast in
    // sunlight. The still version uses precisely the same cues and soundtrack.
    const track = film.textTracks[0];
    const read = () => {
      const cue = track?.activeCues?.[0];
      setCaption(cue && 'text' in cue && typeof cue.text === 'string' ? cue.text : '');
    };
    if (track) {
      track.mode = 'hidden';
      track.addEventListener('cuechange', read);
      read();
    }
    const hide = () => {
      if (document.hidden) film.pause();
    };
    document.addEventListener('visibilitychange', hide);
    play(film);
    return () => {
      playAttempt.current += 1;
      film.pause();
      film.removeAttribute('src');
      film.load();
      track?.removeEventListener('cuechange', read);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [play]);

  function toggle() {
    const film = video.current;
    if (film?.paused) play(film);
    else film?.pause();
  }

  return (
    <div className={styles.film}>
      <h1 id="opening-title">Keep That Light On</h1>
      <div className={styles.frame}>
        <video
          ref={video}
          playsInline
          aria-label="Opening film"
          aria-describedby="opening-description"
          muted={process.env.NEXT_PUBLIC_E2E === '1'}
          aria-hidden={!showMotion}
          onPlay={(e) => {
            // After a seek WebKit can resume the clock without firing another
            // playing event. Keep Pause available while it buffers.
            if (!e.currentTarget.paused) setPhase((current) => (current === 'paused' ? 'playing' : current));
          }}
          onPlaying={() => setPhase('playing')}
          onPause={(e) => {
            if (e.currentTarget.paused) setPhase((current) => (current === 'error' ? 'error' : 'paused'));
          }}
          onTimeUpdate={(e) => {
            const film = e.currentTarget;
            if (!noCaptions && film.currentTime > 0.5 && !film.textTracks[0]?.cues?.length)
              setNoCaptions(true);
          }}
          onError={(event) => {
            if (event.target === event.currentTarget) setPhase('error');
          }}
          onEnded={onClose}
        >
          <track
            default
            kind="captions"
            srcLang="en"
            src="/lamplight/film/opening.vtt"
            label="English"
            onError={() => setNoCaptions(true)}
            onLoad={(event) => setNoCaptions(!event.currentTarget.track.cues?.length)}
          />
        </video>
      </div>
      {phase === 'error' ? (
        <p role="alert">The film could not play. Return to the title to continue.</p>
      ) : noCaptions ? (
        <p role="status">Timed captions are unavailable. The radio call is below the controls.</p>
      ) : (
        <p className={styles.captions}>{phase === 'loading' ? 'Loading the opening film…' : caption}</p>
      )}
      <div className={styles.filmControls}>
        <button type="button" ref={back} onClick={onClose}>
          {phase === 'error' ? 'Return to title' : 'Skip film'} <kbd>Esc</kbd>
        </button>
        {phase !== 'error' && (
          <>
            <button type="button" onClick={toggle}>
              {phase === 'paused' ? 'Resume film' : 'Pause film'}
            </button>
            <button type="button" onClick={() => setMotionOverride(!showMotion)}>
              {showMotion ? 'Use still image' : 'Show motion'}
            </button>
          </>
        )}
      </div>
      {(noCaptions || phase === 'error') && (
        <section className={styles.transcript} aria-label="Radio call transcript">
          <p>
            <strong>Narrator</strong> {prologue.narrator}
          </p>
          <p>
            <strong>Reading room</strong> {prologue.readingRoom}
          </p>
          <p>
            <strong>Alexandria</strong> {prologue.alexandria}
          </p>
        </section>
      )}
      <p id="opening-description" className={styles.description}>
        Sunrise catches the brass domes of an orbiting library. Below, a lighthouse shines beside a ferry in a
        flooded city. Back aboard, Kit reads by the desk and Felix stands by the ladder. The Archivist
        crosses the deck between them and beams down to Earth.
      </p>
    </div>
  );
}
