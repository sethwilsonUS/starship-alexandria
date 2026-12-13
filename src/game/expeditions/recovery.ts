import type { SessionVaultInfo } from '@/types/store';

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
