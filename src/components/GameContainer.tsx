'use client';

import { useEffect, useState } from 'react';
import type { GraphicsControl } from '@/game/viewport';
import { PhaserGame } from './PhaserGame';
import { EventBridge, type EventBridgeEvents } from '@/game/EventBridge';
import { visit } from '@/analytics/browser';
import { handleKeyboardInput, transitionGuard } from '@/game/input/gameInput';
import type { GameInputAction } from '@/game/input/InputActionRouter';
import { useGameStore } from '@/store/gameStore';
import { getFragmentById, getBookCatalogSync } from '@/data/books';
import { getNPCById, marthaBookHint } from '@/data/npcs';
import type { DialogueLine } from '@/types/store';
import {
  keepsakeLine,
  lastNote,
  mapMessage,
  pendingExcerpt,
  recoveredExcerpt,
  vaultLines,
  victoryDialogue,
} from '@/content/storyVoice';
import { getAllArtifacts } from '@/data/artifacts';
import { nextKeepsake } from '@/game/lamplight/keepsakes';
import { getJournalById } from '@/data/journalEntries';
import { getGameloopCacheSync } from '@/utils/contentLoaderSync';
import { unlockInteractions } from '@/game/systems/Interaction';
import HUD from './HUD';
import ShipUtilities from './ShipUtilities';
import AccessibleLog from './AccessibleLog';
import LibraryShelf, { ArchiveModal } from './LibraryShelf';
import MapOverlay from './MapOverlay';
import {
  getTransporterDialogue as getTransporterDialogueFromContent,
  loadDialogue,
  getVaultByThemeSync,
} from '@/utils/contentLoader';
import DialogueBox from './DialogueBox';
import BookDetail from './BookDetail';
import InteractionPrompt from './InteractionPrompt';
import HintBar from './HintBar';
import DebugPanel from './DebugPanel';
import SaveNotice from './SaveNotice';
import LaunchGate from './LaunchGate';
import MissionPicker from './MissionPicker';
import HowToPlayModal from './HowToPlayModal';
import SettingsModal from './SettingsModal';
import InventoryModal from './InventoryModal';
import { getTotalFragments } from '@/utils/library';
import { statusAnnouncement } from '@/game/audio/navigationNarration';
import { pendingVaultFragment, recoveryEvent, remainingFragments } from '@/game/expeditions/recovery';
import type { BookFragment } from '@/types/books';

function recoverFragment(fragment: BookFragment): void {
  const state = useGameStore.getState();
  const event = recoveryEvent(state, fragment);
  state.actions.collectFragment(fragment);
  if (event) EventBridge.emit('book-found', event);
}

function handleHudSummaryAction(): void {
  const state = useGameStore.getState();
  const { exploredTiles, explorableTileCount, vaultOpened } = state.session;
  const summary = statusAnnouncement({
    remaining: remainingFragments(state),
    pending: pendingVaultFragment(state) ? (vaultOpened ? 'waiting' : 'inside') : null,
    recovered: state.library.length,
    total: getTotalFragments(),
    percent: explorableTileCount > 0 ? Math.round((exploredTiles.length / explorableTileCount) * 100) : 0,
  });
  state.actions.openDialogue([summary]);
}

/**
 * Mounts Phaser canvas + UI overlays.
 * Subscribes to EventBridge; wires interaction-triggered → collectFragment (books) or dialogue (npc/journal/transporter).
 */
