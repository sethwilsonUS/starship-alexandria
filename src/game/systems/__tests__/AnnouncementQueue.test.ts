import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAudioUnlockedGlobal, setTTSEnabledGlobal, speak } from '@/utils/speech';
import { roomAnnouncement } from '@/game/audio/navigationNarration';
import { AnnouncementQueue, type AnnouncementScheduler } from '../AnnouncementQueue';

function makeScheduler(): {
  scheduler: AnnouncementScheduler;
  runNext: () => void;
  pendingCount: () => number;
} {
  const callbacks: Array<() => void> = [];

  return {
    scheduler: {
      delay: (_ms, callback) => {
        callbacks.push(callback);
        return {
          cancel: () => {
            const index = callbacks.indexOf(callback);
            if (index >= 0) callbacks.splice(index, 1);
          },
        };
      },
    },
    runNext: () => callbacks.shift()?.(),
    pendingCount: () => callbacks.length,
  };
}

function makeStubbornScheduler(): {
  scheduler: AnnouncementScheduler;
  runNext: () => void;
  pendingCount: () => number;
} {
  const callbacks: Array<() => void> = [];

  return {
    scheduler: {
      delay: (_ms, callback) => {
        callbacks.push(callback);
        return {
          cancel: () => undefined,
        };
      },
    },
    runNext: () => callbacks.shift()?.(),
    pendingCount: () => callbacks.length,
  };
}

describe('AnnouncementQueue', () => {
  it('runs announcements in order and calls complete once', () => {
    const { scheduler, runNext } = makeScheduler();
    const queue = new AnnouncementQueue(scheduler);
    const run = vi.fn();
    const complete = vi.fn();

    queue.play(
      [
        { delayMs: 10, run: () => run('one') },
        { delayMs: 20, run: () => run('two') },
      ],
      complete
    );

    runNext();
    runNext();

    expect(run.mock.calls).toEqual([['one'], ['two']]);
    expect(complete).toHaveBeenCalledTimes(1);
  });

  it('cancels pending announcements', () => {
    const { scheduler, runNext, pendingCount } = makeScheduler();
    const queue = new AnnouncementQueue(scheduler);
    const run = vi.fn();

    queue.play([
      { delayMs: 10, run: () => run('one') },
      { delayMs: 20, run: () => run('two') },
    ]);

    queue.cancel();
    expect(pendingCount()).toBe(0);
    runNext();

    expect(run).not.toHaveBeenCalled();
  });

  it('starting a new sequence cancels the previous sequence', () => {
    const { scheduler, runNext } = makeScheduler();
    const queue = new AnnouncementQueue(scheduler);
    const run = vi.fn();

    queue.play([{ delayMs: 10, run: () => run('old') }]);
    queue.play([{ delayMs: 10, run: () => run('new') }]);
    runNext();

    expect(run.mock.calls).toEqual([['new']]);
  });

  it('ignores stale callbacks after cancellation even if the scheduler still fires', () => {
    const { scheduler, runNext, pendingCount } = makeStubbornScheduler();
    const queue = new AnnouncementQueue(scheduler);
    const run = vi.fn();
    const complete = vi.fn();

    queue.play([{ delayMs: 10, run }], complete);

    queue.cancel();
    expect(pendingCount()).toBe(1);
    runNext();

    expect(run).not.toHaveBeenCalled();
    expect(complete).not.toHaveBeenCalled();
  });

  it('ignores an old pending step when a sequence is replaced mid-stream', () => {
    const { scheduler, runNext } = makeStubbornScheduler();
    const queue = new AnnouncementQueue(scheduler);
    const run = vi.fn();
    const oldComplete = vi.fn();
    const newComplete = vi.fn();

    queue.play(
      [
        { delayMs: 10, run: () => run('old-one') },
        { delayMs: 20, run: () => run('old-two') },
      ],
      oldComplete
    );
    runNext();

    queue.play([{ delayMs: 10, run: () => run('new-one') }], newComplete);
    runNext();
    runNext();

    expect(run.mock.calls).toEqual([['old-one'], ['new-one']]);
    expect(oldComplete).not.toHaveBeenCalled();
    expect(newComplete).toHaveBeenCalledTimes(1);
  });
});

