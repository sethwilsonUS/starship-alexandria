'use client';

import { useState, useEffect, useRef } from 'react';
import { EventBridge, type EventBridgeEvents } from '@/game/EventBridge';
import { prompts } from '@/game/audio/navigationScript.mjs';
import { getBookCatalogSync } from '@/data/books';
import type { Book, FragmentDef } from '@/types/books';
import { useGameStore } from '@/store/gameStore';
import { roomDetail } from '@/game/lamplight/shipCrew';
import directory from '../../public/content/ship-directory.json';
import { getJournalCacheSync } from '@/utils/contentLoaderSync';

const DEBUG_VISIBLE =
  process.env.NODE_ENV === 'development' &&
  typeof window !== 'undefined' &&
  (window.location.search.includes('debug-log') || window.location.search.includes('debug'));

export function formatLocationCardEntry({ title, kicker }: { title: string; kicker: string }): string {
  return `Arrived at ${title}. ${kicker}`;
}

/**
 * ARIA live region for game events.
 * Visually hidden but available to screen readers.
 * Every important game event gets a text log entry.
 * Add ?debug to the URL to show the log on screen for testing.
 */
export default function AccessibleLog() {
  const [entries, setEntries] = useState<{ id: number; text: string }[]>([]);
  const nextId = useRef(0);

  useEffect(() => {
    const onBoard = () => {
      const { lastShipStop } = useGameStore.getState();
      addEntry(lastShipStop ? directory.stops[lastShipStop] : directory.save.center);
    };
    const onArrival = ({ roomId, resume, station }: EventBridgeEvents['ship-stop-reached']) => {
      if (!roomId || resume) return;
      // The station prompt announces the actions, including with audio off.
      // Give the same room orientation as the narrated arrival.
      const detail = roomDetail(roomId, useGameStore.getState().inventory.thimble);
      addEntry([directory.stops[station] + '.', directory.descriptions[roomId], detail?.text].filter(Boolean).join(' '));
    };
    const onPet = () => addEntry(prompts.petted);
    const onPlayerMoved = ({ x, y }: { x: number; y: number }) => {
      addEntry(`Moved to position ${x}, ${y}`);
    };
    const onAreaEntered = ({ areaName }: { areaName: string }) => {
      addEntry(`You entered ${areaName}`);
    };
    const onInventory = ({ text }: EventBridgeEvents['room-inventory']) => addEntry(text);
    const onAreaDiscovered = ({ areaName }: { areaName: string }) => {
      addEntry(`Discovered ${areaName}`);
    };
    const onLocationCard = (payload: { title: string; kicker: string }) => {
      addEntry(formatLocationCardEntry(payload));
    };
    let lastFacingId: string | null = null;
    const onInteractionAvailable = (payload?: {
      type?: string;
      label?: string;
    }) => {
      const { type, label } = payload ?? {};
      const id = type ? `${type}-${label ?? ''}` : '';
      if (id && id !== lastFacingId) {
        lastFacingId = id;
        addEntry(
          type === 'pet' ? prompts.pet : label ? `${label} nearby. Press E to interact.` : `${type} nearby`
        );
      } else if (!id) {
        lastFacingId = null;
      }
    };
    const onInteractionTriggered = (payload?: {
      type?: string;
      id?: string;
    }) => {
      const { type, id } = payload ?? {};
      if (!type) return;
      if (type === 'book') return; // book-found handles it
      if (type === 'journal' && id) {
        try {
          const journals = getJournalCacheSync();
          const journal = journals.find((j) => j.id === id);
          addEntry(journal ? `Read: ${journal.title}` : 'Read a journal entry');
        } catch {
          addEntry('Read a journal entry');
        }
        return;
      }
      const labels: Record<string, string> = {
        transporter: "You activated the transporter pad",
        npc: "You spoke to an NPC",
      };
      addEntry(labels[type] ?? `Interacted with ${type}`);
    };
    const onBookFound = ({ fragmentId, areaComplete }: EventBridgeEvents['book-found']) => {
      const completion = areaComplete ? '. All fragments recovered in this area.' : '';
      try {
        const books = getBookCatalogSync();
        let frag: FragmentDef | undefined;
        for (const book of books) {
          frag = book.fragments.find((f: FragmentDef) => f.id === fragmentId);
          if (frag) break;
        }
        addEntry((frag ? `Recovered: ${frag.label}` : 'Recovered a book fragment') + completion);
      } catch {
        addEntry('Recovered a book fragment' + completion);
      }
    };

    function addEntry(text: string) {
      // Keep retained nodes stable so another footstep doesn't reread the room.
      const entry = { id: nextId.current++, text };
      setEntries((prev) => [...prev.slice(-4), entry]);
    }

    EventBridge.on('launch-accepted', onBoard);
    EventBridge.on('ship-stop-reached', onArrival);
    EventBridge.on('haven-petted', onPet);
    EventBridge.on('player-moved', onPlayerMoved);
    EventBridge.on('area-entered', onAreaEntered);
    EventBridge.on('room-inventory', onInventory);
    EventBridge.on('area-discovered', onAreaDiscovered);
    EventBridge.on('location-card', onLocationCard);
    EventBridge.on('interaction-available', onInteractionAvailable);
    EventBridge.on('interaction-triggered', onInteractionTriggered);
    EventBridge.on('book-found', onBookFound);

    return () => {
      EventBridge.off('launch-accepted', onBoard);
      EventBridge.off('ship-stop-reached', onArrival);
      EventBridge.off('haven-petted', onPet);
      EventBridge.off('player-moved', onPlayerMoved);
      EventBridge.off('area-entered', onAreaEntered);
      EventBridge.off('room-inventory', onInventory);
      EventBridge.off('area-discovered', onAreaDiscovered);
      EventBridge.off('location-card', onLocationCard);
      EventBridge.off('interaction-available', onInteractionAvailable);
      EventBridge.off('interaction-triggered', onInteractionTriggered);
      EventBridge.off('book-found', onBookFound);
    };
  }, []);

  return (
    <div
      className={`accessible-log${DEBUG_VISIBLE ? ' accessible-log--visible' : ''}`}
      aria-live="polite"
      aria-atomic="false"
      aria-label="Game event log"
      role="log"
    >
      {entries.map(({ id, text }) => (
        <p key={id} className="accessible-log__entry">
          {text}
        </p>
      ))}
    </div>
  );
}
