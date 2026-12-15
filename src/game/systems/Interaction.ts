import { Scene } from 'phaser';
import { EventBridge } from '../EventBridge';
import { useGameStore } from '@/store/gameStore';
import type { IControllablePlayer, Interactive, Position } from '@/types/game';
import { speak, playDiscoveryChime } from '@/utils/speech';
import { prompts } from '@/game/audio/navigationScript.mjs';
import { interactionAnnouncement, vaultApproach, type NavigationLine } from '@/game/audio/navigationNarration';
import type { GameInputAction } from '@/game/input/InputActionRouter';
import { asPlayerInteractive, resolveInteractionTarget } from '@/game/player/playerContract';

const INTERACTION_BLOCKED_PHASES: readonly string[] = ['dialogue', 'reading', 'viewing-map'];

// A roaming cat is never a map destination. Offer him only when there is
// no fixed interaction here and verify the live position again on input.
const petHaven = { id: 'haven', label: 'Haven', type: 'pet' } as const;
interface LibraryCat {
  inReach(player: Position): boolean;
  pet(player: Position): boolean;
}

const interactionUnlockListeners = new Set<() => void>();

export function unlockInteractions() {
  interactionUnlockListeners.forEach((listener) => listener());
}

/**
 * Proximity-based interaction detection.
 * 'on' interactives (books, journals, transporter): prompt when standing ON the tile.
 * 'adjacent' interactives (NPCs): prompt when standing next to the tile (solid, block movement).
 * Emits interaction-available and interaction-triggered via EventBridge.
 */
export class InteractionSystem {
  private scene: Scene | null = null;
  private player: IControllablePlayer | null = null;
  private interactives: Interactive[] = [];
  private currentInteractive: Interactive | typeof petHaven | null = null;
  private currentVaultOpened = false;
  private approach?: NavigationLine;
  private boundKeyHandler: (({ action }: { action: GameInputAction }) => void) | null = null;
  private isPlayerMoving = false;
  private readonly pickupCooldowns = new WeakMap<Interactive, number>();
  private interactionInFlight = false;
  private stopPrompt?: () => void;
  private lastAnnouncedId: string | null = null; // Prevent double-announcing same interactive
  private onPlayerMoving = () => {
    this.isPlayerMoving = true;
    this.update();
  };
  private onPlayerMoved = () => { this.isPlayerMoving = false; this.update(); };
  private onInteractionUnlocked = () => {
    this.interactionInFlight = false;
  };

  constructor(
    private readonly roomPending: () => boolean = () => false,
    private readonly haven?: LibraryCat,
  ) {}

  /** Register an interactive object (called when entities spawn) */
  register(interactive: Interactive): void {
    if (!this.interactives.some((i) => i.id === interactive.id)) {
      this.interactives.push(interactive);
    }
  }

  getLandmarks(): Interactive[] {
    return this.interactives.map(entry => ({ ...entry }));
  }

  unregister(id: string): Interactive | undefined {
    const index = this.interactives.findIndex((entry) => entry.id === id);
    if (index < 0) return;
    const [removed] = this.interactives.splice(index, 1);
    if (this.currentInteractive?.id === id) {
      this.clearPromptAudio();
      this.currentInteractive = null;
      EventBridge.emit('interaction-available', { type: '', label: undefined });
    }
    return removed;
  }

  /** Attach to scene and player; call from ExploreScene.create() */
  attach(scene: Scene, player: IControllablePlayer): void {
    this.scene = scene;
    this.player = player;
    this.interactionInFlight = false;
    interactionUnlockListeners.add(this.onInteractionUnlocked);

    this.boundKeyHandler = ({ action }: { action: GameInputAction }) => {
      if (action !== 'interact') return;

      const gamePhase = useGameStore.getState().session.gamePhase;
      if (INTERACTION_BLOCKED_PHASES.includes(gamePhase)) return;
      if (this.interactionInFlight || this.isPlayerMoving || this.player?.celebrating) return;

      const target = this.currentInteractive;
      if (!target) return;
      if (target.type === 'pet') {
        if (!this.canPrompt()) return;
        if (this.haven?.pet(player.getGridPosition())) {
          this.stopPrompt?.();
          this.lastAnnouncedId = target.id;
          this.stopPrompt = speak(prompts.petted, { voiceLineId: 'nav.petted' });
          EventBridge.emit('haven-petted');
        }
        return;
      }

      // Pickups linger briefly while the scene removes them. Suppress only
      // that pickup, so a fresh prompt or a reopened vault works immediately.
      if (target.type === 'book' || target.type === 'journal' || target.type === 'map') {
        const now = Date.now();
        if (now < (this.pickupCooldowns.get(target) ?? 0)) return;
        this.pickupCooldowns.set(target, now + 300);
      }
      this.interactionInFlight = true;
      EventBridge.emit('interaction-triggered', {
        type: target.type,
        id: target.id,
      });
    };
    EventBridge.on('input-action', this.boundKeyHandler);
    EventBridge.on('player-moving', this.onPlayerMoving);
    EventBridge.on('player-moved', this.onPlayerMoved);
    scene.events.once('shutdown', () => this.detach());
  }

