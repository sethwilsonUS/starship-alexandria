import { describe, expect, it } from 'vitest';
import { RNG as RotRng } from 'rot-js';
import { MAP_HEIGHT, MAP_WIDTH } from '@/config/gameConfig';
import {
  DEFAULT_FRAGMENT_CATALOG,
  EXPEDITION_THEME_IDS,
  EXPEDITION_THEMES,
  TRANSPORTER_ORDER,
  chooseSurpriseTheme,
  generateExpedition,
  type GeneratedExpedition,
  type Point,
  type ThemeId,
} from '..';

function pointKey(point: Point): string {
  return `${point.x},${point.y}`;
}

function reachableWithoutBlockers(expedition: GeneratedExpedition): Set<string> {
  const blocked = new Set(
    expedition.entities
      .filter((entity) => entity.blocksMovement)
      .map((entity) => pointKey(entity.position))
  );
  if (expedition.vault) blocked.add(pointKey(expedition.vault.position));

  const reached = new Set<string>();
  const queue: Point[] = [expedition.spawn];
  reached.add(pointKey(expedition.spawn));

  for (let index = 0; index < queue.length; index += 1) {
    const point = queue[index];
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) {
      const next = { x: point.x + dx, y: point.y + dy };
      const cell = expedition.cells[next.y]?.[next.x];
      const key = pointKey(next);
      if (!cell?.walkable || blocked.has(key) || reached.has(key)) continue;
      reached.add(key);
      queue.push(next);
    }
  }

  return reached;
}

function hasReachableNeighbor(point: Point, reached: Set<string>): boolean {
  return [[0, -1], [1, 0], [0, 1], [-1, 0]].some(
    ([dx, dy]) => reached.has(`${point.x + dx},${point.y + dy}`)
  );
}

function areCardinallyAdjacent(left: Point, right: Point): boolean {
  return Math.abs(left.x - right.x) + Math.abs(left.y - right.y) === 1;
}

const neighborhoods = ['school', 'library', 'rec', 'depot'] as const;

describe('expedition theme registry', () => {
  it('describes the twelve mission-picker destinations', () => {
    expect(EXPEDITION_THEME_IDS).toEqual([
      'scriptorium',
      'cathedral',
      'university',
      'gardens',
      'harbor', 'theatre', 'observatory', 'caravan',
      ...neighborhoods,
    ]);

    for (const id of EXPEDITION_THEME_IDS) {
      const theme = EXPEDITION_THEMES[id];
      expect(theme.id).toBe(id);
      expect(theme.title.length).toBeGreaterThan(8);
      expect(theme.description.length).toBeGreaterThan(20);
      expect(theme.roomNames.length).toBeGreaterThanOrEqual(5);
      expect(theme.npcIds).toHaveLength(2);
      if (neighborhoods.some((site) => site === id)) {
        expect(theme.vault).toBeUndefined();
        continue;
      }
      expect(theme.vault?.contentId).toContain(id);
      expect(theme.vault?.clueContentId).toContain(id);
      expect(theme.vault?.label.length).toBeGreaterThan(5);
    }
  });

  it('shows each registered destination exactly once on the transporter', () => {
    expect([...TRANSPORTER_ORDER].sort()).toEqual([...EXPEDITION_THEME_IDS].sort());
  });

  it('chooses Surprise Me deterministically without immediately repeating', () => {
    expect(chooseSurpriseTheme('same-seed', 'cathedral')).toBe(
      chooseSurpriseTheme('same-seed', 'cathedral')
    );

    for (const previousThemeId of EXPEDITION_THEME_IDS) {
      expect(chooseSurpriseTheme('alexandria', previousThemeId)).not.toBe(previousThemeId);
    }
  });
});

