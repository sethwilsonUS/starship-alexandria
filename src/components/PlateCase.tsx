import Image from 'next/image';
import { useState } from 'react';
import styles from './Exhibit.module.css';

export default function PlateCase({ onClose, still }: { onClose: () => void; still: boolean }) {
  const [view, setView] = useState<'grain' | 'whole' | 'ship'>(still ? 'whole' : 'grain');
  return (
    <section aria-labelledby="plate-title" className={styles.exhibit}>
      <h2 id="plate-title">The winter reading room</h2>
      <div className={styles.case}>
        <div className={styles.paper}>
          <div className={styles.crop}>
            <div className={styles.negative} data-view={view} data-still={still}>
              <Image unoptimized width={1600} height={1600} src="/fifth/plate.webp" alt="" />
              <Image unoptimized width={600} height={225} src="/fifth/transit.webp" alt="" />
            </div>
          </div>
        </div>
        <div className={styles.slip} aria-hidden="true">
          <span>Winter<br />Reading Room</span>
          <svg role="presentation" viewBox="0 0 180 72" fill="none" stroke="currentColor"
            strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M36 28C49 0 22 9 13 33S28 58 36 28C24 44 29 44 42 34Q36 61 56 30Q55 42 65 37C82 26 62 25 61 42Q60 53 78 37L81 30L79 43Q90 24 92 34L89 39Q93 40 100 34C86 51 104 54 111 29C107 16 93 49 104 43Q116 39 128 9Q119 15 111 41Q111 48 121 39L126 31Q116 53 135 36L139 30Q125 59 151 36C167 22 146 29 146 42Q147 50 166 37M17 60Q89 48 154 55" />
          </svg>
          <span>Circulation</span>
        </div>
      </div>
      <p id="exhibit-description" role="status">
        {view === 'grain' ? 'A field of silver grain. The paper seems to go on forever.' :
          view === 'whole' ? 'The whole moon fits on the paper. Just above its centre, a tiny ship crosses the light. The creased overdue notice is in Yuna’s sister’s hand.' :
          'Alexandria in silhouette. The edge of each dome is sharp. Yuna’s sister was aboard.'}
      </p>
      <div className={styles.buttons}>
        <button onClick={() => setView('whole')} aria-pressed={view === 'whole'}>Whole plate</button>
        <button onClick={() => setView('grain')} aria-pressed={view === 'grain'}>Silver grain</button>
        <button onClick={() => setView('ship')} aria-pressed={view === 'ship'}>Enlarge ship</button>
        <button onClick={onClose}>Back to case <kbd>Esc</kbd></button>
      </div>
    </section>
  );
}
