// B-flat 4. The first tooth of the cylinder answers the same basin.
const B_FLAT = 440 * 2 ** (1 / 12);

export function strike(
  ctx: BaseAudioContext,
  sound: 'cup' | 'basin' | 'comb' | 'supper',
  volume: number,
  destination: AudioNode = ctx.destination,
) {
  function contact(at: number, seconds: number, frequency: number, pressure: number) {
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 1.4;
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 6191 + frequency;
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 16807) % 2147483647;
      const t = i / data.length;
      data[i] = (seed / 1073741824 - 1) * pressure * volume * Math.min(1, t * 50) * (1 - t) ** 2;
    }
    source.buffer = buffer;
    source.connect(filter).connect(destination);
    source.start(ctx.currentTime + at);
  }

  function mode(hz: number, gain: number, length: number, delay = 0, onset = hz) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const at = ctx.currentTime + delay;
    o.connect(g).connect(destination);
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
      contact(t, 0.038, 2364, 0.23 * pressure);
      mode(233, 0.07 * pressure, 0.13, t, 297);
      mode(1543, 0.058 * pressure, 0.45, t);
      mode(3282, 0.022 * pressure, 0.18, t);
      mode(4255, 0.012 * pressure, 0.09, t);
    }
  } else if (sound === 'basin') {
    contact(0, 0.063, 3876, 0.095);
    mode(1454, 0.07, 0.1, 0, 592);
    mode(2099, 0.019, 0.1, 0.052, 1325);
    mode(B_FLAT, 0.084, 2.8, 0.01);
    mode(2.38 * B_FLAT, 0.029, 1.04);
    mode(4.21 * B_FLAT, 0.017, 0.62);
    mode(B_FLAT - 1.2, 0.033, 2.3, 0.14);
  } else if (sound === 'supper') {
    // Four short bouts of stick-slip, then one small collision in a big house.
    for (let i = 0; i < 4; i++) {
      contact(i * 0.055, 0.146, 830 + i * 74, 0.27);
      contact(i * 0.069, 0.085, 2457 - i * 124, 0.083);
      mode(142 - 8 * i, 0.044, 0.21, i * 0.061, 109 + 7 * i);
      mode(431 + 5 * i, 0.019, 0.17, i * 0.063, 348);
    }
    for (const [t, level] of [[0.54, 1], [0.615, 0.32], [0.699, 0.17], [0.854, 0.08]]) {
      contact(t, 0.048, 3813, 0.22 * level);
      mode(1744, 0.031 * level, 1.28, t);
      mode(5311, 0.023 * level, 0.26, t);
      mode(2750, 0.028 * level, 1.5, t);
      mode(3696, 0.013 * level, 0.52, t);
      mode(912, 0.021 * level, 2.05, t);
    }
  } else {
    for (const [time, semitones] of [[0, 0], [0.5, 7], [0.75, 10], [1.5, 5], [2, 3], [2.25, -2], [3, 0]]) {
      const pitch = B_FLAT * 2 ** (semitones / 12);
      contact(time, 0.034, 3078, 0.15);
      mode(pitch, 0.074, 2.3, time);
      mode(pitch * 1.009, 0.02, 1.7, time);
      mode(pitch * 3.14, 0.015, 1.1, time);
      mode(pitch * 2.006, 0.039, 1, time);
      mode(pitch * 5.98, 0.011, 0.16, time);
      mode(250, 0.036, 0.072, time, 310);
    }
  }
}