describe('generateExpedition', () => {
  it('returns the same complete expedition for the same seed', () => {
    const input = {
      seed: 'the-road-goes-ever-on',
      themeId: 'scriptorium' as const,
      collectedFragmentIds: ['inferno-canto-1'],
    };

    expect(generateExpedition(input)).toEqual(generateExpedition(input));
  });

  it('does not disturb rot-js global random state', () => {
    const originalSeed = RotRng.getSeed();
    const originalState = RotRng.getState();

    generateExpedition({
      seed: 'speak-friend-and-enter',
      themeId: 'gardens',
      collectedFragmentIds: [],
    });

    expect(RotRng.getSeed()).toBe(originalSeed);
    expect(RotRng.getState()).toEqual(originalState);
  });

  it('keeps topology and placement coordinates stable when collection state changes', () => {
    const fresh = generateExpedition({
      seed: 'cosmetic-stream-independence',
      themeId: 'university',
      collectedFragmentIds: [],
    });
    const returning = generateExpedition({
      seed: 'cosmetic-stream-independence',
      themeId: 'university',
      collectedFragmentIds: ['frankenstein-chapter-4'],
    });

    expect(returning.cells).toEqual(fresh.cells);
    expect(returning.zones).toEqual(fresh.zones);
    expect(returning.spawn).toEqual(fresh.spawn);
    expect(returning.extraction).toEqual(fresh.extraction);
    expect(returning.vault).not.toBeNull();
    expect(returning.vault?.position).toEqual(fresh.vault?.position);
    expect(returning.vault?.cluePosition).toEqual(fresh.vault?.cluePosition);
    expect(returning.vault?.code).toBe(fresh.vault?.code);
    expect(returning.entities.map((entity) => entity.position)).toEqual(
      fresh.entities.map((entity) => entity.position)
    );
  });

  it('falls back safely when the caller provides an empty content catalog', () => {
    const expedition = generateExpedition({
      seed: 'empty-archive',
      themeId: 'cathedral',
      collectedFragmentIds: ['unknown-fragment'],
      contentCatalog: {
        fragments: [],
        npcIdsByTheme: { cathedral: [] },
        journalIdsByTheme: { cathedral: [] },
      },
    });

    expect(expedition.entities.some((entity) => entity.kind === 'fragment')).toBe(false);
    expect(expedition.entities.some((entity) => entity.kind === 'npc')).toBe(false);
    expect(expedition.entities.some((entity) => entity.kind === 'clue')).toBe(true);
    expect(expedition.vault?.reward).toEqual({
      kind: 'lore',
      loreJournalId: null,
    });
  });

  it('uses the lore reward after every known excerpt is collected', () => {
    const contentCatalog = {
      fragments: [
        { id: 'only-fragment', themeIds: ['gardens' as const] },
      ],
    };
    const expedition = generateExpedition({
      seed: 'catalog-complete',
      themeId: 'gardens',
      collectedFragmentIds: ['only-fragment'],
      contentCatalog,
    });

    expect(expedition.vault?.reward.kind).toBe('lore');
    if (expedition.vault?.reward.kind === 'lore') {
      expect(expedition.vault?.reward.loreJournalId).toBe(EXPEDITION_THEMES.gardens.journalIds[0]);
    }
  });

  it('prefers an uncollected excerpt affiliated with the destination for the vault', () => {
    const expedition = generateExpedition({
      seed: 'affinity-before-generality',
      themeId: 'cathedral',
      collectedFragmentIds: [],
      contentCatalog: {
        fragments: [
          { id: 'garden-only', themeIds: ['gardens'] },
          { id: 'cathedral-text', themeIds: ['cathedral'] },
        ],
      },
    });

    expect(expedition.vault?.reward).toEqual({
      kind: 'fragment',
      fragmentId: 'cathedral-text',
    });
  });

  it.each(EXPEDITION_THEME_IDS)(
    '%s satisfies the generation contract across 250 seeds',
    (themeId) => {
      for (let seedNumber = 0; seedNumber < 250; seedNumber += 1) {
        const expedition = generateExpedition({
          seed: `${themeId}-fuzz-${seedNumber}`,
          themeId,
          collectedFragmentIds: [],
        });
        assertExpeditionContract(expedition, themeId);
      }
    },
    60_000
  );

  it.each(neighborhoods)('%s has only loose books, with local picks first and no phantom last reward', (themeId) => {
    const input = { seed: 'paperback-exchange', themeId, collectedFragmentIds: [] };
    const site = generateExpedition(input);
    expect(generateExpedition(input)).toEqual(site);
    expect(site.vault).toBeNull();
    expect(site.zones.map((z) => z.name)).toEqual(EXPEDITION_THEMES[themeId].roomNames);
    const pool = DEFAULT_FRAGMENT_CATALOG.filter((f) => f.themeIds?.includes(themeId));
    expect(pool.length).toBeGreaterThan(4);
    for (const e of site.entities) {
      if (e.kind === 'fragment') expect(pool.some((f) => f.id === e.fragmentId)).toBe(true);
    }
    const almost = generateExpedition({ ...input, contentCatalog: { fragments: pool.slice(0, 1) } });
    expect(almost.entities.filter((e) => e.kind === 'fragment')).toMatchObject([{ fragmentId: pool[0].id }]);
    const empty = generateExpedition({ ...input, collectedFragmentIds: DEFAULT_FRAGMENT_CATALOG.map((f) => f.id) });
    expect(empty.entities.some((e) => e.kind === 'fragment' || e.kind === 'clue')).toBe(false);
    expect(empty.vault).toBeNull();
  });

  it('produces topology-specific spatial signatures', () => {
    const maps = Object.fromEntries(
      EXPEDITION_THEME_IDS.map((themeId) => [
        themeId,
        generateExpedition({ seed: 'topology-signature', themeId, collectedFragmentIds: [] }),
      ])
    ) as Record<ThemeId, GeneratedExpedition>;

    expect(maps.scriptorium.topology).toBe('digger');
    expect(maps.scriptorium.zones.some((zone) => zone.kind === 'scriptorium')).toBe(true);

    expect(maps.cathedral.topology).toBe('cross-plan');
    expect(maps.cathedral.zones.some((zone) => zone.kind === 'nave')).toBe(true);
    expect(maps.cathedral.zones.some((zone) => zone.kind === 'transept')).toBe(true);

    expect(maps.university.topology).toBe('courtyard');
    expect(maps.university.zones.some((zone) => zone.kind === 'courtyard')).toBe(true);

    expect(maps.gardens.topology).toBe('cellular');
    expect(maps.gardens.zones.filter((zone) => zone.kind === 'clearing').length).toBeGreaterThanOrEqual(4);

    expect(maps.school.zones[0].kind).toBe('hall');
    expect(maps.library.zones.filter((zone) => zone.kind === 'stacks')).toHaveLength(2);
    expect(maps.rec.cells.flat().some((cell) => cell.surface === 'water')).toBe(true);
    expect(maps.depot.zones.filter((zone) => zone.kind === 'platform')).toHaveLength(2);

    const fingerprints = new Set(
      Object.values(maps).map((expedition) =>
        expedition.cells
          .map((row) => row.map((cell) => (cell.walkable ? '1' : '0')).join(''))
          .join('\n')
      )
    );
    expect(fingerprints.size).toBe(EXPEDITION_THEME_IDS.length);
  });

  it.each(EXPEDITION_THEME_IDS)('%s varies its walkable layout between seeds', (themeId) => {
    const first = generateExpedition({
      seed: 'layout-variation-alpha',
      themeId,
      collectedFragmentIds: [],
    });
    const second = generateExpedition({
      seed: 'layout-variation-beta',
      themeId,
      collectedFragmentIds: [],
    });

    expect(walkabilityFingerprint(first)).not.toBe(walkabilityFingerprint(second));
  });
});