export default function GameContainer() {
  const [graphics, setGraphics] = useState<GraphicsControl>();
  const launchGateOpen = useGameStore((state) => state.session.launchGateOpen);
  const motionPreference = useGameStore((state) => state.settings.motionPreference);
  const gamePhase = useGameStore((state) => state.session.gamePhase);
  const activeUtility = useGameStore((state) => state.session.activeUtility);
  const [{ active: transporting, waitingForDeck }, setTransport] =
    useState<EventBridgeEvents['transport']>({ active: false });
  useEffect(() => EventBridge.subscribe('transport', setTransport), []);
  const modalOpen =
    activeUtility !== null ||
    gamePhase === 'mission-select' ||
    gamePhase === 'dialogue' ||
    gamePhase === 'reading' ||
    gamePhase === 'viewing-map';

  useEffect(() => {
    const off = [
      EventBridge.subscribe('location-card', () => visit.landed(useGameStore.getState().session.activeThemeId)),
      EventBridge.subscribe('book-found', () => {
        // book-found only follows a successful new pickup, including a claimed vault excerpt.
        const { library, session } = useGameStore.getState();
        if (library.length === 1) visit.recovered(session.activeThemeId);
      }),
      EventBridge.subscribe('productive-return', visit.returned),
      EventBridge.subscribe('haven-petted', visit.petted),
    ];
    return () => off.forEach((unsubscribe) => unsubscribe());
  }, []);

  useEffect(() => {
    if (launchGateOpen || modalOpen || transporting || gamePhase !== 'ship') return;
    const controls = document.getElementById('game-controls');
    let frame: number | undefined;
    const check = () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      const { session } = useGameStore.getState();
      if (session.launchGateOpen || session.gamePhase !== 'ship' || session.activeUtility) return;
      if (!session.contentReady || !transitionGuard.canAcceptAction()) {
        frame = requestAnimationFrame(check);
      } else if (controls && !controls.inert && document.activeElement === controls) {
        visit.playable();
      }
    };
    controls?.addEventListener('focus', check);
    // Modal cleanup may already have focused the deck. An immediate Enter
    // can open the picker before the next frame, hiding this first handoff.
    check();
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame);
      controls?.removeEventListener('focus', check);
    };
  }, [launchGateOpen, gamePhase, modalOpen, transporting]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyboardInput);
    return () => window.removeEventListener('keydown', handleKeyboardInput);
  }, []);

  useEffect(() => {
    const onInputAction = ({ action }: { action: GameInputAction }) => {
      if (action === 'hudSummary') {
        handleHudSummaryAction();
      }
    };
    EventBridge.on('input-action', onInputAction);
    return () => {
      EventBridge.off('input-action', onInputAction);
    };
  }, []);

  useEffect(() => {
    const onInteractionTriggered = async (payload?: { type?: string; id?: string }) => {
      try {
        const { type, id } = payload ?? {};
        if (!type) {
          unlockInteractions();
          return;
        }

        if (type === 'book' && id) {
          const fragment = await getFragmentById(id);
          if (fragment) {
            recoverFragment(fragment);
            // Delay consumed event to ensure React has rendered
            setTimeout(() => {
              EventBridge.emit('interactive-consumed', { type: 'book', id });
            }, 100);
          } else {
            unlockInteractions();
          }
        } else if (type === 'npc' && id) {
          const npc = await getNPCById(id);
          if (npc) {
            const discovered = useGameStore.getState().exploration.discoveredNPCs.includes(id);
            const session = useGameStore.getState().session;
            const clueInHand = Boolean(
              session.vaultInfo &&
              !session.vaultOpened &&
              session.discoveredClueIds.includes(session.vaultInfo.clueId),
            );
            let lines: DialogueLine[];
            if (session.vaultOpened) {
              // Meeting the keeper at an already-open vault should still
              // introduce them, without sending us back to look for its clue.
              lines = discovered ? npc.postVault : [...npc.firstMeet.slice(0, 1), ...npc.postVault];
            } else if (discovered && clueInHand && npc.returnWithClue.length > 0) {
              lines = npc.returnWithClue;
            } else {
              // Introductions come first, even with a clue in hand.
              lines = discovered ? npc.return : npc.firstMeet;
              if (npc.id === 'martha') {
                const { marthaHint } = await loadDialogue();
                lines = [...lines, marthaBookHint(session.roomsWithBooksOnMap, marthaHint)];
              }
            }
            lines = substituteDialogueTemplates(lines, session.npcRoomsOnMap);
            useGameStore.getState().actions.discoverNPC(id);
            const survivor = { id: npc.id, name: npc.name, role: npc.role };
            useGameStore.getState().actions.openDialogue(lines.map((line, index) => ({
              ...line,
              survivor,
              illustration: id === 'nell'
                ? !discovered && !session.vaultOpened && index < 3 ? 'count' : 'school'
                : line.voiceLineId === 'npc.lucien.post-vault.1'
                  ? 'invitation' : undefined,
            })));
          } else {
            unlockInteractions();
          }
        } else if (type === 'journal' && id) {
          const state = useGameStore.getState();
          const vaultInfo = state.session.vaultInfo;
          // Clues are namespaced to this generated vault and never persisted.
          if (vaultInfo && id === vaultInfo.clueId) {
            const vault = state.session.activeThemeId
              ? getVaultByThemeSync(state.session.activeThemeId)
              : undefined;
            if (!vault || vault.id !== vaultInfo.contentId || vault.clue.id !== vaultInfo.clueContentId) {
              unlockInteractions();
              return;
            }
            state.actions.discoverVaultClue(vaultInfo.clueId);
            const clues = vaultLines(vault, 'clue', vaultInfo.code);
            state.actions.openDialogue(
              vault.id === 'vault-theatre-prompt-box'
                ? clues.map((line) => ({ ...line, illustration: 'score' }))
                : clues,
            );
            setTimeout(() => {
              EventBridge.emit('interactive-consumed', { type: 'journal', id });
            }, 100);
          } else {
            const journal = await getJournalById(id);
            if (journal) {
              useGameStore.getState().actions.readJournal(id);
              useGameStore.getState().actions.openDialogue(id === 'journal-harbor-lens'
                ? journal.lines.map((line) => ({ ...line, illustration: 'school' }))
                : journal.lines);
              setTimeout(() => {
                EventBridge.emit('interactive-consumed', { type: 'journal', id });
              }, 100);
            } else {
              unlockInteractions();
            }
          }
        } else if (type === 'transporter') {
          const state = useGameStore.getState();
          const newFragmentsThisTrip = state.library.length - state.session.fragmentsAtExpeditionStart;
          const fragmentsRemaining = remainingFragments(state);

          const lines = await getTransporterDialogueFromContent(newFragmentsThisTrip, fragmentsRemaining);
          useGameStore.getState().actions.openDialogue(lines);
        } else if (type === 'map' && id) {
          useGameStore.getState().actions.collectMap();
          useGameStore.getState().actions.openDialogue([mapMessage('found')]);
          setTimeout(() => {
            EventBridge.emit('interactive-consumed', { type: 'map', id });
          }, 100);
        } else if (type === 'vault') {
          const state = useGameStore.getState();
          const vaultInfo = state.session.vaultInfo;
          const vault = state.session.activeThemeId
            ? getVaultByThemeSync(state.session.activeThemeId)
            : undefined;
          const hasReadHint = vaultInfo ? state.actions.hasDiscoveredVaultClue(vaultInfo.clueId) : false;
          const vaultOpened = state.session.vaultOpened;

          const showCase = (lines: DialogueLine[]) => state.actions.openDialogue(
            vault?.id === 'vault-observatory-plate-case'
              ? lines.map((line) => ({ ...line, illustration: 'plate' }))
              : lines,
          );

          if (!vaultInfo || !vault || vaultInfo.vaultId !== id || vault.id !== vaultInfo.contentId) {
            unlockInteractions();
          } else if (vaultOpened) {
            const pendingFragmentId = pendingVaultFragment(state);
            if (pendingFragmentId) {
              const pendingFragment = await getFragmentById(pendingFragmentId);
              const pendingBook = pendingFragment
                ? getBookCatalogSync().find((item) => item.id === pendingFragment.bookId)
                : undefined;
              showCase([pendingExcerpt(pendingFragmentId, pendingBook)]);
            } else {
              showCase(vaultLines(vault, 'opened', vaultInfo.code));
            }
          } else if (hasReadHint) {
            state.actions.openVault();
            const keepsake = state.session.activeThemeId
              ? nextKeepsake(
                  state.session.activeThemeId,
                  getAllArtifacts(),
                  state.exploration.collectedArtifacts,
                )
              : null;
            if (keepsake) state.actions.collectArtifact(keepsake.id);
            EventBridge.emit('vault-opened', { vaultId: vaultInfo.vaultId });
            const opening = vaultLines(vault, 'opening', vaultInfo.code);
            if (keepsake) opening.push(keepsakeLine(keepsake));

            if (vaultInfo.reward.kind === 'fragment') {
              const fragment = await getFragmentById(vaultInfo.reward.fragmentId);
              if (!fragment) {
                showCase(opening);
                return;
              }
              const book = getBookCatalogSync().find((item) => item.id === fragment.bookId);
              showCase([...opening, recoveredExcerpt(fragment, book)]);
            } else {
              state.actions.readJournal(vaultInfo.reward.loreJournalId ?? `lore-${vaultInfo.contentId}`);
              showCase([...opening, lastNote(vault)]);
            }
          } else {
            EventBridge.emit('vault-locked', { vaultId: vaultInfo.vaultId });
            state.actions.openDialogue(vaultLines(vault, 'locked', vaultInfo.code));
          }
        } else {
          const lines = getDialogueForInteraction(type, id);
          if (lines.length > 0) {
            useGameStore.getState().actions.openDialogue(lines);
          } else {
            unlockInteractions();
          }
        }
      } catch (error) {
        console.error('Failed to handle interaction', error);
        unlockInteractions();
      }
    };
    EventBridge.on('interaction-triggered', onInteractionTriggered);
    return () => {
      EventBridge.off('interaction-triggered', onInteractionTriggered);
    };
  }, []);

  // Handle dialogue choices (for transporter confirmation)
  useEffect(() => {
    const onDialogueChoice = async ({ action }: { action: string }) => {
      if (action === 'beam-up') {
        EventBridge.emit('beam-up-confirmed');
      } else if (action.startsWith('vault-reward-fragment:')) {
        const fragmentId = action.slice('vault-reward-fragment:'.length);
        const fragment = await getFragmentById(fragmentId);
        if (fragment) recoverFragment(fragment);
      } else if (action.startsWith('epilogue-reading:')) {
        // The completed library ends where it began: on the words themselves.
        const fragmentId = action.slice('epilogue-reading:'.length);
        const fragment = await getFragmentById(fragmentId);
        if (fragment) useGameStore.getState().actions.openLibraryBook(fragment);
      }
      // 'stay' and 'cancel' just close dialogue (already handled)
    };
    EventBridge.on('dialogue-choice', onDialogueChoice);
    return () => {
      EventBridge.off('dialogue-choice', onDialogueChoice);
    };
  }, []);

  // Handle victory message when all fragments collected
  useEffect(() => {
    const onShowVictory = () => {
      const gameloop = getGameloopCacheSync();
      useGameStore.getState().actions.openDialogue(victoryDialogue(gameloop));
    };
    EventBridge.on('show-victory', onShowVictory);
    return () => {
      EventBridge.off('show-victory', onShowVictory);
    };
  }, []);

  return (
    <div className="game-container" data-motion={motionPreference}>
      <div
        id="game-controls"
        className="game-shell"
        tabIndex={launchGateOpen ? -1 : 0}
        aria-label={`Game controls. ${gamePhase === 'ship' ? 'Press Enter for a new expedition. ' : ''}Use arrow keys or W A S D to move, E to interact, L for the ship library, K for Kit, F for Felix, ${gamePhase === 'ship' ? 'M for the ship directory, I for inventory' : 'M for the map, I for status'}, O for Options, and question mark for How to Play.`}
        inert={launchGateOpen}
      >
        <div
          className="game-world"
          data-transport={transporting}
          inert={modalOpen || transporting}
          aria-hidden={modalOpen || undefined}
        >
          <PhaserGame onGraphics={setGraphics} />
          <HUD />
          <AccessibleLog />
          <LibraryShelf transporting={transporting} />
          <div className="surface-controls">
            <InteractionPrompt />
            <HintBar />
          </div>
          {process.env.NODE_ENV === 'development' && <DebugPanel />}
        </div>
        <div role="status" className="transport-status">
          {waitingForDeck && 'Returning to the Archive…'}
        </div>
        <ShipUtilities />
        <ArchiveModal />
        <MissionPicker />
        <MapOverlay />
        <DialogueBox />
        <BookDetail />
        <HowToPlayModal />
        <SettingsModal graphics={graphics} />
        <InventoryModal />
      </div>
      <LaunchGate graphics={graphics} />
      <SaveNotice />
    </div>
  );
}

function getDialogueForInteraction(type: string, _id?: string): { text: string }[] {
  switch (type) {
    default:
      return [];
  }
}

/**
 * Substitute template placeholders in dialogue lines.
 * Supports: {{martha_room}}, {{eli_room}}, {{cora_room}} etc.
 * Falls back to generic text if NPC not on this map.
 */
function substituteDialogueTemplates(
  lines: DialogueLine[],
  npcRooms: Record<string, string>,
): DialogueLine[] {
  return lines.map((line) => {
    let text = line.text;
    // Replace {{npcname_room}} with actual room name
    text = text.replace(/\{\{(\w+)_room\}\}/g, (match, npcId) => {
      const room = npcRooms[npcId];
      if (room) {
        return room;
      }
      // NPC not on this map - use generic fallback
      return 'ruins somewhere';
    });
    return { ...line, text };
  });
}
