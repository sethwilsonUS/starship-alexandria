import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { useGameStore } from '@/store/gameStore';
import styles from './Exhibit.module.css';

const shots = [
  ['binding', 'Kit holds the final book open. The Archivist draws red silk through the old holes. Kit steadies the paper with her thumb.'],
  ['blind', 'The silk becomes the red cord of a blind. Nell raises it in the ferry reading room. The floor is swept. A book lies open.'],
  ['crossing', 'From the island school, Alexandria passes overhead. Her light dips once, slowly.'],
  ['answer', 'Four lamps answer across the water. After a pause the fifth hurries up the steps. Its handle knocks against the frame. A radio opens. Someone turns a page.'],
] as const;

export default function RedSilk({ still, onClose }: { still: boolean; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const video = useRef<HTMLVideoElement>(null);
  const [caption, setCaption] = useState('');
  const [paused, setPaused] = useState(false);
  const settings = useGameStore(s => s.settings);
  const sound = settings.sfxEnabled && process.env.NEXT_PUBLIC_E2E !== '1';

  useEffect(() => {
    const film = video.current;
    if (!film) return;
    let alive = true;
    film.volume = settings.masterVolume;
    // WebKit may leave a default track disabled until we explicitly request it.
    // Keep captions at document type size even on a short or magnified screen.
    const track = film.textTracks[0];
    const read = () => {
      const cue = track?.activeCues?.[0];
      setCaption(cue && 'text' in cue && typeof cue.text === 'string' ? cue.text : '');
    };
    if (track) {
      track.mode = 'hidden';
      track.addEventListener('cuechange', read);
    }
    const hide = () => { if (document.hidden) film.pause(); };
    document.addEventListener('visibilitychange', hide);
    const watchdog = window.setTimeout(() => {
      if (film.currentTime === 0 && !document.hidden) onClose();
    }, 5000);
    void film.play().catch(() => {
      if (alive && !document.hidden) onClose();
    });
    return () => {
      alive = false;
      clearTimeout(watchdog);
      track?.removeEventListener('cuechange', read);
      document.removeEventListener('visibilitychange', hide);
      film.pause();
    };
  }, [still, settings.masterVolume, onClose]);

  return (
    <section aria-label="Red silk" className={styles.exhibit}>
      <h2>Red silk</h2>
      {still ? (
        <>
          <Image unoptimized width={1280} height={720} className={styles.film}
            src={'/fifth/film/' + shots[index][0] + '.webp'} alt="" />
          <p id="exhibit-description" aria-live="polite">{index + 1} of {shots.length}. {shots[index][1]}</p>
        </>
      ) : (
        <>
        <video className={styles.film} ref={video} playsInline muted={!sound}
          aria-label="Red silk, a fifteen-second film" onEnded={onClose}
          onPlay={() => setPaused(false)} onPause={() => setPaused(true)}
          onError={(event) => { if (event.target === event.currentTarget) onClose(); }}>
          <source src="/fifth/film/red-silk.webm" type='video/webm; codecs="vp9, opus"' />
          <source src="/fifth/film/red-silk.mp4" type="video/mp4" onError={onClose} />
          <track kind="captions" label="English" srcLang="en" src="/fifth/film/red-silk.vtt" default />
        </video>
        <p className={styles.caption}>{caption}</p>
        </>
      )}
      <div className={styles.buttons}>
        <button type="button" onClick={onClose}>{still ? 'Return to choices' : 'Skip film'} <kbd>Esc</kbd></button>
        {still ? (
          <>
            <button onClick={() => setIndex((index + shots.length - 1) % shots.length)}>Previous still</button>
            <button onClick={() => setIndex((index + 1) % shots.length)}>Next still</button>
          </>
        ) : (
          <button type="button" onClick={() => {
            if (video.current?.paused) void video.current.play().catch(onClose);
            else video.current?.pause();
          }}>{paused ? 'Resume film' : 'Pause film'}</button>
        )}
      </div>
    </section>
  );
}
