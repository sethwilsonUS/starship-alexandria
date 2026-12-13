import { speakAnnouncement } from '@/utils/speech';
import type { RoomContentSummary } from './PlacementSystem';

/** One utterance gives the voice as much time as it needs to say the name. */
export function roomAnnouncement(name: string, contents?: RoomContentSummary): string {
  const parts: string[] = [];
  if (contents?.books)
    parts.push(`${contents.books} book ${contents.books === 1 ? 'fragment' : 'fragments'}`);
  if (contents?.journals)
    parts.push(`${contents.journals} ${contents.journals === 1 ? 'journal or clue' : 'journals or clues'}`);
  if (contents?.npcs.length) parts.push(contents.npcs.join(' and '));
  if (contents?.maps) parts.push('area map');
  return parts.length ? `${name}. Contains ${parts.join(', ')}.` : `${name}.`;
}

export interface CancellableDelay {
  cancel: () => void;
}

export interface AnnouncementScheduler {
  delay: (ms: number, callback: () => void) => CancellableDelay;
}

export interface AnnouncementStep {
  delayMs: number;
  run: () => void;
}

export function createSceneAnnouncementScheduler(scene: Phaser.Scene): AnnouncementScheduler {
  return {
    delay: (ms, callback) => {
      const event = scene.time.delayedCall(ms, callback);
      return {
        cancel: () => event.remove(false),
      };
    },
  };
}

export class AnnouncementQueue {
  private activeDelay: CancellableDelay | null = null;
  private speech?: ReturnType<typeof speakAnnouncement>;
  private sequenceToken = 0;

  constructor(private readonly scheduler: AnnouncementScheduler) {}

  get pending(): boolean {
    return this.activeDelay !== null || !!this.speech?.pending();
  }

  announce(delayMs: number, message: () => string | undefined): void {
    this.play([{
      delayMs,
      run: () => {
        const text = message();
        if (text) this.speech = speakAnnouncement(text);
      },
    }]);
  }

  play(steps: AnnouncementStep[], onComplete?: () => void): void {
    this.cancel();
    const token = ++this.sequenceToken;
    this.playStep(token, steps, 0, onComplete);
  }

  cancel(): void {
    this.sequenceToken += 1;
    this.activeDelay?.cancel();
    this.activeDelay = null;
    this.speech?.cancel();
    this.speech = undefined;
  }

  destroy(): void {
    this.cancel();
  }

  private playStep(
    token: number,
    steps: AnnouncementStep[],
    index: number,
    onComplete?: () => void
  ): void {
    if (token !== this.sequenceToken) return;

    const step = steps[index];
    if (!step) {
      onComplete?.();
      return;
    }

    let delay: CancellableDelay | null = null;
    delay = this.scheduler.delay(step.delayMs, () => {
      if (this.activeDelay === delay) {
        this.activeDelay = null;
      }
      if (token !== this.sequenceToken) return;
      step.run();
      this.playStep(token, steps, index + 1, onComplete);
    });
    this.activeDelay = delay;
  }
}