vi.mock('@/utils/voiceManifest', () => ({
  loadVoiceManifest: async () => ({ clips: [] }),
  findVoiceClip: (_manifest: unknown, lineId: string) => ({ path: lineId }),
}));

describe('room narration', () => {
  const played: Clip[] = [];
  class Clip extends EventTarget {
    src = '';
    ended = false;
    error: object | null = null;
    removeAttribute() { this.src = ''; }
    load() { this.ended = false; this.error = null; }
    async play() { played.push(this); }
    pause = vi.fn();
  }
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

  beforeEach(() => {
    played.length = 0;
    vi.stubGlobal('window', {});
    vi.stubGlobal('Audio', Clip);
    setAudioUnlockedGlobal(true);
    setTTSEnabledGlobal(true);
  });

  afterEach(() => {
    setAudioUnlockedGlobal(false);
    setTTSEnabledGlobal(true);
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('keeps prompts waiting through every recorded part of the room description', async () => {
    const { scheduler, runNext, pendingCount } = makeScheduler();
    const queue = new AnnouncementQueue(scheduler);
    const line = roomAnnouncement('the reading room', {
      books: 2, journals: 1, npcs: ['Martha Penrose'], maps: 1,
    });
    queue.announce(250, () => line);
    expect(queue.pending).toBe(true);
    runNext();
    expect(pendingCount()).toBe(0);
    expect(queue.pending).toBe(true);
    await flush();
    for (const [index, id] of line.voiceLineId.entries()) {
      expect(queue.pending).toBe(true);
      expect(played[index].src).toBe(id);
      played[index].ended = true;
      played[index].dispatchEvent(new Event('ended'));
      await flush();
    }
    expect(queue.pending).toBe(false);
  });

  it('releases prompts when speech fails, is turned off or cannot start', async () => {
    const { scheduler, runNext } = makeScheduler();
    const queue = new AnnouncementQueue(scheduler);
    queue.announce(250, () => roomAnnouncement('the nave'));
    runNext();
    await flush();
    played[0].error = {};
    played[0].dispatchEvent(new Event('error'));
    expect(queue.pending).toBe(false);
    queue.announce(250, () => roomAnnouncement('the crypt'));
    runNext();
    await flush();
    setTTSEnabledGlobal(false);
    expect(queue.pending).toBe(false);
    queue.announce(250, () => roomAnnouncement('the crossing'));
    runNext();
    await flush();
    expect(queue.pending).toBe(false);
    expect(played).toHaveLength(2);
  });

  it('ignores stale room events and never cancels newer dialogue on shutdown', async () => {
    const { scheduler, runNext } = makeScheduler();
    const queue = new AnnouncementQueue(scheduler);
    queue.announce(250, () => roomAnnouncement('the nave'));
    runNext();
    await flush();
    queue.announce(250, () => roomAnnouncement('the crypt'));
    runNext();
    await flush();
    played[0].dispatchEvent(new Event('ended'));
    expect(queue.pending).toBe(true);
    speak('Dialogue', { voiceLineId: 'npc.martha.first-meet.0' });
    await flush();
    expect(queue.pending).toBe(false);
    const previousPauses = played[2].pause.mock.calls.length;
    queue.destroy();
    expect(played[2].pause).toHaveBeenCalledTimes(previousPauses);
    expect(played[2].src).toBe('npc.martha.first-meet.0');
  });

  it('skips stale entries when moving quickly and still allows a return visit', async () => {
    const { scheduler, runNext } = makeStubbornScheduler();
    const queue = new AnnouncementQueue(scheduler);
    const message = vi.fn(() => roomAnnouncement('the nave'));
    queue.announce(250, message);
    queue.cancel();
    queue.announce(250, message);
    runNext();
    expect(message).not.toHaveBeenCalled();
    expect(queue.pending).toBe(true);
    runNext();
    await flush();
    expect(message).toHaveBeenCalledOnce();
    expect(played).toHaveLength(1);
  });

  it('stops the current room on shutdown', async () => {
    const { scheduler, runNext } = makeScheduler();
    const queue = new AnnouncementQueue(scheduler);
    queue.announce(250, () => roomAnnouncement('the nave'));
    runNext();
    await flush();
    queue.destroy();
    expect(played[0].pause).toHaveBeenCalledOnce();
    expect(queue.pending).toBe(false);
  });
});
