import { useSyncExternalStore } from 'react';
import { fetchedCount, onFetched } from '../content';

/**
 * Renders its component again when a map or the map index is fetched (content.ts →
 * ensureMap, warmMapIndex): for a screen that shows one, which draws without it first. The
 * count it returns changes with each, for a useMemo's deps.
 */
export function useFetched(): number {
  return useSyncExternalStore(onFetched, fetchedCount);
}
