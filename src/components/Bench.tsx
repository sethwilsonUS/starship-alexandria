'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Artifact } from '@/data/artifacts';
import { strike } from '@/game/audio/resonance';
import { useGameStore } from '@/store/gameStore';
import { onNarrationActivity, quietEffectsBus } from '@/utils/speech';
import { useReducedMotion } from './useReducedMotion';
import styles from './Bench.module.css';

type Face = 'front' | 'open' | 'reverse';
type Action = 'lid' | 'comb';

const objects: Record<string, { front: string; open?: string; reverse: string; sound: string }> = {
  'artifact-locket': {
    front: 'A four-pointed star and eight gold rings on the green silver lid.',
    open: 'Two oval wedding photographs, side by side. She wears a flower in her hair. He wears a bow tie.',
    reverse: 'A tiny star divides the inscription. “Until the stars go out.”',
    sound: 'The clasp clicks shut.',
  },
  'artifact-music-box': {
    front:
      'A pinned brass cylinder, a row of steel teeth and a coiled spring. The key plays seven notes, beginning on the B-flat that rings in the cathedral.',
    reverse: 'Two little hinges along the back. A brass star in the lid catches the light.',
    sound: 'Seven notes answer the drip in the cathedral.',
  },
  'artifact-glasses': {
    front: 'A crack forks across the right lens. The case reads “PROPERTY OF THE HEAD LIBRARIAN”.',
    reverse: 'The glasses fold into a dark wooden case with a brass seam.',
    sound: 'The wire arms fold against each other.',
  },
  'artifact-drawing': {
    front: 'A stick figure waves up at the ship. “The library ship is coming back.”',
    reverse: 'Two creases divide the sheet into quarters. Six red crayon marks sit in one corner.',
    sound: 'Crayon scratches on paper.',
  },
  'artifact-letter': {
    front: 'Two folds in a sheet of cream paper.',
    reverse: 'Two green ribbons beneath a red wax seal. There is no postmark.',
    sound: 'The letter slips into its envelope.',
  },
  'artifact-pressed-flower': {
    front: 'Nine lavender petals surround a golden centre under wax paper.',
    reverse: 'Two green leaves, their veins still visible, meet the flower stem.',
    sound: 'Two leaves of wax paper part.',
  },
  'artifact-pocket-watch': {
    front: 'The long hand points two marks past IX. The watch has stopped at 3:47.',
    reverse: 'Six tiny stars surround a dark star on the brass case.',
    sound: 'Brass touches felt. No ticking.',
  },
  'artifact-chess-piece': {
    front: 'The initials J.M. sit between two dark rings on the base.',
    reverse: 'The back of the king is worn smooth. A thin green band circles the wood.',
    sound: 'The wooden king settles on the bench.',
  },
};

// A short contact or rustle. The watch has no moving parts in this scene.
function handle(ctx: AudioContext, output: AudioNode, id: string, volume: number) {
  const paper = ['artifact-letter', 'artifact-drawing', 'artifact-pressed-flower'].includes(id);
  const wood = id === 'artifact-chess-piece';
  const count = id === 'artifact-drawing' ? 6 : id === 'artifact-pocket-watch' ? 1 : 2;
  const length = paper && count === 2 ? 0.36 : 0.092;
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const samples = buffer.getChannelData(0);
  let seed = 347;
  for (let i = 0; i < samples.length; i++) {
    seed = (seed * 16807) % 2147483647;
    const t = i / samples.length;
    samples[i] = (seed / 1073741824 - 1) * volume * 0.24 * Math.min(1, t * (paper ? 8 : 56)) * (1 - t) ** 2;
  }
  for (let i = 0; i < count; i++) {
    const node = ctx.createBufferSource();
    node.buffer = buffer;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value =
      (paper ? 2120 : wood ? 495 : id === 'artifact-pocket-watch' ? 805 : 3295) / (1 + i * 0.11);
    band.Q.value = paper ? 1.25 : 5;
    node.connect(band).connect(output);
    node.start(ctx.currentTime + i * (count === 6 ? 0.108 : length * 0.72));
  }
}

