'use client';

import { useState, useEffect } from 'react';
import { EventBridge } from '@/game/EventBridge';
import { useGameStore } from '@/store/gameStore';
import { EXPEDITION_THEMES } from '@/game/expeditions/themes';
import { dispatchGameInputAction } from '@/game/input/gameInput';
import { getTotalFragments } from '@/utils/library';
import { pendingVaultFragment, remainingFragments } from '@/game/expeditions/recovery';
import CaptainIntercom from './CaptainIntercom';
import directory from '../../public/content/ship-directory.json';

/**
 * Top-level HUD: current area name, fragment count.
 * Non-intrusive bar at top. Semantic HTML with role="banner".
 * Shows exploration stats only during exploring phase.
 */
export default function HUD() {
  const fragmentCount = useGameStore((s) => s.library.length);
  const booksOnThisMap = useGameStore((s) => s.session.booksOnThisMap);
  const booksRemainingOnThisMap = useGameStore(remainingFragments);
  const pending = useGameStore(pendingVaultFragment);
  const exploredTiles = useGameStore((s) => s.session.exploredTiles);
  const explorableTileCount = useGameStore((s) => s.session.explorableTileCount);
  const currentMapId = useGameStore((s) => s.player.currentMapId);
  const contentReady = useGameStore((s) => s.session.contentReady);
  const vaultInfo = useGameStore((s) => s.session.vaultInfo);
  const vaultOpened = useGameStore((s) => s.session.vaultOpened);
  const discoveredClueIds = useGameStore((s) => s.session.discoveredClueIds);
  const openHowToPlay = useGameStore((s) => s.actions.openHowToPlay);
  const openInventory = useGameStore((s) => s.actions.openInventory);
  const openSettings = useGameStore((s) => s.actions.openSettings);
  const [areaName, setAreaName] = useState('Starship Alexandria - Library Deck');

  const [roomName, setRoomName] = useState(directory.rooms.archive);
  useEffect(() => EventBridge.subscribe('deck-view', ({ roomId }) => setRoomName(directory.rooms[roomId])), []);

  const isOnShip = currentMapId === 'ship' || currentMapId === 'default';
  const site = useGameStore((s) => s.session.activeThemeId);
  const hasMap = useGameStore((s) => s.session.hasAreaMap);
  const theme = site ? EXPEDITION_THEMES[site] : null;

  const clueInHand = Boolean(vaultInfo && !vaultOpened && discoveredClueIds.includes(vaultInfo.clueId));

  const discoveryPercent =
    explorableTileCount > 0 ? Math.round((exploredTiles.length / explorableTileCount) * 100) : 0;
  const totalFragments = contentReady ? getTotalFragments() : null;

  useEffect(() => {
    const onAreaEntered = ({ areaName: name }: { areaName: string }) => {
      setAreaName(name);
    };
    EventBridge.on('area-entered', onAreaEntered);
    return () => {
      EventBridge.off('area-entered', onAreaEntered);
    };
  }, []);

  return (
    <header role="banner" className="hud" data-ship={isOnShip || undefined} aria-label="Game status">
      <div className="hud__identity">
        <span className="hud__emblem" aria-hidden="true" />
        <h1 className="hud__title">{isOnShip ? 'Starship Alexandria' : theme?.title}</h1>
        <span className="hud__area" aria-label="Current area">
          {isOnShip ? (
            <>
              <span className="accessible-log">Starship Alexandria - Library Deck · </span>{roomName}
            </>
          ) : (
            areaName
          )}
        </span>
      </div>
      <div className="hud__status">
        {!isOnShip && (
          <>
            {explorableTileCount > 0 && <span className="hud__discovery">{discoveryPercent}% explored</span>}
            {(booksOnThisMap > 0 || pending !== null) && (
              <span className="hud__local">{booksRemainingOnThisMap} left here</span>
            )}
          </>
        )}
        <span className="hud__fragments">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            aria-hidden="true"
          >
            <path d="M3 2h13v20H3zM7 2v20M16 4l4-1 3 17-4 1zM3 7h13M3 17h13" />
          </svg>
          <strong>
            {fragmentCount} / {totalFragments ?? '…'}
          </strong>{' '}
          <span>collected</span>
        </span>
      </div>
      {/* Keep a stable element for the camera's safe-area observer, even at
          zoom levels where the running totals no longer fit the masthead. */}
      <span className="hud__objective" hidden={isOnShip || !clueInHand}>
        {!isOnShip && clueInHand && vaultInfo && <>Clue in hand · {vaultInfo.roomName}</>}
      </span>
      <nav className="hud__utilities" aria-label="Game utilities">
        {!isOnShip && (
          <button
            type="button"
            className="hud__map"
            data-found={hasMap}
            onClick={() => {
              document.getElementById('game-controls')?.focus({ preventScroll: true });
              dispatchGameInputAction('openMap');
            }}
          >
            {hasMap ? 'Area map' : 'Find map'} <kbd aria-hidden="true">M</kbd>
          </button>
        )}
        {isOnShip && (
          <button
            type="button"
            aria-label="Ship directory"
            aria-haspopup="dialog"
            aria-keyshortcuts="M"
            onClick={(event) => {
              event.currentTarget.focus({ preventScroll: true });
              dispatchGameInputAction('openDirectory');
            }}
          >
            Ship directory <kbd aria-hidden="true">M</kbd>
          </button>
        )}
        {isOnShip && (
          <button
            type="button"
            aria-keyshortcuts="I"
            aria-haspopup="dialog"
            onClick={(event) => {
              // WebKit does not focus a button on click. Give the dialog its return target.
              event.currentTarget.focus({ preventScroll: true });
              openInventory();
            }}
          >
            Inventory <kbd aria-hidden="true">I</kbd>
          </button>
        )}
        <button type="button" onClick={openHowToPlay}>
          How to Play <kbd aria-hidden="true">?</kbd>
        </button>
        <button type="button" onClick={openSettings}>
          Options <kbd aria-hidden="true">O</kbd>
        </button>
      </nav>
      <CaptainIntercom />
    </header>
  );
}
