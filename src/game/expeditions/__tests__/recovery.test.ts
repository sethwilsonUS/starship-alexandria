import { describe, expect, it } from 'vitest';
import { pendingVaultFragment, recoveryEvent, remainingFragments } from '../recovery';

describe('expedition recovery', () => {
  it('keeps the last book in the count until its vault excerpt is actually taken', () => {
    const session = {
      booksRemainingOnThisMap: 0,
      vaultInfo: { reward: { kind: 'fragment' as const, fragmentId: 'dickinson-hope' } },
    };
    const state = { session, savedFragmentIds: Array.from({ length: 20 }, (_, n) => String(n)) };
    expect(remainingFragments(state)).toBe(1);
    expect(pendingVaultFragment(state)).toBe('dickinson-hope');
    state.savedFragmentIds.push('dickinson-hope');
    expect(remainingFragments(state)).toBe(0);
    expect(pendingVaultFragment(state)).toBeNull();
  });

  it('never counts lore or a missing vault as an excerpt', () => {
    for (const vaultInfo of [null, { reward: { kind: 'lore' as const, loreJournalId: null } }]) {
      expect(
        remainingFragments({ session: { booksRemainingOnThisMap: 2, vaultInfo }, savedFragmentIds: [] }),
      ).toBe(2);
    }
  });
});

describe('fragment recovery events', () => {
  const floor = { id: 'floor', bookId: 'dickinson' };
  const vault = { id: 'vault', bookId: 'wilde' };
  const vaultInfo = { reward: { kind: 'fragment' as const, fragmentId: vault.id } };
  const session = { booksRemainingOnThisMap: 1, vaultInfo };

  it('finishes in the vault when the floor was cleared first', () => {
    expect(recoveryEvent({ session, savedFragmentIds: [] }, floor)?.areaComplete).toBe(false);
    const cleared = { session: { ...session, booksRemainingOnThisMap: 0 }, savedFragmentIds: [floor.id] };
    expect(recoveryEvent(cleared, vault)).toEqual({
      fragmentId: vault.id, bookId: vault.bookId, areaComplete: true,
    });
  });

  it('finishes on the floor when the vault was read first or only holds lore', () => {
    expect(recoveryEvent({ session, savedFragmentIds: [] }, vault)?.areaComplete).toBe(false);
    expect(recoveryEvent({ session, savedFragmentIds: [vault.id] }, floor)?.areaComplete).toBe(true);
    const lore = { reward: { kind: 'lore' as const, loreJournalId: null } };
    const loreOnly = { session: { ...session, vaultInfo: lore }, savedFragmentIds: [] };
    expect(recoveryEvent(loreOnly, floor)?.areaComplete).toBe(true);
  });

  it('skips rereads and empty sites', () => {
    expect(recoveryEvent({ session, savedFragmentIds: [vault.id] }, vault)).toBeNull();
    const empty = { session: { booksRemainingOnThisMap: 0, vaultInfo: null }, savedFragmentIds: [] };
    expect(recoveryEvent(empty, floor)).toBeNull();
  });
});
