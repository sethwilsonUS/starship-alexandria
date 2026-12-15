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
    const play = () => {
      if (played || document.hidden) return;
      const bus = quietEffectsBus();
      if (!bus) return;
      played = true;
      strike(bus.context, 'supper', bus.masterVolume);
    };
    // Give the actor the whole line. The timer also covers a silent reading.
    const timer = window.setTimeout(play, 500);
    const off = onNarrationActivity(active => { if (!active) play(); });
    return () => {
      clearTimeout(timer);
      off();
    };
  }, [invited]);

  return (
    <figure className="opera-view">
      <Image src={invited ? '/fifth/supper.webp' : '/fifth/score.webp'} alt=""
        width={1440} height={540} unoptimized />
      <figcaption>{invited
        ? 'The stage is empty. A work light comes on over two spoons in the wings. A chair scrapes. One spoon touches china.'
        : 'A strip of velvet is missing from the curtain. The same embroidered hem runs along a sandbag. One thread leads to the score.'}</figcaption>
    </figure>
  );
}
