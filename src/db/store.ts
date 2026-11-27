// Tiny change feed for the database: writes call notify(), screens read with useDb() and
// re-run their query after any write. Plenty for a personal app's handful of rows.
import { useMemo, useSyncExternalStore } from 'react';

let version = 0;
const listeners = new Set<() => void>();

export function notify() {
  version++;
  listeners.forEach((l) => l());
}

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** Runs `query` now, after every database write, and when `key` (e.g. a session id) changes. */
export function useDb<T>(query: () => T, key: string = ''): T {
  const v = useSyncExternalStore(subscribe, () => version);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => query(), [v, key]);
}
