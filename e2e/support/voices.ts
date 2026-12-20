export type VoiceWindow = typeof window & {
  playedVoices: Array<{ id: string; path: string; audio: HTMLMediaElement; readonly stopped: boolean }>;
  systemSpeech: string[];
};

/** Snapshot the requested recording and keep only successful play attempts.
 * Detached players can be reassigned before the next assertion. A one-shot
 * playing listener on a cancelled clip could fire for a different recording. */
export function observeVoices() {
  const log = window as VoiceWindow;
  log.playedVoices = [];
  log.systemSpeech = [];
  if (window.speechSynthesis) {
    window.speechSynthesis.speak = (utterance) => { log.systemSpeech.push(utterance.text); };
  }
  const latest = new WeakMap<HTMLMediaElement, Promise<void>>();
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    const audio = this;
    const src = audio.src;
    const started = play.call(audio);
    if (src.startsWith(location.origin + '/audio/voices/')) {
      latest.set(audio, started);
      void started.then(() => {
        const path = new URL(src).pathname;
        const id = path.split('/').pop()!.replace(/\.(mp3|ogg)$/, '');
        log.playedVoices.push({
          id, path, audio,
          get stopped() { return audio.paused || audio.src !== src || latest.get(audio) !== started; },
        });
      }, () => {});
    }
    return started;
  };
}
