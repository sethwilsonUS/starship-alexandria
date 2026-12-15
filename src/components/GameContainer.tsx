'use client';

import { useEffect, useState } from 'react';
import { PhaserGame } from './PhaserGame';
import { EventBridge, type EventBridgeEvents } from '@/game/EventBridge';
import { handleKeyboardInput } from '@/game/input/gameInput';
import type { GameInputAction } from '@/game/input/InputActionRouter';
import { useGameStore } from '@/store/gameStore';
import { getFragmentById, getBookCatalogSync } from '@/data/books';
import { getNPCById, marthaBookHint } from '@/data/npcs';
import type { DialogueLine } from '@/types/store';
import { getAllArtifacts } from '@/data/artifacts';
import { nextKeepsake } from '@/game/lamplight/keepsakes';
import { getJournalById } from '@/data/journalEntries';
import { getGameloopCacheSync } from '@/utils/contentLoaderSync';
import { unlockInteractions } from '@/game/systems/Interaction';
import HUD from './HUD';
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
import LaunchGate from './LaunchGate';
import MissionPicker from './MissionPicker';
import HowToPlayModal from './HowToPlayModal';
import SettingsModal from './SettingsModal';
import { getTotalFragments } from '@/utils/library';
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
  const { exploredTiles, explorableTileCount } = state.session;
  const booksRemainingOnThisMap = remainingFragments(state);
  const fragmentCount = state.library.length;

  const discoveryPercent =
    explorableTileCount > 0 ? Math.round((exploredTiles.length / explorableTileCount) * 100) : 0;

  const parts: string[] = [];

  if (booksRemainingOnThisMap === 0) {
    parts.push('No book fragments left in this area.');
  } else if (booksRemainingOnThisMap === 1) {
    parts.push('1 book fragment remaining.');
  } else {
    parts.push(`${booksRemainingOnThisMap} book fragments remaining.`);
  }

  if (pendingVaultFragment(state)) {
    parts.push(
      state.session.vaultOpened
        ? 'A recovered fragment is waiting in the open vault.'
        : 'One fragment is inside the vault.',
    );
  }
  const totalFragments = getTotalFragments();
  parts.push(`Collection progress: ${fragmentCount} of ${totalFragments} total.`);
  parts.push(`Area explored: ${discoveryPercent} percent.`);

  useGameStore.getState().actions.openDialogue([{ text: parts.join(' ... ') }]);
}

/**
 * Mounts Phaser canvas + UI overlays.
 * Subscribes to EventBridge; wires interaction-triggered → collectFragment (books) or dialogue (npc/journal/transporter).
 */
export default function GameContainer() {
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
            state.actions.openDialogue(
              vault.clue.lines.map((line) => ({
                illustration: vault.id === 'vault-theatre-prompt-box' ? 'score' : undefined,
                text: line.text.replaceAll('{code}', vaultInfo.code.split('').join('-')),
                voiceLineId: line.voiceLineId,
              })),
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
          useGameStore.getState().actions.openDialogue([
            {
              text: 'You picked up the map. Press M to open it. Choose a room or a discovery, then press Enter to walk there.',
            },
          ]);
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
              showCase([
                {
                  text: pendingBook
                    ? `Your excerpt from ${pendingBook.title} is still waiting inside.`
                    : 'Your excerpt is still waiting inside.',
                  choices: [
                    {
                      label: 'Read recovered excerpt',
                      key: 'r',
                      action: `vault-reward-fragment:${pendingFragmentId}`,
                    },
                  ],
                },
              ]);
            } else {
              showCase(vault.dialogue.opened.map((line) => ({ text: line.text })));
            }
          } else if (hasReadHint) {
            const formattedCode = vaultInfo.code.split('').join('-');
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
            const opening = vault.dialogue.opening.map((line) => ({
              text: line.text.replaceAll('{code}', formattedCode),
            }));

            if (keepsake)
              opening.push({
                text:
                  keepsake.name +
                  '. ' +
                  keepsake.description +
                  ' Filed under Curiosities aboard the Alexandria.',
              });

            if (vaultInfo.reward.kind === 'fragment') {
              const fragment = await getFragmentById(vaultInfo.reward.fragmentId);
              if (!fragment) {
                showCase(opening);
                return;
              }
              const book = getBookCatalogSync().find((item) => item.id === fragment.bookId);
              showCase([
                ...opening,
                {
                  text: `Inside is ${book?.title ?? 'a recovered text'}: ${fragment.label}.`,
                  choices: [
                    {
                      label: 'Read recovered excerpt',
                      key: 'r',
                      action: `vault-reward-fragment:${fragment.id}`,
                    },
                  ],
                },
              ]);
            } else {
              state.actions.readJournal(vaultInfo.reward.loreJournalId ?? `lore-${vaultInfo.contentId}`);
              showCase([...opening, { text: vault.exhaustedReward.journalText }]);
            }
          } else {
            EventBridge.emit('vault-locked', { vaultId: vaultInfo.vaultId });
            state.actions.openDialogue(vault.dialogue.locked.map((line) => ({ text: line.text })));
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
      const victoryLines = gameloop.victory.lines.map((line) => ({ text: line.text, choices: line.choices }));
      useGameStore.getState().actions.openDialogue(victoryLines);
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
        aria-label="Game controls. Use arrow keys or W A S D to move, E to interact, L for the ship library, K for Kit, F for Felix, M for the map, I for status, O for Options, and question mark for How to Play."
        inert={launchGateOpen}
      >
        <div
          className="game-world"
          data-transport={transporting}
          inert={modalOpen || transporting}
          aria-hidden={modalOpen || undefined}
        >
          <PhaserGame />
          <HUD />
          <AccessibleLog />
          <LibraryShelf />
          <div className="surface-controls">
            <InteractionPrompt />
            <HintBar />
          </div>
          <DebugPanel />
        </div>
        <div role="status" className="transport-status">
          {waitingForDeck && 'Returning to the Archive…'}
        </div>
        <ArchiveModal />
        <MissionPicker />
        <MapOverlay />
        <DialogueBox />
        <BookDetail />
        <HowToPlayModal />
        <SettingsModal />
      </div>
      <LaunchGate />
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
