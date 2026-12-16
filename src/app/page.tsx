'use client';

import { useEffect, useState, type ComponentType } from 'react';
import { visit } from '@/analytics/browser';
import PhonePreview from '@/components/PhonePreview';
import styles from './page.module.css';

type View = 'loading' | 'preview' | 'failed' | ComponentType;

export default function Home() {
  const [view, setView] = useState<View>('loading');

  useEffect(() => {
    // Decide once. Attaching a mouse, zooming or rotating must never unmount play.
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      if (matchMedia('(pointer: coarse) and (hover: none)').matches && !matchMedia('(any-pointer: fine)').matches) {
        setView('preview');
      } else {
        requestGame('direct');
      }
    });
    return () => { active = false; };
  }, []);

  function requestGame(path: 'direct' | 'phone_continue') {
    visit.load(path);
    setView('loading');
    void import('@/components/GameContainer').then(
      ({ default: Game }) => setView(() => Game),
      () => {
        setView('failed');
        visit.loadFailed();
      },
    );
  }

  const Game = typeof view === 'function' ? view : null;
  return (
    <>
      {Game && <a className="skip-link" href="#game-controls">Skip to game controls</a>}
      <main id="main-content" style={{ minHeight: '100vh' }}>
        {view === 'loading' && (
          <div className={styles.loading} role="status">Opening Starship Alexandria…</div>
        )}
        {view === 'failed' && (
          <div className={styles.loading}>
            <p role="alert">The game couldn’t load. Check your connection and try again.</p>
            <button type="button" onClick={() => window.location.reload()}>Retry loading</button>
          </div>
        )}
        {view === 'preview' && <PhonePreview onContinue={() => requestGame('phone_continue')} />}
        {Game && <Game />}
      </main>
    </>
  );
}
