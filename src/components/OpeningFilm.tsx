'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { visit } from '@/analytics/browser';
import type { FilmExit } from '@/analytics/visit';
import { rememberOpening } from './openingHistory';
import { useModalFocus } from './useModalFocus';
import prologue from '@/content/openingTranscript.json';
import trailerTranscript from '@/content/trailerTranscript.json';
import styles from './LaunchGate.module.css';

type OpeningProps = {
  still: boolean;
  source: 'begin' | 'phone' | 'title' | 'trailer';
  volume?: number;
  onClose: () => void;
};

function timestamp(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export default function OpeningFilm({ still, source, volume = 1, onClose }: OpeningProps) {
  const dialog = useRef<HTMLDivElement>(null);
  const closed = useRef(false);
  const failed = useRef(false);
  const timed = source === 'begin';
  const trailer = source === 'phone' || source === 'trailer';
  const returnLabel = source === 'phone' ? 'Return to preview' : 'Return to title';
  const video = useRef<HTMLVideoElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const [phase, setPhase] = useState<'loading' | 'playing' | 'paused' | 'error'>('loading');
  const playAttempt = useRef(0);
  const [caption, setCaption] = useState('');
  const [position, setPosition] = useState(0);
  const [canSeek, setCanSeek] = useState(false);
  const [noCaptions, setNoCaptions] = useState(false);
  const [motionOverride, setMotionOverride] = useState<boolean | null>(null);
  const showMotion = motionOverride ?? !still;

  const finish = useCallback((outcome: FilmExit, blocked = false) => {
    if (closed.current) return;
    closed.current = true;
    if (timed) visit.finishFilm(outcome, blocked);
    video.current?.pause();
    // The phone handoff avoids replaying the same intro on this device.
    // Browsing the trailer from the title never changes first Begin.
    if (source !== 'trailer' && outcome !== 'failed') rememberOpening();
    onClose();
  }, [onClose, source, timed]);

  const fail = useCallback((blocked = false) => {
    if (closed.current || failed.current) return;
    failed.current = true;
    if (timed) finish('failed', blocked);
    else {
      video.current?.pause();
      setPhase('error');
    }
  }, [finish, timed]);

  // Keep the Escape handler stable. Reopening the focus trap on Pause
  // would return focus to Skip just as the player tries to resume.
  const dismiss = useCallback(() => finish(failed.current ? 'failed' : 'skipped'), [finish]);
  useModalFocus(true, dialog, dismiss);

  const play = useCallback((film: HTMLVideoElement) => {
    const attempt = ++playAttempt.current;
    void film.play().catch((error) => {
      // The stall timeout also pauses the player. A late AbortError must
      // not replace the transcript and return action with a broken Resume.
      if (closed.current || failed.current || attempt !== playAttempt.current) return;
      if (error.name === 'AbortError' && film.paused) setPhase('paused');
      else fail(error.name === 'NotAllowedError');
    });
  }, [fail]);

  useLayoutEffect(() => {
    if (video.current) video.current.volume = volume;
  }, [volume]);

  useEffect(() => {
    // The failed player removes Pause and the motion toggle. Keep keyboard
    // focus on the remaining action, even when the failure arrives late.
    if (phase === 'error') back.current?.focus();
  }, [phase]);

  // Keep the playback request in the user-initiated mount, before paint.
  useLayoutEffect(() => {
    const film = video.current;
    if (!film) return;
    // Some Linux WebKit decoders advertise H.264 but stall after a few frames.
    // Choose a single stream, keeping MP4 for players without VP9 and Opus.
    const webm = film.canPlayType('video/webm; codecs="vp9, opus"');
    const mp4 = film.canPlayType('video/mp4; codecs="avc1.64001F, mp4a.40.2"');
    const format = webm === 'probably' || !mp4 ? 'webm' : 'mp4';
    // Choose once. Rotating the phone or resizing must not restart a stream.
    const large = source === 'trailer' && format === 'webm' && film.clientWidth * window.devicePixelRatio > 1280;
    const cut = large ? 'trailer-1080' : trailer ? 'trailer' : 'opening';
    film.src = `/lamplight/film/${cut}.${format}`;
    dialog.current?.scrollIntoView({ block: 'start' });
    back.current?.focus();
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
    // A pending play promise or a silent decoder stall must not strand a
    // player. Pause and background time are never treated as a stalled load.
    let lastTime = film.currentTime;
    let lastProgress = performance.now();
    let intentionalPause = false;
    const paused = () => { intentionalPause = true; };
    const resumed = () => { intentionalPause = false; lastProgress = performance.now(); };
    film.addEventListener('pause', paused);
    film.addEventListener('play', resumed);
    const watchdog = window.setInterval(() => {
      if (intentionalPause || document.hidden || lastTime !== film.currentTime) {
        lastProgress = performance.now();
        lastTime = film.currentTime;
      } else if (performance.now() - lastProgress >= 12_000) {
        window.clearInterval(watchdog);
        fail();
      }
    }, 1000);
    play(film);
    return () => {
      window.clearInterval(watchdog);
      film.removeEventListener('pause', paused);
      film.removeEventListener('play', resumed);
      playAttempt.current += 1;
      film.pause();
      film.removeAttribute('src');
      film.load();
      track?.removeEventListener('cuechange', read);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [play, fail, source, trailer]);

  function presented() {
    if (closed.current || failed.current) return;
    if (timed) visit.presented();
    if (source === 'phone') visit.previewPlaying();
  }

  function toggle() {
    const film = video.current;
    if (film?.paused) play(film);
    else film?.pause();
  }

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-labelledby="opening-title"
      aria-describedby="opening-description"
      tabIndex={-1}
      className={styles.film}
      data-trailer={trailer || undefined}
    >
      <h1 id="opening-title">{trailer ? 'Starship Alexandria trailer' : 'Keep That Light On'}</h1>
      <div className={styles.frame}>
        <video
          ref={video}
          playsInline
          aria-label={trailer ? 'Full trailer' : 'Opening film'}
          aria-describedby="opening-description"
          muted={process.env.NEXT_PUBLIC_E2E === '1'}
          aria-hidden={!showMotion}
          onLoadedMetadata={() => { if (trailer) setCanSeek(true); }}
          onPlay={(e) => {
            // After a seek WebKit can resume the clock without firing another
            // playing event. Keep Pause available while it buffers.
            if (!e.currentTarget.paused) setPhase((current) => (current === 'paused' ? 'playing' : current));
          }}
          onPlaying={(event) => {
            if (closed.current || failed.current) {
              event.currentTarget.pause();
              return;
            }
            setPhase('playing');
            const film = event.currentTarget;
            if (!showMotion || !film.requestVideoFrameCallback) presented();
            else film.requestVideoFrameCallback(() => {
              if (film === video.current && !film.paused) presented();
            });
          }}
          onWaiting={(event) => {
            if (timed && !event.currentTarget.paused) visit.waiting();
          }}
          onPause={(e) => {
            if (timed) visit.paused();
            if (e.currentTarget.paused) setPhase((current) => (current === 'error' ? 'error' : 'paused'));
          }}
          onTimeUpdate={(e) => {
            const film = e.currentTarget;
            if (trailer) setPosition(Math.floor(film.currentTime));
            if (!film.paused && film.currentTime > 0 && film.readyState >= 3) presented();
            if (!noCaptions && film.currentTime > 0.5 && !film.textTracks[0]?.cues?.length)
              setNoCaptions(true);
          }}
          onError={(event) => {
            if (event.target === event.currentTarget) fail();
          }}
          onEnded={() => finish('completed')}
        >
          <track
            default
            kind="captions"
            srcLang="en"
            src={trailer ? '/lamplight/film/trailer.vtt' : '/lamplight/film/opening.vtt'}
            label="English"
            onError={() => setNoCaptions(true)}
            onLoad={(event) => setNoCaptions(!event.currentTarget.track.cues?.length)}
          />
        </video>
      </div>
      {phase === 'error' ? (
        <p role="alert">The film could not play. {returnLabel} to continue.</p>
      ) : noCaptions ? (
        <p role="status">Timed captions are unavailable. The {trailer ? 'transcript' : 'radio call'} is below the controls.</p>
      ) : (
        <p className={trailer ? `${styles.captions} ${styles.trailerCaptions}` : styles.captions}>
          {phase === 'loading' ? (trailer ? 'Loading the trailer…' : 'Loading the opening film…') : caption}
        </p>
      )}
      <div className={styles.filmControls}>
        <button type="button" ref={back} onClick={dismiss}>
          {phase === 'error' ? returnLabel : 'Skip film'} <kbd>Esc</kbd>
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
      {trailer && phase !== 'error' && (
        <label className={styles.timeline}>
          <input
            type="range"
            min={0}
            max={124}
            value={position}
            aria-label="Trailer position"
            aria-valuetext={`${timestamp(position)} of 2:04`}
            disabled={!canSeek || phase === 'loading'}
            onChange={(event) => {
              const next = event.currentTarget.valueAsNumber;
              if (video.current) video.current.currentTime = next;
              setPosition(next);
            }}
          />
          <span aria-hidden="true">{timestamp(position)} / 2:04</span>
        </label>
      )}
      {(noCaptions || phase === 'error') && (trailer ? (
        <section className={styles.transcript} aria-label="Trailer transcript">
          {trailerTranscript.map((text) => <p key={text}>{text}</p>)}
        </section>
      ) : (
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
          <p>
            <strong>Audio description</strong> {prologue.descent} {prologue.arrival}
          </p>
        </section>
      ))}
      <p id="opening-description" className={styles.description}>
        {trailer
          ? 'The Archivist answers a call from Earth and meets Haven at East Branch. With audio description and English captions.'
          : prologue.visuals}
      </p>
    </div>
  );
}
