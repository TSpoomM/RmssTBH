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

// Arrays and plain objects, such as mysql2's rows; class instances (its
// column definitions, dates) are left alone.
const isPlain = (value: unknown): value is object => {
  if (typeof value !== "object" || value === null) return false;
  const prototype = Object.getPrototypeOf(value);

  return (
    Array.isArray(value) || prototype === Object.prototype || prototype === null
  );
};

/** Freezes arrays and plain objects, all the way down. */
export const deepFreeze = <T>(value: T): T => {
  if (!isPlain(value) || Object.isFrozen(value)) return value;
  Object.values(value).forEach(deepFreeze);

  return Object.freeze(value);
};

// Every caller of a key gets the same value, so one changing it would change
// it for every other request. Outside production the values are frozen, so
// such a change throws where it is made instead of corrupting later pages;
// production skips the walk over large results.
const freezeShared = process.env.NODE_ENV !== "production";

// Caches the promise itself, so concurrent identical requests share one
// database round-trip. Failed loads are evicted so errors are never cached.
// Callers must treat the value as read-only (copy before sorting or editing).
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

  const value = freezeShared ? load().then(deepFreeze) : load();

  store.set(key, { expiresAt: now + ttlMs, value });
  value.catch(() => {
    if (store.get(key)?.value === value) {
      store.delete(key);
    }
  });

  return value;
};

export const clearQueryCache = () => store.clear();
