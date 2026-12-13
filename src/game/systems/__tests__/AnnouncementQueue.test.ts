import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setAudioUnlockedGlobal, setTTSEnabledGlobal, speak } from '@/utils/speech';
import { AnnouncementQueue, type AnnouncementScheduler, roomAnnouncement } from '../AnnouncementQueue';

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

describe('room narration', () => {
  const synth = { speak: vi.fn(), cancel: vi.fn() };

  beforeEach(() => {
    vi.stubGlobal('window', { speechSynthesis: synth });
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      constructor(public text: string) {}
    });
    setAudioUnlockedGlobal(true);
    setTTSEnabledGlobal(true);
  });

  afterEach(() => {
    setAudioUnlockedGlobal(false);
    setTTSEnabledGlobal(true);
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('keeps prompts waiting through the full name and contents, at any speaking rate', () => {
    const { scheduler, runNext, pendingCount } = makeScheduler();
    const queue = new AnnouncementQueue(scheduler);
    queue.announce(250, () => roomAnnouncement('The Long Gallery of the Athenaeum', {
      books: 2, journals: 1, npcs: ['Martha'], maps: 1,
    }));
    expect(queue.pending).toBe(true);
    runNext();
    expect(synth.speak).toHaveBeenCalledTimes(1);
    const [line] = synth.speak.mock.calls[0];
    expect(line.text).toBe('The Long Gallery of the Athenaeum. Contains 2 book fragments, 1 journal or clue, Martha, area map.');
    expect(pendingCount()).toBe(0);
    expect(queue.pending).toBe(true);
    line.onstart();
    expect(queue.pending).toBe(true);
    line.onend();
    expect(queue.pending).toBe(false);
  });

  it('releases prompts when speech fails, is turned off or cannot start', () => {
    const { scheduler, runNext } = makeScheduler();
    const queue = new AnnouncementQueue(scheduler);
    queue.announce(250, () => roomAnnouncement('The Nave'));
    runNext();
    const [line] = synth.speak.mock.calls[0];
    expect(line.text).toBe('The Nave.');
    line.onerror();
    expect(queue.pending).toBe(false);
    queue.announce(250, () => 'The Crypt.');
    runNext();
    setTTSEnabledGlobal(false);
    expect(queue.pending).toBe(false);
    queue.announce(250, () => 'The Hall.');
    runNext();
    expect(queue.pending).toBe(false);
    expect(synth.speak).toHaveBeenCalledTimes(2);
  });

  it('ignores stale room events and never cancels newer dialogue on shutdown', () => {
    const { scheduler, runNext } = makeScheduler();
    const queue = new AnnouncementQueue(scheduler);
    queue.announce(250, () => 'The Nave.');
    runNext();
    queue.announce(250, () => 'The Crypt.');
    runNext();
    synth.speak.mock.calls[0][0].onend();
    expect(queue.pending).toBe(true);
    speak('Dialogue');
    expect(queue.pending).toBe(false);
    synth.cancel.mockClear();
    queue.destroy();
    expect(synth.cancel).not.toHaveBeenCalled();
  });

  it('skips stale entries when moving quickly and still allows a return visit', () => {
    const { scheduler, runNext } = makeStubbornScheduler();
    const queue = new AnnouncementQueue(scheduler);
    const message = vi.fn(() => 'The Nave.');
    queue.announce(250, message);
    queue.cancel();
    queue.announce(250, message);
    runNext();
    expect(message).not.toHaveBeenCalled();
    expect(queue.pending).toBe(true);
    runNext();
    expect(message).toHaveBeenCalledOnce();
    expect(synth.speak).toHaveBeenCalledOnce();
  });

  it('stops the current room on shutdown', () => {
    const { scheduler, runNext } = makeScheduler();
    const queue = new AnnouncementQueue(scheduler);
    queue.announce(250, () => 'The Nave.');
    runNext();
    synth.cancel.mockClear();
    queue.destroy();
    expect(synth.cancel).toHaveBeenCalledOnce();
    expect(queue.pending).toBe(false);
  });
});
