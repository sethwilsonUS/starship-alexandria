import { inject, track, type BeforeSendEvent } from '@vercel/analytics';
import { createVisit, PLAY_URL, type Measurement } from './visit';

declare global {
  interface Window {
    __launchEvents?: Measurement[];
  }
}

export function cleanURL(event: BeforeSendEvent): BeforeSendEvent {
  return { ...event, url: PLAY_URL };
}

let enabled = false;

/** The game has one route. Install the Next.js client before requesting
 * Phaser so its queue can accept even the first loading milestone. */
export function installAnalytics() {
  if (enabled || process.env.NODE_ENV !== 'production' || process.env.NEXT_PUBLIC_E2E === '1'
    || process.env.NEXT_PUBLIC_VERCEL_ENV === 'preview' || navigator.webdriver
    || location.origin + location.pathname !== PLAY_URL) return;
  try {
    inject({
      framework: 'next',
      basePath: process.env.NEXT_PUBLIC_VERCEL_OBSERVABILITY_BASEPATH,
      beforeSend: cleanURL,
    }, process.env.NEXT_PUBLIC_VERCEL_OBSERVABILITY_CLIENT_CONFIG);
    enabled = true;
  } catch {
    // Play also works with trackers disabled.
  }
}

export const visit = createVisit((event) => {
  if (process.env.NEXT_PUBLIC_E2E === '1') {
    (window.__launchEvents ??= []).push(event);
  } else if (enabled) {
    track(event.name, event.properties);
  }
});
