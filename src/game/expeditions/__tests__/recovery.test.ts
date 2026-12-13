import { describe, expect, it } from 'vitest';
import { pendingVaultFragment, remainingFragments } from '../recovery';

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
