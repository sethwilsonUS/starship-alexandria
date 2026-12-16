/** The warning is counted when presented, even if the observer starts later. */
let shown = false;
const listeners = new Set<() => void>();

function notify(listener: () => void) {
  try {
    listener();
  } catch {
    // Optional observers must never interrupt play.
  }
}

export function onSaveWarning(listener: () => void): () => void {
  if (shown) notify(listener);
  else listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function hasShownSaveWarning() {
  return shown;
}

export function markSaveWarningShown() {
  if (shown) return;
  shown = true;
  listeners.forEach(notify);
  listeners.clear();
}
