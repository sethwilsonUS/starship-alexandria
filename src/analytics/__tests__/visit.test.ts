import { describe, expect, it, vi } from 'vitest';
import { cleanURL } from '../browser';
import { createVisit, durationBand, PLAY_URL, type Measurement } from '../visit';

function fixture() {
  let time = 0;
  const events: Measurement[] = [];
  const visit = createVisit((event) => events.push(event), () => time);
  return { visit, events, advance(ms: number) { time += ms; } };
}

describe('anonymous visits', () => {
  it('keeps a single entry and records only confirmed milestones on their actual sites', () => {
    const { visit, events, advance } = fixture();
    visit.petted();
    visit.recovered('school');
    visit.load('direct');
    advance(1_300);
    visit.load('phone_continue');
    visit.ready();
    visit.start('begin', false);
    visit.start('resume', false);
    visit.landed(null);
    visit.landed('private' as 'library');
    visit.landed('theatre');
    visit.landed('library');
    for (let i = 0; i < 3; i++) {
      visit.ready();
      visit.saveWarning();
      visit.petted();
      visit.recovered('library');
      visit.returned();
    }
    expect(events).toEqual([
      { name: 'game_load_started' },
      { name: 'game_ready', properties: { path: 'direct', bucket: '1_2s' } },
      { name: 'game_started', properties: { entry: 'begin' } },
      { name: 'first_landing', properties: { entry: 'begin', site: 'theatre' } },
      { name: 'save_warning' },
      { name: 'haven_petted' },
      { name: 'first_recovery', properties: { entry: 'begin', site: 'library' } },
      { name: 'productive_return', properties: { entry: 'begin' } },
    ]);
  });

  it('keeps preview dwell outside startup, and guide dwell outside the handoff', () => {
    const { events, visit, advance } = fixture();
    for (let i = 0; i < 2; i++) {
      visit.preview();
      visit.copied();
      visit.previewPlaying();
    }
    advance(70_000);
    visit.interrupt();
    visit.load('phone_continue');
    advance(3_000);
    visit.ready();
    advance(30_000);
    visit.start('resume', false);
    advance(340);
    visit.playable();
    visit.playable();
    expect(events).toEqual([
      { name: 'phone_preview' }, { name: 'phone_link_copied' }, { name: 'phone_film_played' },
      { name: 'game_load_started' },
      { name: 'game_ready', properties: { path: 'phone_continue', bucket: '2_5s' } },
      { name: 'game_started', properties: { entry: 'resume' } },
      { name: 'deck_playable', properties: { path: 'resume', bucket: '250_499ms' } },
      { name: 'visit_to_play', properties: { entry: 'resume', bucket: '30_60s' } },
    ]);
  });

  it('times film start, actual buffering, and input delay separately', () => {
    const { visit, events, advance } = fixture();
    visit.start('begin', true);
    visit.waiting();
    advance(900);
    visit.presented();
    advance(5_000);
    visit.waiting();
    advance(400);
    visit.waiting();
    advance(200);
    visit.paused();
    advance(10_000);
    visit.presented();
    visit.waiting();
    advance(550);
    visit.finishFilm('skipped');
    visit.finishFilm('completed');
    advance(1_500);
    visit.playable();
    expect(events.slice(1)).toEqual([
      { name: 'opening_start', properties: { outcome: 'playing', bucket: '500_999ms' } },
      { name: 'opening_end', properties: { outcome: 'skipped', stall_bucket: '1_2s' } },
      { name: 'deck_playable', properties: { path: 'skipped', bucket: '1_2s' } },
      { name: 'visit_to_play', properties: { entry: 'begin', bucket: '10_20s' } },
    ]);
  });

  it('records continuous playback as zero buffering, even with an intentional pause', () => {
    const { visit, events, advance } = fixture();
    visit.start('begin', true);
    visit.presented();
    visit.paused();
    advance(5_000);
    visit.presented();
    advance(24_200);
    visit.finishFilm('completed');
    visit.playable();
    expect(events[2].properties).toEqual({ outcome: 'completed', stall_bucket: 'zero' });
    expect(events[3].properties).toEqual({ path: 'completed', bucket: 'under_250ms' });
  });

  it.each(['skipped', 'failed', 'blocked'] as const)('distinguishes %s before any frame', (reason) => {
    const { visit, events } = fixture();
    visit.start('begin', true);
    visit.playable();
    visit.finishFilm(reason === 'blocked' ? 'failed' : reason, reason === 'blocked');
    visit.presented();
    visit.playable();
    expect(events[1].properties?.outcome).toBe(reason);
    expect(events).toHaveLength(5);
  });

  it('retains counts but excludes an interrupted visit from latency samples', () => {
    const { events, visit } = fixture();
    visit.load('direct');
    visit.interrupt();
    visit.ready();
    visit.start('begin', true);
    visit.presented();
    visit.finishFilm('skipped');
    visit.playable();
    expect(events.flatMap(({ properties }) => Object.entries(properties ?? {})
      .filter(([key]) => key.endsWith('bucket')).map(([, value]) => value))).toEqual(Array(5).fill('unknown'));
  });

  it('never propagates sender failures and never retries events under repeat delivery', () => {
    const send = vi.fn(() => { throw new Error('blocked'); });
    const visit = createVisit(send);
    visit.load('direct');
    visit.loadFailed();
    visit.loadFailed();
    visit.saveWarning();
    expect(send).toHaveBeenCalledTimes(3);
    expect(send).toHaveBeenCalledWith({ name: 'game_load_failed' });
  });

  it('strips all path, query and fragment data before delivery', () => {
    for (const type of ['pageview', 'event'] as const) {
      expect(cleanURL({ type, url: PLAY_URL + '?seed=private#title' })).toEqual({ type, url: PLAY_URL });
    }
  });

  it('uses bounded half-open intervals with no exact timestamps', () => {
    expect([-1, NaN, 0, 249, 250, 500, 1000, 2000, 5000, 10000, 20000, 30000, 60000].map(durationBand))
      .toEqual(['unknown', 'unknown', 'under_250ms', 'under_250ms', '250_499ms', '500_999ms',
        '1_2s', '2_5s', '5_10s', '10_20s', '20_30s', '30_60s', '60s_plus']);
  });
});
