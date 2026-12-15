import Image from 'next/image';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { bookplate } from '@/game/lamplight/bookplates';
import styles from './BookDetail.module.css';

const descriptions: Partial<Record<string, string>> = {
  dickinson: 'A bird grips the branch against a gust, then lifts its head to sing.',
  'secret-garden': 'The robin flies up. The rusty ring of a key shows through the soil.',
  willows: 'A boat slips under the willows. Its wake ripples on after it has gone.',
};

export default function ReaderCover({
  id, still, children,
}: { id?: string; still: boolean; children: ReactNode }) {
  const description = id && descriptions[id];
  const original = bookplate(id);
  const [{ mode, take }, setPlayback] = useState({ mode: still, take: 0 });
  const image = useRef<HTMLImageElement>(null);

  // Reset the picture alone on a motion change so the button retains focus.
  if (mode !== still) setPlayback({ mode: still, take: 0 });

  useEffect(() => {
    if (!description || (still && !take)) return;
    const target = image.current;
    if (!target) return;
    // A fresh local image clock for every play. WebKit otherwise reuses the
    // final frame of the SVG even when the image element has been replaced.
    const request = new AbortController();
    let url: string | undefined;
    void fetch('/fifth/reader/' + id + '.svg', { signal: request.signal, cache: 'force-cache' })
      .then(async response => {
        if (!response.ok) return;
        const illustration = await response.blob();
        if (request.signal.aborted) return;
        url = URL.createObjectURL(illustration);
        target.src = url;
      })
      .catch(() => { /* The original, still bookplate is already in place. */ });
    return () => {
      request.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, still, take, description]);

  return (
    <header className={styles.cover} data-performance={description ? id : undefined}>
      <Image
        key={String(still)}
        ref={image}
        priority
        unoptimized
        width={320}
        height={400}
        alt=""
        src={original}
        onError={({ currentTarget }) => {
          if (currentTarget.src.startsWith('blob:')) currentTarget.src = original;
        }}
      />
      <div>
        {children}
        {description && (
          <div className={styles.performance}>
            <p id="illustration-description">{description}</p>
            <button
              type="button"
              aria-describedby="illustration-description"
              onClick={() => setPlayback({ mode: still, take: take + 1 })}
            >
              {still && !take ? 'Play illustration' : 'Replay illustration'}
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
