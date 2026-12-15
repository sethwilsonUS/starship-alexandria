import { ambienceInput } from '../audio/AudioDirector';
import { SeededRandom } from '../expeditions/rng';

const RATE = 16_000;
const DURATION = 5.2;
const TURN = 2 * Math.PI;

/** Two breaths, with a slightly faster flutter on the inhale. The higher
 * resonances carry the pulse on speakers that lose the 24 Hz fundamental. */
export function fillPurr(samples: Float32Array) {
  const rng = new SeededRandom('returns');
  let phase = 1, rate = 0, pitch = 0, strength = 0;
  let chest = 0, throat = 0, buzz = 0, air = 0;
  for (let i = 0; i < samples.length; ++i) {
    const t = TURN * i / samples.length;
    const breath = Math.sin(2 * t + 0.17 * Math.sin(t));
    if (phase >= 1) {
      phase -= 1;
      rate = (23.6 + 1.5 * breath + 3.6 * (rng.next() - 0.5)) / RATE;
      pitch = 4.3 + breath * 0.5 + rng.next() * 0.5;
      strength = 0.65 + 0.5 * rng.next();
    }
    phase += rate;
    air += 0.35 * (rng.next() - 0.5 - air);
    buzz += 0.12 * (air - buzz);
    throat += 0.054 * (buzz - throat);
    chest += 0.023 * (throat - chest);
    const angle = TURN * phase;
    const pulse = (0.5 - 0.5 * Math.cos(angle)) ** 3 * strength;
    const rumble = 0.06 * Math.sin(angle) + 0.04 * Math.sin(2 * angle);
    const trill = 0.14 * Math.sin(angle * pitch) + 0.05 * Math.sin(angle * (pitch * 2 + 1.4));
    const wind = 0.48 * (throat - chest) + 0.17 * (buzz - throat) + 0.04 * (air - buzz);
    samples[i] = (0.4 + 0.07 * breath) * Math.sqrt(Math.abs(breath))
      * (rumble + pulse * trill + (0.55 + pulse * 2.8) * wind);
  }
}

function play(input: GainNode, buffer: AudioBuffer) {
  const ctx = input.context;
  const source = ctx.createBufferSource();
  const level = ctx.createGain();
  const side = ctx.createStereoPanner?.();
  level.gain.value = 0;
  source.buffer = buffer;
  source.loop = true;
  source.connect(level);
  if (side) level.connect(side).connect(input);
  else level.connect(input);
  source.onended = () => {
    source.disconnect();
    level.disconnect();
    side?.disconnect();
  };
  source.start();
  let volume = 0, pan = 0;
  return {
    input,
    mix(nextVolume: number, nextPan: number) {
      if (volume !== nextVolume) level.gain.setTargetAtTime(nextVolume, ctx.currentTime, 0.08);
      if (pan !== nextPan) side?.pan.setTargetAtTime(nextPan, ctx.currentTime, 0.06);
      volume = nextVolume;
      pan = nextPan;
    },
    stop() {
      level.gain.setTargetAtTime(0, ctx.currentTime, 0.008);
      source.stop(ctx.currentTime + 0.05);
    },
  };
}

/** The cat shares the room's ambience channel, including narration ducking.
 * HTML audio and silent backends keep the original room tone. */
export function createHavenPurr(scene: Phaser.Scene) {
  let buffer: AudioBuffer | undefined;
  let active: ReturnType<typeof play> | undefined;
  let destroyed = false;
  function stop() {
    active?.stop();
    active = undefined;
  }
  function destroy() {
    destroyed = true;
    stop();
    scene.events.off('destroy', destroy);
    globalThis.document?.removeEventListener('visibilitychange', stop);
    globalThis.window?.removeEventListener('blur', stop);
  }
  scene.events.once('destroy', destroy);
  globalThis.document?.addEventListener('visibilitychange', stop);
  globalThis.window?.addEventListener('blur', stop);

  return {
    update(dx: number, dy: number, visible: boolean, affection = 0) {
      if (destroyed || (globalThis.document && (document.hidden || !document.hasFocus()))) return;
      const input = ambienceInput(scene);
      if (active && active.input !== input) stop();
      if (input?.context.state !== 'running') return;
      const proximity = visible ? Math.max(0, 1 - Math.hypot(dx, dy) / 5) : 0;
      if (!active && !proximity) return;
      try {
        if (!buffer) {
          buffer = input.context.createBuffer(1, DURATION * RATE, RATE);
          fillPurr(buffer.getChannelData(0));
        }
        active ??= play(input, buffer);
        active.mix(proximity * (1 + 1.25 * affection), Math.max(-0.65, Math.min(0.65, dx / 4)));
      } catch {
        // A missing Web Audio feature must never interrupt exploration.
        destroy();
      }
    },
    destroy,
  };
}
