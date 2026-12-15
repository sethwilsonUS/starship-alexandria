import Image from 'next/image';
import { useEffect } from 'react';
import { EventBridge } from '@/game/EventBridge';
import { strike } from '@/game/audio/resonance';
import { quietEffectsBus, onNarrationActivity } from '@/utils/speech';

export default function Wings({ invited }: { invited: boolean }) {
  useEffect(() => {
    if (!invited) return;
    EventBridge.emit('supper');
    let played = false;
    let channel: GainNode | undefined;
    const play = () => {
      if (played || document.hidden) return;
      const bus = quietEffectsBus();
      if (!bus) return;
      played = true;
      channel = bus.context.createGain();
      channel.connect(bus.context.destination);
      strike(bus.context, 'supper', bus.masterVolume, channel);
    };
    // Give the actor the whole line. The timer also covers a silent reading.
    let timer = window.setTimeout(play, 500);
    const off = onNarrationActivity(active => {
      // Dismissing a line also ends its narration. Let React unmount first.
      clearTimeout(timer);
      if (active) channel?.disconnect();
      else timer = window.setTimeout(play, 100);
    });
    return () => {
      clearTimeout(timer);
      off();
      channel?.disconnect();
    };
  }, [invited]);

  return (
    <figure className="opera-view">
      {/* Hold the unlit stage in place while the invitation image decodes. */}
      <div className="opera-stage">
        <Image src="/fifth/score.webp" alt="" width={1440} height={540} unoptimized />
        {invited && (
          <Image src="/fifth/supper.webp" alt="" width={1440} height={540} unoptimized />
        )}
      </div>
      <figcaption>{invited
        ? 'The stage is empty. A work light comes on over two spoons in the wings. A chair scrapes. One spoon touches china.'
        : 'A strip of velvet is missing from the curtain. The same embroidered hem runs along a sandbag. One thread leads to the score.'}</figcaption>
    </figure>
  );
}
