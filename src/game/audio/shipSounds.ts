import { useGameStore } from '@/store/gameStore';
import { isNarrationBusy } from '@/utils/speech';
import { ambienceInput, onAmbienceStop } from './AudioDirector';

const rooms = {
  archive: 'wren', passage: 'frame', lending: 'paper', pantry: 'plates',
  armory: 'clasp', workshop: 'ratchet', bridge: 'radio',
} as const;
type Room = keyof typeof rooms;
type Cue = (typeof rooms)[Room] | 'thimble';

function stitching({ inventory } = useGameStore.getState()) {
  return inventory.thimble === 'returned';
}

function onDeck() {
  const { session, settings } = useGameStore.getState();
  return session.gamePhase === 'ship' && session.contentReady && !session.activeUtility
    && !session.launchGateOpen && session.audioUnlocked
    && settings.ambienceEnabled && settings.masterVolume > 0;
}

function disconnect(source?: AudioBufferSourceNode) {
  try { source?.disconnect(); } catch { /* The context is already gone. */ }
}

const prefersMp3 = new WeakSet<BaseAudioContext>();

async function load(cue: Cue, context: BaseAudioContext, signal: AbortSignal) {
  for (const extension of prefersMp3.has(context) ? ['mp3', 'ogg'] : ['ogg', 'mp3']) {
    if (signal.aborted) break;
    try {
      const response = await fetch(`/lamplight/ship-sounds/${cue}.${extension}`, { signal });
      if (!response.ok) continue;
      const data = await response.arrayBuffer();
      try { return await context.decodeAudioData(data); }
      catch { if (extension === 'ogg' && !signal.aborted) prefersMp3.add(context); }
    } catch {
      // Some browsers can play Vorbis in a media element but cannot decode it here.
    }
  }
  return null;
}

/** Occasional single sounds, mixed into the running engine bed. Only fetch
 * a room's sound once the player has stopped long enough to hear it. */
export function createShipSounds(scene: Phaser.Scene, initialRoom: Room) {
  const buffers = new Map<Cue, AudioBuffer | null>();
  let room = initialRoom;
  let next: Cue;
  let timer: Phaser.Time.TimerEvent | undefined;
  let pending: AbortController | undefined;
  let active: AudioBufferSourceNode | undefined;
  let destroyed = false;

  function stop() {
    pending?.abort();
    pending = undefined;
    if (active) {
      active.onended = null;
      try { active.stop(); } catch { /* Already stopped during teardown. */ }
      disconnect(active);
    }
    active = undefined;
  }

  function ready() {
    if (!onDeck() || isNarrationBusy() || active) return;
    if (globalThis.document && (document.hidden || !document.hasFocus())) return;
    const input = ambienceInput(scene);
    if (input?.context.state === 'running') return input;
  }

  function schedule(ms: number) {
    timer = scene.time.delayedCall(ms, play);
  }

  async function play() {
    if (destroyed) return;
    const input = ready();
    if (!input) return schedule(750);
    const cue = next;
    let buffer = buffers.get(cue);
    if (buffer === undefined) {
      const request = new AbortController();
      pending = request;
      buffer = await load(cue, input.context, request.signal);
      // Decode cannot be cancelled. A door, a mute or a new scene may
      // have taken ownership of the ambience while we were waiting.
      if (request.signal.aborted) return;
      pending = undefined;
      buffers.set(cue, buffer);
      if (ready() !== input) return schedule(750);
    }
    if (buffer) {
      let source: AudioBufferSourceNode | undefined;
      try {
        source = input.context.createBufferSource();
        source.buffer = buffer;
        source.playbackRate.value = 0.98 + Math.random() * 0.04;
        source.connect(input);
        source.onended = () => {
          disconnect(source);
          if (active === source) active = undefined;
        };
        source.start();
        active = source;
      } catch {
        // A backend going away under us must never interrupt the tour.
        disconnect(source);
      }
    }
    // Give Kit the quiet stretch between the wren's turns.
    if (room === 'archive' && stitching()) {
      next = cue === 'wren' ? 'thimble' : 'wren';
      schedule(13_000);
    } else {
      schedule(room === 'archive' ? 26_000 : 18_000 + Math.random() * 10_000);
    }
  }

  function begin() {
    timer?.remove(false);
    stop();
    next = room === 'archive' && stitching() ? 'thimble' : rooms[room];
    schedule(next === 'wren' ? 9500 : 1800);
  }

  function interrupt() {
    // If a request was in flight, the aborted callback won't reschedule.
    if (pending) schedule(1800);
    stop();
  }

  const offAmbience = onAmbienceStop(scene, interrupt);
  const unsubscribe = useGameStore.subscribe((state, previous) => {
    if (room === 'archive' && stitching(state) !== stitching(previous)) begin();
    else if ((pending || active) && !onDeck()) interrupt();
  });
  globalThis.document?.addEventListener('visibilitychange', interrupt);
  globalThis.window?.addEventListener('blur', interrupt);
  scene.events.once('shutdown', destroy);
  scene.events.once('destroy', destroy);
  begin();

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    timer?.remove(false);
    stop();
    buffers.clear();
    unsubscribe();
    offAmbience();
    scene.events.off('shutdown', destroy);
    scene.events.off('destroy', destroy);
    globalThis.document?.removeEventListener('visibilitychange', interrupt);
    globalThis.window?.removeEventListener('blur', interrupt);
  }

  return {
    enter(destination: Room) {
      if (destroyed || destination === room) return;
      room = destination;
      begin();
    },
    destroy,
  };
}
