import { EXPEDITION_THEME_IDS, type ThemeId } from '@/game/expeditions/types';

export const PLAY_URL = 'https://starship-alexandria.vercel.app/';
export type Entry = 'begin' | 'resume';
export type FilmExit = 'completed' | 'skipped' | 'failed';
type LoadPath = 'direct' | 'phone_continue';
type Milestone = 'game_load_started' | 'game_ready' | 'game_load_failed' | 'game_started'
  | 'first_landing' | 'first_recovery' | 'productive_return' | 'haven_petted' | 'save_warning'
  | 'phone_preview' | 'phone_film_played' | 'phone_link_copied'
  | 'opening_start' | 'opening_end' | 'deck_playable' | 'visit_to_play';
export type Measurement = { name: Milestone; properties?: Record<string, string> };

const bands = [
  [250, 'under_250ms'], [500, '250_499ms'], [1000, '500_999ms'], [2000, '1_2s'],
  [5000, '2_5s'], [10000, '5_10s'], [20000, '10_20s'], [30000, '20_30s'], [60000, '30_60s'],
] as const;

export function durationBand(ms: number) {
  if (!Number.isFinite(ms) || ms < 0) return 'unknown';
  return bands.find(([limit]) => ms < limit)?.[1] ?? '60s_plus';
}

/** One document, including every expedition and React remount in it.
 * The only inputs from the world are site keys and confirmed milestones.
 */
export function createVisit(send: (event: Measurement) => void, now = () => performance.now()) {
  const sent = new Set<Milestone>();
  let entry: Entry | undefined;
  let origin = 0;
  let path: LoadPath = 'direct';
  let interrupted = false;
  let accepted = 0;
  let exit: { time: number; path: Entry | FilmExit } | undefined;
  let bufferingSince: number | undefined;
  let stalled = 0;

  function once(name: Milestone, properties?: Record<string, string>) {
    if (sent.has(name)) return;
    sent.add(name);
    try {
      send(properties ? { name, properties } : { name });
    } catch {
      // A blocked tracker must never block boarding, recovery or saving.
    }
  }

  const band = (ms: number) => interrupted ? 'unknown' : durationBand(ms);
  function stopBuffering() {
    if (bufferingSince === undefined) return;
    stalled += now() - bufferingSince;
    bufferingSince = undefined;
  }

  function siteEvent(name: 'first_landing' | 'first_recovery', site: ThemeId | null) {
    if (entry && site && EXPEDITION_THEME_IDS.includes(site)) once(name, { entry, site });
  }

  return {
    interrupt() { interrupted = true; },
    preview() { once('phone_preview'); },
    copied() { once('phone_link_copied'); },
    previewPlaying() { once('phone_film_played'); },
    load(route: LoadPath) {
      if (sent.has('game_load_started')) return;
      path = route;
      if (path === 'phone_continue') {
        origin = now();
        interrupted = false; // Time away before the override was outside this interval.
      }
      once('game_load_started');
    },
    ready() { once('game_ready', { path, bucket: band(now() - origin) }); },
    loadFailed() { once('game_load_failed'); },
    saveWarning() { once('save_warning'); },
    start(mode: Entry, film: boolean) {
      if (entry) return;
      entry = mode;
      accepted = now();
      if (!film) exit = { time: accepted, path: mode };
      once('game_started', { entry });
    },
    presented() {
      if (!entry || exit) return;
      once('opening_start', { outcome: 'playing', bucket: band(now() - accepted) });
      stopBuffering();
    },
    waiting() {
      if (sent.has('opening_start') && !exit) bufferingSince ??= now();
    },
    paused: stopBuffering,
    finishFilm(outcome: FilmExit, blocked = false) {
      if (!entry || exit) return;
      exit = { time: now(), path: outcome };
      stopBuffering();
      once('opening_start', {
        outcome: blocked ? 'blocked' : outcome === 'skipped' ? 'skipped' : 'failed',
        bucket: band(exit.time - accepted),
      });
      once('opening_end', {
        outcome,
        stall_bucket: !interrupted && stalled === 0 ? 'zero' : band(stalled),
      });
    },
    playable() {
      if (!entry || !exit) return;
      const time = now();
      once('deck_playable', { path: exit.path, bucket: band(time - exit.time) });
      once('visit_to_play', { entry, bucket: band(time - origin) });
    },
    landed(site: ThemeId | null) { siteEvent('first_landing', site); },
    recovered(site: ThemeId | null) { siteEvent('first_recovery', site); },
    returned() { if (entry) once('productive_return', { entry }); },
    petted() { if (entry) once('haven_petted'); },
  };
}
