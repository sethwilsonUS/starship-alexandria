// Pass to page.addInitScript before navigation. Keep the release mixer, media
// decoding and playback events active without changing any system settings.
export function silenceOutput() {
  const media = HTMLMediaElement.prototype;
  const muted = Object.getOwnPropertyDescriptor(media, 'muted');
  Object.defineProperty(media, 'muted', {
    ...muted,
    set() { muted.set.call(this, true); },
  });
  // Native autoplay can bypass the JavaScript play method.
  document.addEventListener('play', ({ target }) => {
    if (target instanceof HTMLMediaElement) target.muted = true;
  }, true);
  const play = media.play;
  media.play = function () {
    this.defaultMuted = true;
    this.muted = true;
    return play.call(this);
  };

  if (!window.AudioNode) return;
  const { connect, disconnect } = AudioNode.prototype;
  const sinks = new WeakMap();
  AudioNode.prototype.connect = function (destination, ...ports) {
    if (!(destination instanceof AudioDestinationNode) ||
        (window.OfflineAudioContext && this.context instanceof OfflineAudioContext)) {
      return connect.call(this, destination, ...ports);
    }
    let sink = sinks.get(destination);
    if (!sink) {
      sink = this.context.createGain();
      sink.gain.value = 0;
      connect.call(sink, destination);
      sinks.set(destination, sink);
    }
    connect.call(this, sink, ...ports);
    return destination;
  };
  AudioNode.prototype.disconnect = function (...args) {
    if (sinks.has(args[0])) args[0] = sinks.get(args[0]);
    return disconnect.apply(this, args);
  };
}