  detach(): void {
    this.clearPromptAudio();
    if (this.currentInteractive) {
      EventBridge.emit('interaction-available', { type: '', label: undefined });
    }
    EventBridge.off('player-moving', this.onPlayerMoving);
    EventBridge.off('player-moved', this.onPlayerMoved);
    interactionUnlockListeners.delete(this.onInteractionUnlocked);
    if (this.boundKeyHandler) {
      EventBridge.off('input-action', this.boundKeyHandler);
    }
    this.scene = null;
    this.player = null;
    this.interactives = [];
    this.currentInteractive = null;
    this.boundKeyHandler = null;
    this.interactionInFlight = false;
  }

  /** Call every frame; only shows prompt when standing on the interactive tile */
  update(): void {
    if (!this.player) return;

    // A vault remains in place through its reward animation. Don't clear and
    // re-announce the same prompt just because a stationary player celebrated.
    if (!this.isPlayerMoving && this.player.celebrating && this.currentInteractive?.type === 'vault') return;
    if (this.isPlayerMoving || this.player.celebrating) {
      // Movement clears the prompt before the new tile is evaluated. A return
      // to this tile is a fresh discovery cue, even after crossing empty floor.
      if (this.isPlayerMoving) this.clearPromptAudio();
      if (this.currentInteractive) {
        this.currentInteractive = null;
        EventBridge.emit('interaction-available', { type: '', label: undefined });
      }
      return;
    }

    const pos = this.player.getGridPosition();

    const targetResult = resolveInteractionTarget(
      pos,
      this.interactives.map(asPlayerInteractive),
    );
    const found = targetResult.type === 'interaction.available'
      ? this.interactives.find((interactive) => interactive.id === targetResult.target.id)
      : this.haven?.inReach(pos) && this.canPrompt() ? petHaven : undefined;

    // Turning the lock changes the prompt even if the player hasn't moved.
    // Publish the new label only when the player can act on it again.
    if (found?.type === 'vault' && !this.canPrompt()) return;
    const opened = found?.type === 'vault' && useGameStore.getState().session.vaultOpened;
    if (found && (found.id !== this.currentInteractive?.id || opened !== this.currentVaultOpened)) {
      if (opened !== this.currentVaultOpened) this.clearPromptAudio();
      this.currentVaultOpened = opened;
      this.approach = found.type === 'vault' ? vaultApproach(found, opened, pos) : undefined;
      this.currentInteractive = found;
      EventBridge.emit('interaction-available', {
        type: found.type,
        label: this.approach?.text ?? found.label,
        id: found.id,
      });

      // Keep the nonverbal discovery cue and keyboard interaction immediate.
      const { session } = useGameStore.getState();
      if (session.gamePhase === 'exploring' && !session.activeUtility &&
          (found.type === 'book' || found.type === 'journal' || found.type === 'map')) {
        playDiscoveryChime(found.type);
      }
    } else if (!found && this.currentInteractive) {
      this.currentInteractive = null;
      this.clearPromptAudio();
      EventBridge.emit('interaction-available', { type: '', label: undefined });
    } else if (found) {
      this.currentInteractive = found;
    }

    // While room narration plays, only the current target is eligible to speak.
    if (found && found.id !== this.lastAnnouncedId && !this.roomPending()) {
      this.announceInteractive(found);
    }
  }

  private canPrompt() {
    const { session } = useGameStore.getState();
    return session.gamePhase === 'exploring' && !session.activeUtility && !this.interactionInFlight;
  }

  private clearPromptAudio(): void {
    this.stopPrompt?.();
    this.stopPrompt = undefined;
    this.lastAnnouncedId = null;
  }

  private announceInteractive(interactive: Interactive | typeof petHaven): void {
    if (!this.canPrompt()) return;
    
    this.lastAnnouncedId = interactive.id;
    const line = interactive.type === 'pet'
      ? { text: prompts.pet, voiceLineId: 'nav.pet' }
      : interactionAnnouncement(interactive, this.approach);
    this.stopPrompt = speak(line.text, { voiceLineId: line.voiceLineId });
  }
}
