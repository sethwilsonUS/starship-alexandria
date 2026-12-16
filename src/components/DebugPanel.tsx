'use client';

import { useState } from 'react';
import { useGameStore } from '@/store/gameStore';
import { EventBridge } from '@/game/EventBridge';
import { getBookCatalogSync, toBookFragment } from '@/data/books';
import type { Book } from '@/types/books';

/**
 * Debug panel for development/testing.
 * Add ?debug to the URL to show the panel.
 */
export default function DebugPanel() {
  const [isVisible] = useState(() =>
    process.env.NODE_ENV === 'development' && typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('debug')
  );
  const collectMap = useGameStore((s) => s.actions.collectMap);
  const collectFragment = useGameStore((s) => s.actions.collectFragment);
  const setTTSEnabled = useGameStore((s) => s.actions.setTTSEnabled);
  const library = useGameStore((s) => s.library);
  const exploration = useGameStore((s) => s.exploration);
  const hasAreaMap = useGameStore((s) => s.session.hasAreaMap);
  const gamePhase = useGameStore((s) => s.session.gamePhase);
  const ttsEnabled = useGameStore((s) => s.settings.narrationEnabled);

  if (!isVisible) return null;

  const handleGetMap = () => {
    if (hasAreaMap) return;
    collectMap();
    EventBridge.emit('interactive-consumed', { type: 'map', id: 'area-map' });
  };

  const handleGetAllFragments = () => {
    try {
      const catalog = getBookCatalogSync();
      const collectedIds = new Set(library.map(f => f.id));
      
      // Collect all fragments not already in library
      catalog.forEach((book: Book) => {
        book.fragments.forEach((fragDef) => {
          if (!collectedIds.has(fragDef.id)) {
            collectFragment(toBookFragment(fragDef));
          }
        });
      });
      
      // Despawn all books on the current map
      EventBridge.emit('debug-despawn-all-books');
    } catch (e) {
      console.error('Failed to get all fragments:', e);
    }
  };

  return (
    <aside
      className="debug-panel"
      style={{
        position: 'fixed',
        bottom: '1rem',
        right: '1rem',
        background: 'rgba(0, 0, 0, 0.9)',
        border: '2px solid #ff6b6b',
        borderRadius: '8px',
        padding: '1rem',
        zIndex: 9999,
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#fff',
        maxWidth: '300px',
      }}
    >
      <h3 style={{ margin: '0 0 0.5rem', color: '#ff6b6b' }}>Debug Panel</h3>
      <p style={{ margin: '0.25rem 0', color: '#aaa' }}>
        Library: {library.length} fragments
      </p>
      <p style={{ margin: '0.25rem 0', color: '#aaa' }}>
        NPCs met: {exploration.discoveredNPCs.length}
      </p>
      <p style={{ margin: '0.25rem 0', color: '#aaa' }}>
        Journals: {exploration.readJournals.length}
      </p>
      <p style={{ margin: '0.25rem 0', color: '#aaa' }}>
        TTS: {ttsEnabled ? 'ON' : 'OFF'}
      </p>
      <div style={{ marginTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <button
          onClick={() => setTTSEnabled(!ttsEnabled)}
          style={{
            background: ttsEnabled ? '#5cb85c' : '#666',
            color: '#fff',
            border: 'none',
            borderRadius: '4px',
            padding: '0.5rem',
            cursor: 'pointer',
            fontWeight: 'bold',
          }}
        >
          {ttsEnabled ? '🔊 TTS On' : '🔇 TTS Off'}
        </button>
        {gamePhase === 'exploring' && (
          <>
            <button
              onClick={handleGetMap}
              disabled={hasAreaMap}
              style={{
                background: hasAreaMap ? '#333' : '#00ced1',
                color: hasAreaMap ? '#666' : '#000',
                border: 'none',
                borderRadius: '4px',
                padding: '0.5rem',
                cursor: hasAreaMap ? 'not-allowed' : 'pointer',
                fontWeight: 'bold',
              }}
            >
              {hasAreaMap ? 'Map Collected' : 'Get Map'}
            </button>
            <button
              onClick={handleGetAllFragments}
              style={{
                background: '#ffd700',
                color: '#000',
                border: 'none',
                borderRadius: '4px',
                padding: '0.5rem',
                cursor: 'pointer',
                fontWeight: 'bold',
              }}
            >
              ✨ Get All Fragments
            </button>
          </>
        )}
      </div>
      <p style={{ margin: '0.5rem 0 0', color: '#666', fontSize: '10px' }}>
        Remove ?debug from URL to hide
      </p>
    </aside>
  );
}
