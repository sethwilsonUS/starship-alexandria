import { useEffect, useRef } from 'react';
import { illuminate, procession } from '@/game/lamplight/fifthLight';
import { islandImage } from '@/game/lamplight/island';
import { useReducedMotion } from './useReducedMotion';

export default function IslandSchool({ counting }: { counting: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const still = useReducedMotion();
  useEffect(() => {
    const c = canvas.current?.getContext('2d');
    if (!c) return;
    const start = performance.now();
    function draw() {
      if (!c) return;
      const t = still ? 0 : (performance.now() - start) / 1000;
      c.clearRect(0, 0, 960, 540);
      illuminate(c, counting || still ? 0 : procession(t + 7), t, 5, true);
    }
    draw();
    if (still) return;
    const timer = window.setInterval(draw, 80);
    return () => window.clearInterval(timer);
  }, [still, counting]);

  return (
    <figure className="island-view">
      <canvas ref={canvas} width={960} height={540} style={{ backgroundImage: 'url(' + islandImage + ')' }}
        role="img" aria-label="Across the black water, five windows glow under a pitched roof. Five broken trails of gold lead back to the pier." />
      {(!counting || still) && <figcaption>Later, the last light goes down the steps. Its reflection vanishes with it behind a wall. Both come back.</figcaption>}
    </figure>
  );
}
