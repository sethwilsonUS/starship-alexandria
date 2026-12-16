import type { Interactive, Position } from '@/types/game';
import type { ThemeId } from '@/game/expeditions/types';
import type { RoomContentSummary } from '@/game/systems/PlacementSystem';
import {
  bearings, bookCount, journalCount, labelId, lastWholeNumber, mapIntro, prompts, remainingText, totalText, vaultCue,
} from './navigationScript.mjs';

export interface NavigationLine {
  text: string;
  voiceLineId: string[];
}

/** A collection count is one take. Long routes can also use a round
 * hundred or thousand followed by a remainder, never digit by digit. */
function numberClips(n: number): string[] {
  if (n <= lastWholeNumber) return ['nav.number.' + n];
  const scale = n >= 1000 ? 1000 : 100;
  const remainder = n % scale;
  return ['nav.number.' + (n - remainder), ...(remainder ? numberClips(remainder) : [])];
}

function landmarkClips({ type, id, bookId, label = type }: Interactive): string[] {
  switch (type) {
    case 'book':
      return [...(bookId ? ['nav.book.' + bookId] : []), 'nav.fragment.' + id];
    case 'journal':
      return [id.startsWith('clue-vault-') ? labelId('clue', label) : 'nav.journal.' + id];
    case 'vault':
      return [labelId('vault', label)];
    case 'npc':
      return ['nav.npc.' + id];
    case 'map':
      return ['nav.map'];
    case 'transporter':
      return ['nav.pad'];
  }
}

export function bearing(a: Position, b: Position) {
  const x = b.x - a.x,
    y = b.y - a.y;
  if (!x && !y) return 'Here';
  return bearings[(Math.round((Math.atan2(y, x) * 4) / Math.PI) + 8) % 8];
}

export function vaultApproach(item: Interactive, opened: boolean, player: Position): NavigationLine {
  const cue = vaultCue(item.label ?? 'vault', opened);
  const direction = bearing(player, { x: item.gridX, y: item.gridY });
  return {
    text: cue.text + ', ' + direction,
    voiceLineId: [cue.lineId, labelId('bearing', direction)],
  };
}

export function interactionAnnouncement(item: Interactive, approach?: NavigationLine): NavigationLine {
  const { type } = item;
  if (type === 'vault' && approach) {
    return { text: approach.text + '. ' + prompts.interact, voiceLineId: [...approach.voiceLineId, 'nav.interact'] };
  }
  const label = type === 'map' ? prompts.map : type === 'transporter' ? prompts.pad : (item.label ?? type);
  const hint = type === 'npc' ? 'talk' : type === 'transporter' ? 'beam' : 'interact';
  const prefix = type === 'book' || type === 'journal' ? type : undefined;
  return {
    text: (prefix ? prompts[prefix] + ': ' : '') + label + '. ' + prompts[hint],
    voiceLineId: [...(prefix ? ['nav.' + prefix] : []), ...landmarkClips(item), 'nav.' + hint],
  };
}

/** One request keeps the room name and all contents together as the player walks. */
export function roomAnnouncement(
  name: string, contents?: RoomContentSummary, vaultOpened = false,
): NavigationLine & { inventory?: string } {
  const parts: string[] = [];
  const roomId = labelId('room', name);
  const clips: string[] = [];
  if (contents?.books) {
    parts.push(bookCount(contents.books));
    clips.push('nav.books.' + contents.books);
  }
  if (contents?.journals) {
    parts.push(journalCount(contents.journals));
    clips.push('nav.journals.' + contents.journals);
  }
  if (contents?.vault) {
    const cue = vaultCue(contents.vault, vaultOpened);
    parts.push(cue.text);
    clips.push(cue.lineId);
  }
  if (contents?.npcs.length) {
    parts.push(contents.npcs.join(' and '));
    contents.npcs.forEach((npc, index) => {
      if (index) clips.push('nav.and');
      clips.push(labelId('person', npc));
    });
  }
  if (contents?.maps) {
    parts.push(prompts.map.toLowerCase());
    clips.push('nav.map');
  }
  if (!parts.length) return { text: name + '.', voiceLineId: [roomId] };
  const inventory = prompts.contains + ' ' + parts.join(', ') + '.';
  return {
    inventory,
    text: name + '. ' + inventory,
    voiceLineId: [roomId, 'nav.contains', ...clips],
  };
}

export function chartIntro(theme: ThemeId | null, title: string, location: string): NavigationLine {
  return {
    text: mapIntro(title) + ' ' + location + '. ' + prompts.routes,
    voiceLineId: ['nav.chart.' + (theme ?? 'expedition'), labelId('room', location), 'nav.routes'],
  };
}

export function routeDistance(steps: number | undefined) {
  if (steps === undefined) return prompts.unreachable;
  return steps === 1 ? prompts.nearby : steps + ' ' + prompts.steps;
}

export function routeAnnouncement(
  stop: { name: string; detail: string; path: { length: number } | null; landmark?: Interactive },
  direction: string,
): NavigationLine {
  const steps = stop.path?.length;
  const distance = steps === undefined
    ? ['nav.unreachable']
    : steps === 1 ? ['nav.nearby'] : [...numberClips(steps), 'nav.steps'];
  return {
    text: [stop.name, stop.detail, direction, routeDistance(steps)].join('. '),
    voiceLineId: [
      ...(stop.landmark ? landmarkClips(stop.landmark) : [labelId('room', stop.name)]),
      labelId('detail', stop.detail),
      labelId('bearing', direction),
      ...distance,
    ],
  };
}

export function statusAnnouncement({
  remaining, pending, recovered, total, percent,
}: {
  remaining: number;
  pending: 'waiting' | 'inside' | null;
  recovered: number;
  total: number;
  percent: number;
}): NavigationLine {
  const parts = [remainingText(remaining)];
  const voiceLineId = ['nav.remaining.' + remaining];
  if (pending) {
    parts.push(prompts[pending]);
    voiceLineId.push('nav.' + pending);
  }
  parts.push(prompts.collection + ': ' + recovered + ' ' + totalText(total));
  parts.push(prompts.explored + ': ' + percent + ' ' + prompts.percent + '.');
  voiceLineId.push(
    'nav.collection', ...numberClips(recovered), 'nav.total.' + total,
    'nav.explored', ...numberClips(percent), 'nav.percent',
  );
  return { text: parts.join(' ... '), voiceLineId };
}
