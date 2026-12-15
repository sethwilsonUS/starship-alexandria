'use client';

import { useState, useEffect } from 'react';
import { prompts } from '@/game/audio/navigationScript.mjs';
import { EventBridge } from '@/game/EventBridge';

/**
 * Interaction prompt: "[E] {label}" — rendered as DOM to avoid Phaser Text/WebGL bugs.
 * Fixed position at bottom center; WCAG contrast.
 */
export default function InteractionPrompt() {
  const [walk, setWalk] = useState<{ label: string; remaining: number } | null>(null);
  useEffect(
    () => EventBridge.subscribe('walk-status', (event) => setWalk(event.remaining ? event : null)),
    [],
  );
  const [tagged, setTagged] = useState(false);
  const [prompt, setPrompt] = useState<{ type: string; label?: string } | null>(null);

  useEffect(() => {
    let timeout: number | undefined;
    const clearTag = () => {
      window.clearTimeout(timeout);
      setTagged(false);
    };
    const onTag = () => {
      setTagged(true);
      timeout = window.setTimeout(clearTag, 3600);
    };
    const onInteractionAvailable = (payload?: { type?: string; label?: string }) => {
      clearTag();
      const { type, label } = payload ?? {};
      if (type) {
        setPrompt({ type, label });
      } else {
        setPrompt(null);
      }
    };
    EventBridge.on('interaction-available', onInteractionAvailable);
    EventBridge.on('haven-tag', onTag);
    return () => {
      EventBridge.off('interaction-available', onInteractionAvailable);
      EventBridge.off('haven-tag', onTag);
      window.clearTimeout(timeout);
    };
  }, []);

  if (walk)
    return (
      <div className="interaction-prompt" role="status">
        <button type="button" onClick={() => EventBridge.emit('cancel-walk')}>
          Walking to {walk.label} · <span aria-live="off">{walk.remaining} steps left</span> · Esc to stop
        </button>
      </div>
    );
  if (!prompt) return tagged ? (
    <div className="interaction-prompt" role="status">
      <span className="haven-caption">{prompts.tag}</span>
    </div>
  ) : null;

  const label = prompt.label ?? prompt.type;
  const displayText =
    prompt.type === 'pet' ? '[E] Pet Haven' :
    prompt.type === 'npc'
      ? `[E] Talk to ${label}`
      : prompt.type === 'book'
        ? `[E] Read book fragment: ${label}`
        : prompt.type === 'journal'
          ? `[E] Read ${label}`
          : prompt.type === 'map'
            ? `[E] Take area map: ${label}`
            : prompt.type === 'vault'
              ? `[E] Inspect ${label}`
              : prompt.type === 'transporter'
                ? `[E] Use ${label}`
                : `[E] Take ${label}`;

  return (
    <div className="interaction-prompt" role="status" aria-live="polite" aria-label={displayText}>
      <button
        type="button"
        onClick={() => {
          document.getElementById('game-controls')?.focus({ preventScroll: true });
          EventBridge.emit('input-action', { action: 'interact' });
        }}
      >
        <kbd>E</kbd>
        {displayText.slice(4)}
      </button>
    </div>
  );
}
