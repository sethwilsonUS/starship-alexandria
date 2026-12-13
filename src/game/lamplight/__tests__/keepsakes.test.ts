import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { EXPEDITION_THEME_IDS } from '../../expeditions/types';
import { cabinetFor, nextKeepsake } from '../keepsakes';

describe('vault keepsakes', () => {
  const { artifacts } = parse(readFileSync('public/content/artifacts.yaml', 'utf8'));
  it('leaves the four new sites free of keepsakes', () => {
    for (const site of ['harbor', 'theatre', 'observatory', 'caravan'] as const) {
      expect(nextKeepsake(site, artifacts, [])).toBeNull();
    }
  });
  it('returns each object once in its home site, across any number of expeditions', () => {
    const collected: string[] = [];
    for (const site of EXPEDITION_THEME_IDS) {
      const slots = artifacts.filter(({ id }: { id: string }) => cabinetFor(id) === site).length;
      for (let i = 0; i < slots; i++) {
        const found = nextKeepsake(site, artifacts, collected);
        expect(found).toBeTruthy();
        expect(cabinetFor(found!.id)).toBe(site);
        expect(readFileSync('public/lamplight/keepsakes/' + found!.id + '.svg', 'utf8')).toContain('<svg');
        collected.push(found!.id);
      }
      expect(nextKeepsake(site, artifacts, collected)).toBeNull();
    }
    expect(new Set(collected).size).toEqual(artifacts.length);
  });
});
