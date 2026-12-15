import { SeededRandom } from '../expeditions/rng';
import { useGameStore } from '@/store/gameStore';
import { ambienceInput } from './AudioDirector';

const RATE = 24_000;
const LENGTH = 1.7 * RATE;
const sine = Float32Array.from({ length: 2048 }, (_, i) => Math.sin(i * 2 * Math.PI / 2048));

/** One crest meeting a piling. A short pressure wave under a cluster of
 * trapped air pockets, then smaller, brighter bubbles in the backwash. */
export function fillLap(samples: Float32Array, take: number) {
  const rng = new SeededRandom('quay-lap-' + take);
  const random = () => rng.next();
  const crest = 0.11 + 0.067 * random();
  const echo = crest + 0.18 + 0.26 * random();

  // Water pushing up the wall and drawing back. A band of low turbulence
  // and a thinner swish above it share the same swell.
  let low = 0, mid = 0, high = 0, rumble = 0;
  const pushDecay = Math.exp(-(3.8 + 2.9 * random()) / RATE);
  const pullDecay = Math.exp(-3.5 / RATE);
  let push = 0, pull = 0;
  for (let i = 0; i < samples.length; ++i) {
    const noise = 2 * random() - 1;
    low += (noise - low) * 0.06;
    mid += (noise - mid) * 0.19;
    high += (noise - high) * 0.55;
    rumble += (low - rumble) * 0.024;
    const t = i / RATE;
    push = t < crest ? t / crest : push * pushDecay;
    pull = t < echo ? t / echo : pull * pullDecay;
    samples[i] = (0.24 * (low - rumble) + 0.041 * (mid - low)) * push
      + (0.048 * (mid - low) + 0.017 * (high - mid)) * pull;
  }

  // Small bubbles have a higher resonance and collapse sooner. Raise the
  // pitch slightly as the entrained air contracts.
  function bubble(at: number, pitch: number, level: number) {
    const offset = Math.round(at * RATE);
    const step = (sine.length * pitch) / RATE;
    const decay = Math.exp(-pitch / (RATE * (2.7 + random() * 3.8)));
    const rise = 0.021 + 0.093 * random();
    let phase = 0;
    for (let i = offset, gain = 1; gain > 0.006 && i < samples.length; ++i) {
      phase += step * (1 + rise * (1 - gain));
      samples[i] += sine[Math.floor(phase) & 2047] * Math.min(1, (i - offset) / 27) * level * gain;
      gain *= decay;
    }
  }
  for (let group = 0; group < 20; ++group) {
    const at = group < 4 ? crest * (0.31 + 0.49 * group) : echo * 0.55 + random() ** 2 * 1.08;
    const lowPitch = (115 + 320 * random()) * (1 + 0.8 * at);
    const pressure = (0.38 + random() * 0.62) * Math.exp(-1.65 * at);
    for (let i = 0; i < 26; ++i) {
      const size = random() ** 3;
      const hz = lowPitch + (1 - size) * (150 + 3900 * random());
      bubble(at + 0.225 * random() ** 1.55, hz, pressure * (0.029 + size * 0.102) * random());
    }
  }
  // Even the last foam should reach zero before the source ends.
  for (let i = 0; i < 480; ++i) samples[samples.length - 1 - i] *= i / 480;
}

function onQuay() {
  const { session, settings } = useGameStore.getState();
  return session.activeThemeId === 'harbor' && session.gamePhase === 'exploring'
    && !session.activeUtility && !session.launchGateOpen && session.audioUnlocked
    && settings.ambienceEnabled && settings.masterVolume > 0;
}

export function createLapping(scene: Phaser.Scene) {
  let take = 0;
  let destroyed = false;
  let active: AudioBufferSourceNode | undefined;
  function stop() {
    active?.stop();
    active = undefined;
  }
  const unsubscribe = useGameStore.subscribe(() => {
    if (active && !onQuay()) stop();
  });
  globalThis.document?.addEventListener('visibilitychange', stop);
  globalThis.window?.addEventListener('blur', stop);
  // A full game remount can destroy the scene without a shutdown event.
  scene.events.once('destroy', destroy);

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    scene.events.off('destroy', destroy);
    stop();
    unsubscribe();
    globalThis.document?.removeEventListener('visibilitychange', stop);
    globalThis.window?.removeEventListener('blur', stop);
  }

  return {
    hit(strength: number, pan: number) {
      if (destroyed || active || strength <= 0 || !onQuay() || globalThis.document?.hidden) return;
      const input = ambienceInput(scene);
      if (input?.context.state !== 'running') return;
      const ctx = input.context;
      try {
        const buffer = ctx.createBuffer(1, LENGTH, RATE);
        fillLap(buffer.getChannelData(0), take++);
        const source = ctx.createBufferSource();
        const level = ctx.createGain();
        const side = ctx.createStereoPanner?.();
        source.buffer = buffer;
        level.gain.value = 1.88 * Math.min(1, strength);
        source.connect(level);
        if (side) {
          side.pan.value = 0.55 * Math.max(-1, Math.min(1, pan));
          level.connect(side).connect(input);
        } else level.connect(input);
        source.onended = () => {
          if (active === source) active = undefined;
          source.disconnect();
          level.disconnect();
          side?.disconnect();
        };
        source.start();
        active = source;
      } catch {
        // A missing or interrupted Web Audio backend cannot block a landing.
      }
    },
    destroy,
  };
}
