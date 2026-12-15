import type { BookFragment } from '@/types/books';
import type { SessionVaultInfo } from '@/types/store';
import type { GeneratedExpedition } from './types';

/** Generation already excludes saved pages from both piles. */
export function availableFragments({ entities, vault }: GeneratedExpedition) {
  const loose = entities.filter((entity) => entity.kind === 'fragment').length;
  return loose + (vault?.reward.kind === 'fragment' ? 1 : 0);
}

interface Recovery {
  session: {
    booksRemainingOnThisMap: number;
    vaultInfo: Pick<SessionVaultInfo, 'reward'> | null;
  };
  savedFragmentIds: string[];
}

// The vault reserves a fragment before placement. Opening its door alone
// does not collect the excerpt, which can still be read on a second visit.
export function pendingVaultFragment({ session, savedFragmentIds }: Recovery) {
  const reward = session.vaultInfo?.reward;
  return reward?.kind === 'fragment' && !savedFragmentIds.includes(reward.fragmentId)
    ? reward.fragmentId
    : null;
}

export function remainingFragments(state: Recovery) {
  return state.session.booksRemainingOnThisMap + (pendingVaultFragment(state) === null ? 0 : 1);
}

/** Snapshot before saving. Claiming a vault reward changes the remaining count as soon as it is saved. */
export function recoveryEvent(state: Recovery, fragment: Pick<BookFragment, 'id' | 'bookId'>) {
  if (state.savedFragmentIds.includes(fragment.id)) return null;
  const remaining = remainingFragments(state);
  if (remaining === 0) return null;
  return { fragmentId: fragment.id, bookId: fragment.bookId, areaComplete: remaining === 1 };
}
