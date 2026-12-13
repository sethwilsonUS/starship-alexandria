// The demo's D4, A4, E5 figure resolves up to A5, D6 on the last page.
const RECOVERY = [62, 69, 76];
const COMPLETE = [...RECOVERY, 81, 86];

// Partial frequency ratio, amplitude, attack and decay in seconds.
const BELL = [
  [1, 1, 0.025, 3.9],
  [2.003, 0.29, 0.012, 1.8],
  [3.98, 0.09, 0.007, 0.85],
] as const;

/** Share one quiet stereo room across recoveries. Its return follows the effects fader. */
export function createRecoveryChime(ctx: BaseAudioContext) {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const echo = ctx.createConvolver();
  const wet = ctx.createGain();
  const room = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 2.4), ctx.sampleRate);
  for (let side = 0; side < room.numberOfChannels; side++) {
    const data = room.getChannelData(side);
    let soft = 0;
    for (let i = Math.floor(ctx.sampleRate * 0.032); i < data.length; i++) {
      soft = soft * 0.82 + 0.18 * (Math.random() * 2 - 1);
      data[i] = soft * (1 - i / data.length) ** 4;
    }
  }
  echo.buffer = room;
  wet.gain.value = 0.19;
  input.connect(echo).connect(wet).connect(output);
  input.connect(output);
  output.connect(ctx.destination);

  return {
    setVolume(volume: number) {
      output.gain.value = 2 * volume;
    },
    play(areaComplete: boolean) {
      // Leave space for the page to open. Schedule the whole arpeggio on the audio clock.
      const start = ctx.currentTime + 0.19;
      const notes = areaComplete ? COMPLETE : RECOVERY;
      notes.forEach((midi, i) => {
        const at = start + i * 0.23;
        const frequency = 440 * 2 ** ((midi - 69) / 12);
        const peak = 0.081 * 0.84 ** i;
        const position = ctx.createStereoPanner();
        position.pan.value = (i - 1) * 0.13;
        position.connect(input);
        for (const [ratio, weight, attack, length] of BELL) {
          const tone = ctx.createOscillator();
          const envelope = ctx.createGain();
          // Set the pitch at the attack to preserve the demo's bell phase.
          tone.frequency.setValueAtTime(frequency * ratio, at);
          envelope.gain.setValueAtTime(0, at);
          envelope.gain.linearRampToValueAtTime(peak * weight, at + attack);
          envelope.gain.exponentialRampToValueAtTime(0.00001, at + length);
          tone.connect(envelope).connect(position);
          tone.start(at);
          tone.stop(at + length);
        }
      });
    },
  };
}
