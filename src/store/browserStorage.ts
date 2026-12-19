import { create } from 'zustand';
import {
  isSupportedSave,
  migratePersistedSave,
  readSavedSettings,
  type SaveV8,
} from './saveMigration';

const STORAGE_KEY = 'starship-alexandria-save';
type SaveProblem = 'unavailable' | 'unreadable' | 'unchanged';
export const useSaveProblem = create<SaveProblem | null>(() => null);

// A null value means the key was absent. Undefined means we never read it.
let original: string | null | undefined;
let lastWritten: string | undefined;

export function loadBrowserSave() {
  if (typeof window === 'undefined' || useSaveProblem.getState()) return null;
  try {
    original = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    useSaveProblem.setState('unavailable');
    return null;
  }
  if (original === null) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(original);
    if (isSupportedSave(parsed)) return migratePersistedSave(parsed.state, parsed.version);
  } catch {
    // Malformed JSON and migration failures both protect the original bytes.
  }
  useSaveProblem.setState('unreadable');
  // A damaged shelf may still contain usable accessibility preferences.
  if (parsed && typeof parsed === 'object' && 'state' in parsed) {
    const { state } = parsed;
    if (state && typeof state === 'object' && 'settings' in state) {
      return { settings: readSavedSettings(state.settings) };
    }
  }
  return null;
}

/** A confirmed New Game replaces just this key in one operation. Never erase first. */
export function writeBrowserSave(state: SaveV8, reset = false): boolean {
  if (typeof window === 'undefined') return true;
  if (original === undefined || (useSaveProblem.getState() && !reset)) return false;

  try {
    const encoded = JSON.stringify({ state, version: state.schemaVersion });
    if (!reset && encoded === lastWritten) return true;
    // Don't overwrite a newer save from another tab or a different build.
    const current = window.localStorage.getItem(STORAGE_KEY);
    if (current !== original) {
      useSaveProblem.setState('unchanged');
      return false;
    }
    window.localStorage.setItem(STORAGE_KEY, encoded);
    lastWritten = original = encoded;
    if (reset) useSaveProblem.setState(null);
    return true;
  } catch {
    if (!useSaveProblem.getState()) useSaveProblem.setState(original === null ? 'unavailable' : 'unchanged');
    return false;
  }
}
