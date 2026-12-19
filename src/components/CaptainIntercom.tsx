'use client';

import { useEffect, useState } from 'react';
import { EventBridge } from '@/game/EventBridge';
import { createIntercom, intercomMode } from '@/game/audio/intercom';
import { useGameStore } from '@/store/gameStore';
import styles from './CaptainIntercom.module.css';

export default function CaptainIntercom() {
  const [text, setText] = useState('');

  useEffect(() => {
    const setMode = createIntercom(setText);
    let transporting = false;
    let onBridge = false;
    const update = () => {
      const focused = !document.hidden && document.hasFocus();
      setMode(intercomMode(useGameStore.getState(), focused, transporting, onBridge));
    };
    const offRoom = EventBridge.subscribe('deck-view', ({ roomId }) => {
      onBridge = roomId === 'bridge';
      update();
    });
    const offTransport = EventBridge.subscribe('transport', ({ active }) => {
      transporting = active;
      update();
    });
    const unsubscribe = useGameStore.subscribe(update);
    window.addEventListener('focus', update);
    window.addEventListener('blur', update);
    document.addEventListener('visibilitychange', update);
    update();
    return () => {
      unsubscribe();
      offTransport();
      offRoom();
      window.removeEventListener('focus', update);
      window.removeEventListener('blur', update);
      document.removeEventListener('visibilitychange', update);
      setMode('away');
    };
  }, []);

  return (
    <div className={styles.intercom} role="status" aria-live="polite" aria-atomic="true">
      {text && (
        <div className={styles.caption}>
          <strong>
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" fill="none"
              stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M3 9v4M7 5v12M11 2v18M15 7v8M19 9v4" />
            </svg>
            Captain Venn
          </strong>{' '}
          {text}
        </div>
      )}
    </div>
  );
}
