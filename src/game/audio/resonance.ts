// B-flat 4. The first tooth of the cylinder answers the same basin.
const B_FLAT = 440 * 2 ** (1 / 12);

export function strike(ctx: BaseAudioContext, sound: 'cup' | 'basin' | 'comb' | 'supper' | 'piano', volume: number) {
  function mode(hz: number, gain: number, length: number, delay = 0, onset = hz) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const at = ctx.currentTime + delay;
    o.connect(g).connect(ctx.destination);
    o.frequency.setValueAtTime(onset, at);
    o.frequency.exponentialRampToValueAtTime(hz, at + 0.032);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(volume * gain, at + 0.003);
    g.gain.exponentialRampToValueAtTime(0.00001, at + length);
    o.start(at);
    o.stop(at + length);
  }
  if (sound === 'cup') {
    for (const [t, pressure] of [[0, 1], [0.079, 0.54]]) {
      mode(233, 0.07 * pressure, 0.13, t, 297);
      mode(1543, 0.058 * pressure, 0.45, t);
      mode(3282, 0.022 * pressure, 0.18, t);
      mode(4255, 0.012 * pressure, 0.09, t);
    }
  } else if (sound === 'basin') {
    mode(1041, 0.096, 0.17, 0, 530);
    mode(B_FLAT, 0.084, 2.8, 0.01);
    mode(2.38 * B_FLAT, 0.029, 1.04);
    mode(4.21 * B_FLAT, 0.017, 0.62);
    mode(B_FLAT - 1.2, 0.033, 2.3, 0.14);
  } else if (sound === 'supper' || sound === 'piano') {
    // Four short bouts of stick-slip, then one small collision in a big house.
    for (let i = 0; i < 4; i++) {
      mode(142 - 8 * i, 0.065, 0.21, i * 0.061, 109 + 7 * i);
      mode(431 + 5 * i, 0.019, 0.17, i * 0.063, 348);
    }
    for (const [t, level] of [[0.54, 1], [0.615, 0.32], [0.699, 0.17], [0.854, 0.08]]) {
      mode(1798, 0.058 * level, 1.28, t);
      mode(2750, 0.028 * level, 1.5, t);
      mode(3696, 0.013 * level, 0.52, t);
      mode(912, 0.021 * level, 2.05, t);
    }
    if (sound === 'piano') {
      for (const [t, f] of [[1.2, 349.23], [1.54, 293.66]]) {
        mode(f, 0.11, 2.3, t);
        mode(f * 2.004, 0.066, 1.3, t);
        mode(f * 3.02, 0.022, 0.55, t);
      }
    }
  } else {
    for (const [time, semitones] of [[0, 0], [0.5, 7], [0.75, 10], [1.5, 5], [2, 3], [2.25, -2], [3, 0]]) {
      const pitch = B_FLAT * 2 ** (semitones / 12);
      mode(pitch, 0.08, 1.8, time);
      mode(pitch * 2.006, 0.039, 1, time);
      mode(pitch * 5.98, 0.011, 0.16, time);
      mode(250, 0.036, 0.072, time, 310);
    }
  }
}