export default function Bench({ item, onBack }: { item: Artifact; onBack: () => void }) {
  const still = useReducedMotion();
  const sfx = useGameStore((s) => s.settings.sfxEnabled && s.settings.masterVolume > 0);
  const [side, setSide] = useState<Face>('front');
  const [clip, setClip] = useState<Action | null>(null);
  const [sound, setSound] = useState('');
  const [failed, setFailed] = useState<string>();
  const output = useRef<GainNode | null>(null);
  const bench = useRef<HTMLElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  const player = useRef<HTMLVideoElement>(null);
  const started = useRef(false);
  const study = objects[item.id];
  const box = item.id === 'artifact-music-box';
  const description = study[side];
  const image = '/fifth/bench/' + item.id.slice('artifact-'.length) + '-' + side + '.webp';

  function silence() {
    output.current?.disconnect();
    output.current = null;
  }

  useEffect(() => {
    bench.current?.focus();
    if (window.matchMedia('(max-width: 860px), (max-height: 565px)').matches)
      bench.current?.scrollIntoView({ block: 'start' });
    const off = onNarrationActivity((active) => {
      if (active) silence();
    });
    const hide = () => {
      if (document.hidden) {
        silence();
        setClip(null);
        setSound('');
      }
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      silence();
      off();
      document.removeEventListener('visibilitychange', hide);
    };
  }, []);

  function reveal() {
    if (!picture.current) return;
    const frame = picture.current.getBoundingClientRect();
    if (frame.top < 12 || frame.bottom > window.innerHeight - 12) {
      picture.current.scrollIntoView({ block: 'start' });
    }
  }

  function turn(face: Face) {
    reveal();
    started.current = false;
    silence();
    setSound('');
    setSide(face);
    setClip(face === 'open' && side === 'front' && !still ? 'lid' : null);
  }

  const listen = useCallback(() => {
    silence();
    const bus = quietEffectsBus();
    if (bus) {
      const { context, masterVolume } = bus;
      output.current = context.createGain();
      output.current.connect(context.destination);
      if (box) strike(context, 'comb', masterVolume, output.current);
      else handle(context, output.current, item.id, masterVolume);
    }
    setSound(study.sound);
  }, [box, study.sound, item.id]);

  const settle = useCallback(() => {
    if (clip === 'comb' && sfx && !started.current) listen();
    started.current = true;
    setClip(null);
  }, [clip, sfx, listen]);

  useEffect(() => {
    const movie = player.current;
    if (!movie || !clip) return;
    // A missing codec, a blocked play or a hung response leaves the complete still.
    const loading = window.setTimeout(() => {
      if (!started.current) settle();
    }, 2000);
    const stalled = window.setTimeout(settle, clip === 'lid' ? 3500 : 6500);
    return () => {
      clearTimeout(loading);
      clearTimeout(stalled);
    };
  }, [clip, settle]);

  return (
    <section
      id="curiosities-panel"
      role="tabpanel"
      aria-labelledby="curiosities-tab bench-heading"
      aria-describedby="bench-detail"
      ref={bench}
      tabIndex={0}
      className={styles.bench}
    >
      <div className={styles.name}>
        <span>Kit’s workbench</span>
        <h3 id="bench-heading">{item.name}</h3>
      </div>
      <div ref={picture} className={styles.picture}>
        <Image
          unoptimized
          width={1280}
          height={800}
          src={failed === image ? '/lamplight/keepsakes/' + item.id + '.svg' : image}
          onError={() => setFailed(image)}
          alt=""
        />
        {clip && !still && (
          <video
            ref={player}
            key={clip}
            aria-hidden="true"
            playsInline
            muted
            autoPlay
            poster={clip === 'lid' ? '/fifth/bench/locket-front.webp' : image}
            onEnded={settle}
            onPlaying={() => {
              if (clip === 'comb' && sfx && !started.current) listen();
              started.current = true;
            }}
          >
            <source src={'/fifth/bench/' + clip + '.webm'} type="video/webm" />
            <source src={'/fifth/bench/' + clip + '.mp4'} type="video/mp4" onError={settle} />
          </video>
        )}
      </div>
      <div className={styles.choices}>
        <div className={styles.actions}>
          <button type="button" onClick={() => turn('front')} aria-pressed={side === 'front'}>
            Front
          </button>
          {study.open && (
            <button type="button" onClick={() => turn('open')} aria-pressed={side === 'open'}>
              Open locket
            </button>
          )}
          <button type="button" onClick={() => turn('reverse')} aria-pressed={side === 'reverse'}>
            Reverse
          </button>
          {box ? (
            <button
              type="button"
              onClick={() => {
                turn('front');
                if (clip === 'comb') return;
                if (still) listen();
                else setClip('comb');
              }}
            >
              {clip === 'comb' ? 'Stop' : sfx ? 'Turn the key and play' : 'Turn the key · sound off'}
            </button>
          ) : (
            <button type="button" onClick={listen} disabled={!sfx}>
              {sfx ? 'Hear it' : 'Sound effects off'}
            </button>
          )}
          <button type="button" onClick={onBack}>
            Back to Curiosities <kbd>Esc</kbd>
          </button>
        </div>
        <p id="bench-detail" className={styles.detail} role="status">
          {failed === image && 'Close-up unavailable. Showing the catalog illustration. '}
          {description} {sound}
        </p>
        <p>{item.description}</p>
      </div>
    </section>
  );
}