function walkabilityFingerprint(expedition: GeneratedExpedition): string {
  return expedition.cells
    .map((row) => row.map((cell) => (cell.walkable ? '1' : '0')).join(''))
    .join('\n');
}

function assertExpeditionContract(expedition: GeneratedExpedition, themeId: ThemeId): void {
  expect(expedition.themeId).toBe(themeId);
  expect(expedition.width).toBe(MAP_WIDTH);
  expect(expedition.height).toBe(MAP_HEIGHT);
  expect(expedition.cells).toHaveLength(MAP_HEIGHT);
  expect(expedition.cells.every((row) => row.length === MAP_WIDTH)).toBe(true);
  const cells = expedition.cells.flat();
  expect(
    cells.every((cell) =>
      cell.walkable
        ? !cell.opaque && cell.terrain !== 'wall' && cell.terrain !== 'rubble'
        : cell.opaque && (cell.terrain === 'wall' || cell.terrain === 'rubble')
    )
  ).toBe(true);
  expect(expedition.generation.attempts).toBeGreaterThanOrEqual(1);
  expect(expedition.generation.attempts).toBeLessThanOrEqual(20);
  expect(typeof expedition.generation.usedFallback).toBe('boolean');

  expect(expedition.cells[expedition.spawn.y][expedition.spawn.x].walkable).toBe(true);
  expect(expedition.cells[expedition.extraction.y][expedition.extraction.x].walkable).toBe(true);
  expect(pointKey(expedition.extraction)).toBe(pointKey(expedition.spawn));

  const occupied = new Set<string>([pointKey(expedition.spawn)]);
  for (const entity of expedition.entities) {
    expect(expedition.cells[entity.position.y]?.[entity.position.x]?.walkable).toBe(true);
    expect(occupied.has(pointKey(entity.position))).toBe(false);
    occupied.add(pointKey(entity.position));
  }
  const ids = expedition.entities.map((entity) => entity.id);
  expect(new Set(ids).size).toBe(ids.length);
  const { vault } = expedition;
  expect(Boolean(vault)).toBe(Boolean(EXPEDITION_THEMES[themeId].vault));
  if (vault) {
    expect(occupied.has(pointKey(vault.position))).toBe(false);
    expect(vault.code).toMatch(/^\d{4}$/);
    const clue = expedition.entities.find((entity) => entity.kind === 'clue');
    expect(clue?.vaultId).toBe(vault.id);
    expect(clue?.position).toEqual(vault.cluePosition);
    expect(clue?.zoneId).not.toBe(vault.zoneId);
  }

  const npcs = expedition.entities.filter((entity) => entity.kind === 'npc');
  expect(npcs.length).toBeGreaterThanOrEqual(1);
  expect(npcs.length).toBeLessThanOrEqual(2);
  expect(new Set(npcs.map((npc) => npc.npcId)).size).toBe(npcs.length);
  expect(npcs.every((npc) => EXPEDITION_THEMES[themeId].npcIds.includes(npc.npcId))).toBe(true);

  const fragments = expedition.entities.filter((entity) => entity.kind === 'fragment');
  expect(fragments.length).toBeGreaterThanOrEqual(2);
  expect(fragments.length).toBeLessThanOrEqual(4);
  if (themeId === 'scriptorium') {
    // Every possible loose page location needs a spoken room name for Martha.
    for (const fragment of fragments) {
      const zone = expedition.zones.find((zone) => zone.id === fragment.zoneId);
      expect(EXPEDITION_THEMES.scriptorium.roomNames).toContain(zone?.name);
    }
  }
  for (const npc of npcs) {
    const room = EXPEDITION_THEMES[themeId].workplaces?.[npc.npcId];
    if (room) {
      expect(expedition.zones.find((zone) => zone.id === npc.zoneId)?.name).toBe(room);
      if (!vault) continue;
      const { x, y } = vault.position;
      expect(Math.abs(npc.position.x - x) + Math.abs(npc.position.y - y)).toBeGreaterThan(2);
      expect(areCardinallyAdjacent(npc.position, vault.cluePosition)).toBe(false);
    }
  }
  const npcZoneIds = new Set(npcs.map((npc) => npc.zoneId));
  expect(
    fragments.every((fragment) => !npcZoneIds.has(fragment.zoneId)),
    'NPCs and fragments occupy separate zones'
  ).toBe(true);
  expect(expedition.entities.filter((entity) => entity.kind === 'map')).toHaveLength(1);
  expect(expedition.entities.filter((entity) => entity.kind === 'clue')).toHaveLength(vault ? 1 : 0);
  const journals = expedition.entities.filter((entity) => entity.kind === 'journal');
  expect(journals).toHaveLength(['depot', 'school', 'library'].includes(themeId) ? 2 : 1);
  expect(new Set(journals.map((j) => j.journalId)).size).toBe(journals.length);
  if (themeId === 'depot') {
    const shop = expedition.zones.find((zone) => zone.kind === 'newsstand')!;
    const note = journals.find((entry) => entry.journalId === 'journal-depot-cashbox')!;
    expect(note.zoneId).toBe(shop.id);
    expect(fragments[0].zoneId).toBe(shop.id);
    expect(expedition.entities).toContainEqual(expect.objectContaining({
      kind: 'prop', propId: 'cashbox', blocksMovement: true,
      position: { x: note.position.x - 1, y: note.position.y },
    }));
  } else if (themeId === 'school') {
    expect(journals[0].journalId).toBe('journal-school-yearbook');
    expect(journals[0].position).toEqual({ x: expedition.spawn.x - 2, y: expedition.spawn.y - 2 });
  } else if (themeId === 'library') {
    expect(journals[0].journalId).toBe('journal-library-haven');
    expect(journals[0].position).toEqual({ x: expedition.spawn.x + 2, y: expedition.spawn.y });
  }

  const spacedKinds = new Set(['fragment', 'npc', 'journal']);
  const spacingAnchors: Point[] = [expedition.spawn, expedition.extraction];
  for (const entity of expedition.entities) {
    if (!spacedKinds.has(entity.kind)) continue;
    expect(
      spacingAnchors.some((anchor) => areCardinallyAdjacent(entity.position, anchor)),
      `${entity.kind} ${entity.id} at ${pointKey(entity.position)} is cardinally adjacent to another protected position`
    ).toBe(false);
    spacingAnchors.push(entity.position);
  }

  const reached = reachableWithoutBlockers(expedition);
  expect(reached.has(pointKey(expedition.extraction))).toBe(true);
  for (const entity of expedition.entities) {
    if (entity.blocksMovement) {
      expect(hasReachableNeighbor(entity.position, reached)).toBe(true);
    } else {
      expect(reached.has(pointKey(entity.position))).toBe(true);
    }
  }
  if (vault) expect(hasReachableNeighbor(vault.position, reached)).toBe(true);

  for (const zone of expedition.zones) {
    let zoneReachable = false;
    for (let y = zone.bounds.y1; y <= zone.bounds.y2 && !zoneReachable; y += 1) {
      for (let x = zone.bounds.x1; x <= zone.bounds.x2; x += 1) {
        if (expedition.cells[y]?.[x]?.zoneId === zone.id && reached.has(`${x},${y}`)) {
          zoneReachable = true;
          break;
        }
      }
    }
    expect(zoneReachable).toBe(true);
  }
}
