import { getBookCatalogSync } from '@/data/books';
import { getNPCCatalogSync } from '@/data/npcs';
import { getJournalCacheSync } from '@/utils/contentLoaderSync';
import { resolveExpeditionSeed } from '@/utils/expeditionSeed';
import { generateExpedition } from './generateExpedition';
import { availableFragments } from './recovery';
import type { ThemeId } from './types';

/** Both the transporter and the landing use the same seed, shelf and runtime
 * catalog. A layout retry can change which rooms and how many pages survive. */
export function planExpedition(
  themeId: ThemeId,
  expeditionId: string | null,
  collectedFragmentIds: readonly string[],
) {
  return generateExpedition({
    seed: resolveExpeditionSeed(expeditionId, themeId) ?? `${themeId}-expedition`,
    themeId,
    collectedFragmentIds,
    contentCatalog: {
      fragments: getBookCatalogSync().flatMap((book) =>
        book.fragments.map((fragment) => ({
          id: fragment.id,
          themeIds: fragment.themeAffinities,
        })),
      ),
      npcIdsByTheme: {
        [themeId]: getNPCCatalogSync().filter((npc) => npc.themeIds.includes(themeId)).map((npc) => npc.id),
      },
      journalIdsByTheme: {
        [themeId]: getJournalCacheSync()
          .filter((journal) => journal.themeIds?.includes(themeId))
          .map((journal) => journal.id),
      },
    },
  });
}

/** One cache per open picker and shelf. Keep only the numbers, so comparing
 * pages does not regenerate visited maps or retain thousands of cells. */
export function previewFragmentCounts(expeditionId: string, collectedFragmentIds: readonly string[]) {
  const counts = new Map<ThemeId, number>();
  return (id: ThemeId) => {
    const known = counts.get(id);
    if (known !== undefined) return known;
    const count = availableFragments(planExpedition(id, expeditionId, collectedFragmentIds));
    counts.set(id, count);
    return count;
  };
}
