declare global {
  var queryCacheStore: Map<string, CacheEntry> | undefined;
}

type CacheEntry = { expiresAt: number; value: Promise<unknown> };

// Keys include the import revision, so an import, deletion or data cleaning
// already reads fresh rows; the expiry only covers edits made outside the app.
const ttlMs =
  Number(process.env.QUERY_CACHE_TTL_SECONDS ?? 12 * 60 * 60) * 1000;
const maxEntries = 500;

const store = (globalThis.queryCacheStore ??= new Map<string, CacheEntry>());

// Caches the promise itself, so concurrent identical requests share one
// database round-trip. Failed loads are evicted so errors are never cached.
export const cached = <T>(key: string, load: () => Promise<T>): Promise<T> => {
  const now = Date.now();
  const hit = store.get(key);

  if (hit && hit.expiresAt > now) {
    return hit.value as Promise<T>;
  }

  if (store.size >= maxEntries) {
    for (const [entryKey, entry] of store) {
      if (entry.expiresAt <= now) {
        store.delete(entryKey);
      }
    }

    if (store.size >= maxEntries) {
      store.delete(store.keys().next().value as string);
    }
  }

  const value = load();

  store.set(key, { expiresAt: now + ttlMs, value });
  value.catch(() => {
    if (store.get(key)?.value === value) {
      store.delete(key);
    }
  });

  return value;
};

export const clearQueryCache = () => store.clear();
