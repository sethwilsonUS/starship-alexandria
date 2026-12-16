import { describe, expect, it } from 'vitest';
import { narrationContent } from '../../../../scripts/lib/narration-lines.mjs';
import { navigationLines } from '../../../../scripts/lib/navigation-lines.mjs';
import { MAP_HEIGHT, MAP_WIDTH } from '@/config/gameConfig';
import { EXPEDITION_THEMES } from '@/game/expeditions/themes';
import type { Interactive } from '@/types/game';
import type { BookYaml, JournalYaml, NPCYaml } from '@/utils/contentLoader';
import {
  chartIntro, interactionAnnouncement, roomAnnouncement, routeAnnouncement, statusAnnouncement, vaultApproach,
  type NavigationLine,
} from '../navigationNarration';
import { bearings, mapDetails } from '../navigationScript.mjs';

const { books, journals, npcs, sites } = narrationContent();
const lines = navigationLines({ books, journals, npcs, sites });
const script = new Map(lines.map(({ lineId, text }) => [lineId, text]));
const words = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu);

// Verify the words, not just the existence of each recording. Two clipped
// titles can convey the wrong landmark even if both have valid IDs.
function check({ text, voiceLineId }: NavigationLine) {
  const transcript = voiceLineId.map((id) => {
    const part = script.get(id);
    if (!part) throw new Error('Missing recording ' + id);
    return part;
  });
  expect(words(transcript.join(' ')), text).toEqual(words(text));
}

describe('navigation recordings', () => {
  it('covers every chart intro, room and list of contents', () => {
    check(chartIntro(null, 'Expedition', 'a passage'));
    for (const site of Object.values(EXPEDITION_THEMES)) {
      for (const name of site.roomNames) {
        check(chartIntro(site.id, site.title, name));
        check(roomAnnouncement(name));
        for (const detail of [mapDetails.current, mapDetails.visited, mapDetails.unvisited]) {
          check(routeAnnouncement({ name, detail, path: [] }, 'Here'));
        }
      }
      const people = (npcs as NPCYaml[]).filter(({ id }) => site.npcIds.includes(id)).map((n) => n.name);
      for (let books = 0; books <= 4; books++) {
        for (let journals = 0; journals <= 2; journals++) {
          check(roomAnnouncement(site.roomNames[0], { books, journals, npcs: people, maps: 1, vault: site.vault?.label }));
        }
      }
    }
  });

  it('announces each named vault in both states without adding a fragment to the floor', () => {
    for (const site of Object.values(EXPEDITION_THEMES)) {
      const contents = { books: 0, journals: 0, npcs: [], maps: 0, vault: site.vault?.label };
      const name = site.roomNames[0];
      if (!site.vault) {
        expect(roomAnnouncement(name, contents)).toEqual(roomAnnouncement(name));
        continue;
      }
      const { label } = site.vault;
      for (const opened of [false, true]) {
        const room = roomAnnouncement(name, contents, opened);
        expect(room.text).toBe(name + '. ' + room.inventory);
        expect(room.text).toBe(name + '. Contains ' + (opened ? 'an open ' : 'a locked ') + label.toLowerCase() + '.');
        check(room);
        const item = { type: 'vault', id: 'safe', label, gridX: 4, gridY: 5 } as const;
        check(interactionAnnouncement(item, vaultApproach(item, opened, { x: 3, y: 5 })));
      }
    }
  });

  it('uses the same titles and names at a pickup and on the text map', () => {
    function landmark(item: Omit<Interactive, 'gridX' | 'gridY'>) {
      const landmark = { ...item, gridX: 0, gridY: 0 };
      check(interactionAnnouncement(landmark));
      if (item.type === 'map') return;
      const stop = { name: item.label!, detail: mapDetails[item.type], landmark, path: [{ x: 0, y: 0 }] };
      check(routeAnnouncement(stop, 'North'));
      if (item.type === 'vault') check(routeAnnouncement({ ...stop, detail: mapDetails.opened }, 'North'));
    }
    landmark({ type: 'map', id: 'area-map' });
    landmark({ type: 'transporter', id: 'transporter-7993', label: 'Transporter pad' });
    for (const { id, vault } of Object.values(EXPEDITION_THEMES)) {
      if (!vault) continue;
      landmark({ type: 'vault', id: 'vault-' + id + '-7993', label: vault.label });
      landmark({ type: 'journal', id: 'clue-vault-' + id + '-7993', label: vault.clueLabel });
    }
    for (const { id, title } of journals as JournalYaml[]) landmark({ type: 'journal', id, label: title });
    for (const { id, name, role } of npcs as NPCYaml[]) landmark({ type: 'npc', id, label: name + ', ' + role });
    for (const book of books as BookYaml[]) {
      for (const { id, label } of book.fragments) {
        landmark({ type: 'book', id, bookId: book.id, label: book.title + ': ' + label });
      }
    }
  });

  it('reads direction, distance and unreachable destinations, including winding routes', () => {
    const stop = { name: 'the nave', detail: mapDetails.visited };
    for (const bearing of [...bearings, 'Here']) {
      check(routeAnnouncement({ ...stop, path: null }, bearing));
      for (const length of [0, 1, 2, 59, 100, 155]) check(routeAnnouncement({ ...stop, path: { length } }, bearing));
    }
    for (let length = 156; length < MAP_HEIGHT * MAP_WIDTH; length++) {
      const line = routeAnnouncement({ ...stop, path: { length } }, 'East');
      const numbers = line.voiceLineId.filter((id) => id.startsWith('nav.number.'));
      expect(numbers.reduce((n, id) => n + Number(script.get(id)), 0)).toBe(length);
    }
  });

  it('announces remaining books, pending vault pages, the full collection and exploration percentages', () => {
    const total = (books as BookYaml[]).reduce((n, book) => n + book.fragments.length, 0);
    for (let recovered = 0; recovered <= total; recovered++) {
      const pending = ([null, 'inside', 'waiting'] as const)[recovered % 3];
      check(statusAnnouncement({ remaining: recovered % 6, pending, recovered, total, percent: recovered % 101 }));
    }
  });

  it('directs the reader to speak quantities and chapters in context', () => {
    const inputs = new Map(lines.map(({ lineId, input }) => [lineId, input]));
    expect(inputs.get('nav.number.0')).toBe('zero.');
    expect(inputs.get('nav.number.149')).toBe('one hundred forty-nine.');
    expect(inputs.get('nav.fragment.bible-1corinthians-13')).toBe('Charity, First Corinthians thirteen.');
    expect(inputs.get('nav.fragment.tempest-act-4')).toBe('Our Revels, Act four, Scene one.');
    expect(inputs.get('nav.fragment.dickinson-robin')).toContain('If I Can Stop');
  });
});
