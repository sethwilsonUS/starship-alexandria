import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGameStore } from '@/store/gameStore';
import { createIntercom, intercomMode } from '../intercom';
import announcements from '../../../../public/content/captain.json';

const interval = 300_000;

describe('library deck intercom', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('keeps the captain out of transit, utilities, dialogue and expeditions', () => {
    const { player, session, settings } = useGameStore.getState();
    const state = {
      ...useGameStore.getState(),
      session: { ...session, launchGateOpen: false, contentReady: true },
    };
    const mode = (overrides: Partial<typeof session>) =>
      intercomMode({ ...state, session: { ...state.session, ...overrides } }, true, false);
    expect(mode({})).toBe('deck');
    expect(mode({ launchGateOpen: true })).toBe('away');
    expect(mode({ gamePhase: 'departing' })).toBe('away');
    expect(mode({ gamePhase: 'dialogue' })).toBe('paused');
    expect(mode({ gamePhase: 'mission-select' })).toBe('paused');
    expect(mode({ activeUtility: 'settings' })).toBe('paused');
    expect(mode({ activeUtility: 'how-to' })).toBe('paused');
    expect(mode({ activeUtility: 'archive' })).toBe('browsing');
    expect(mode({ gamePhase: 'reading' })).toBe('browsing');
    expect(intercomMode(state, false, false)).toBe('paused');
    expect(intercomMode(state, true, true)).toBe('paused');
    expect(intercomMode({ ...state, settings: { ...settings, intercomEnabled: false } }, true, false)).toBe('away');
    expect(intercomMode({ ...state, player: { ...player, currentMapId: 'earth' } }, true, false)).toBe('away');
  });

  it('leaves time to read the caption even when the recording arrives late', () => {
    const caption = vi.fn();
    const setMode = createIntercom(caption, (_id, start) => {
      const loading = setTimeout(() => start(16_000), 3500);
      return () => clearTimeout(loading);
    });
    setMode('deck');
    vi.advanceTimersByTime(interval + 3500 + 16_000);
    expect(caption).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(2000);
    expect(caption).toHaveBeenLastCalledWith('');
  });

  it('counts five active minutes, pauses on blur and drops any backlog on departure', () => {
    const caption = vi.fn();
    const cancel = vi.fn();
    const play = vi.fn(() => cancel);
    const setMode = createIntercom(caption, play);
    setMode('deck');
    vi.advanceTimersByTime(100_000);
    setMode('paused');
    vi.advanceTimersByTime(2 * interval);
    setMode('deck');
    vi.advanceTimersByTime(199_999);
    expect(play).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(play).toHaveBeenCalledOnce();
    expect(caption).toHaveBeenCalledWith(expect.any(String));
    setMode('paused');
    expect(caption).toHaveBeenLastCalledWith('');
    expect(cancel).toHaveBeenCalledOnce();
    setMode('browsing');
    vi.advanceTimersByTime(2 * interval);
    setMode('away');
    setMode('deck');
    vi.advanceTimersByTime(interval - 1);
    expect(play).toHaveBeenCalledOnce();
    setMode('away');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('waits for a clear voice channel after a long read and delivers just one message', () => {
    const caption = vi.fn();
    const cancel = vi.fn();
    const play = vi.fn<() => (() => void) | null>(() => cancel).mockReturnValueOnce(null);
    const setMode = createIntercom(caption, play);
    setMode('browsing');
    vi.advanceTimersByTime(4 * interval);
    expect(play).not.toHaveBeenCalled();
    setMode('deck');
    vi.advanceTimersByTime(999);
    expect(caption).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(caption).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(16_000);
    expect(caption).toHaveBeenLastCalledWith('');
    expect(cancel).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(interval - 16_001);
    expect(caption).toHaveBeenCalledTimes(2);
  });

  it('rotates every line before repeating, even across trips, with Red on the second call', () => {
    const played: string[] = [];
    const setMode = createIntercom(() => {}, (id) => {
      played.push(id);
      return () => {};
    });
    const ids = Object.keys(announcements).map((key) => 'npc.captain.' + key);
    for (let i = 0; i < ids.length + 1; i++) {
      setMode('deck');
      vi.advanceTimersByTime(interval);
      setMode('away');
    }
    expect(played[1]).toBe('npc.captain.council');
    expect(played.slice(0, -1).sort()).toEqual(ids.sort());
    expect(played.at(-1)).not.toBe(played.at(-2));
  });
});
