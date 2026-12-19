import type { GameState } from '@/types/store';
import { tryPlayIntercom } from '@/utils/speech';
import announcements from '../../../public/content/captain.json';

const interval = 5 * 60_000;
type Announcement = keyof typeof announcements;
type Mode = 'away' | 'paused' | 'browsing' | 'deck';

export function intercomMode(
  { player, session, settings }: GameState,
  focused: boolean,
  transporting: boolean,
  onBridge = false,
): Mode {
  const aboard = player.currentMapId === 'ship' || player.currentMapId === 'default';
  if (!aboard || !settings.intercomEnabled || session.launchGateOpen || session.gamePhase === 'departing') {
    return 'away';
  }
  if (onBridge || !focused || transporting || !session.contentReady) return 'paused';
  if (session.gamePhase === 'reading') return 'browsing';
  if (session.gamePhase !== 'ship') return 'paused';
  if (session.activeUtility === 'archive') return 'browsing';
  return session.activeUtility ? 'paused' : 'deck';
}

/** Put the council vote early in each programme. Keep the previous broadcast
 * out of the opening slot when we've heard everything once. */
function programme(previous?: Announcement) {
  const keys = Object.keys(announcements) as Announcement[];
  for (let i = keys.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [keys[i], keys[j]] = [keys[j], keys[i]];
  }
  const vote = keys.indexOf('council');
  [keys[1], keys[vote]] = [keys[vote], keys[1]];
  if (keys[0] === previous) [keys[0], keys[2]] = [keys[2], keys[0]];
  return keys;
}

/** Only time spent on the deck or in the library counts. If the interval
 * expires in the reader, one notice waits for the deck to be clear. */
export function createIntercom(caption: (text: string) => void, play = tryPlayIntercom) {
  let mode: Mode = 'away';
  let remaining = interval;
  let since = 0;
  let due: ReturnType<typeof setTimeout> | undefined;
  let dismiss: ReturnType<typeof setTimeout> | undefined;
  let cancel: (() => void) | null = null;
  let queue: Announcement[] = [];
  let last: Announcement | undefined;

  function clear() {
    clearTimeout(dismiss);
    if (!cancel) return;
    cancel();
    cancel = null;
    caption('');
  }

  function announce() {
    if (!queue.length) queue = programme(last);
    const key = queue[0];
    const text = announcements[key];
    // Leave a reading margin even with a slow connection or a long take.
    const keepVisible = (duration = 0) => {
      clearTimeout(dismiss);
      dismiss = setTimeout(clear, Math.max(12_000, text.length * 100, duration + 2000));
    };
    cancel = play('npc.captain.' + key, keepVisible);
    if (!cancel) {
      due = setTimeout(announce, 1000);
      return;
    }
    last = queue.shift();
    caption(text);
    keepVisible();
    since = performance.now();
    remaining = interval;
    due = setTimeout(announce, interval);
  }

  return (next: Mode) => {
    if (mode === next) return;
    const now = performance.now();
    if (mode === 'deck' || mode === 'browsing') {
      remaining = Math.max(0, remaining - (now - since));
    }
    clearTimeout(due);
    clear();
    mode = next;
    since = now;
    if (mode === 'away') remaining = interval;
    if (mode === 'deck') due = setTimeout(announce, remaining);
  };
}
