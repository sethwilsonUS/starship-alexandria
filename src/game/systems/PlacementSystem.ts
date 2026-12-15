import type { Position } from '@/types/game';

export interface RoomContentSummary {
  books: number;
  journals: number;
  npcs: string[];
  maps: number;
  vault?: string;
}

type NamedRoomContentType = 'npc' | 'vault';
export type RoomContentType = 'book' | 'journal' | 'map' | NamedRoomContentType;

export function tileKey(position: Position): string {
  return `${position.x},${position.y}`;
}

export function reserveTile(reserved: Set<string>, position: Position): boolean {
  const key = tileKey(position);
  if (reserved.has(key)) return false;
  reserved.add(key);
  return true;
}

export function createRoomContentSummary(): RoomContentSummary {
  return { books: 0, journals: 0, npcs: [], maps: 0 };
}

export function summarizeRoomContent(
  summaries: Map<string, RoomContentSummary>,
  zoneId: string,
  type: Exclude<RoomContentType, NamedRoomContentType>
): void;
export function summarizeRoomContent(
  summaries: Map<string, RoomContentSummary>,
  zoneId: string,
  type: NamedRoomContentType,
  name: string
): void;
export function summarizeRoomContent(
  summaries: Map<string, RoomContentSummary>,
  zoneId: string,
  type: RoomContentType,
  name?: string
): void {
  if (!summaries.has(zoneId)) {
    summaries.set(zoneId, createRoomContentSummary());
  }

  const summary = summaries.get(zoneId)!;
  if (type === 'book') summary.books += 1;
  if (type === 'journal') summary.journals += 1;
  if (type === 'map') summary.maps += 1;
  if (type === 'npc' || type === 'vault') {
    if (!name) throw new Error(type === 'npc' ? 'NPC room content requires an npcName' : 'Vault requires a name');
    if (type === 'npc') summary.npcs.push(name);
    else summary.vault = name;
  }
}
