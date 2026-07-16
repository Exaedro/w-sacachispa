/**
 * ═══════════════════════════════════════════════════════════════════
 *  SACACHISPA — API Cache Configuration
 *  Modify ONLY THIS FILE to tune all caching behaviour.
 * ═══════════════════════════════════════════════════════════════════
 */

// ─── Master switch ────────────────────────────────────────────────────────────
/** Set to false to bypass all caching globally. */
export const CACHE_ENABLED = false

// ─── TTLs (Time To Live) in seconds ──────────────────────────────────────────
export const CACHE_TTL = {
  /** Public series list (/api/series) */
  SERIES_LIST:    60,
  /** Single series detail (/api/series/[id]) */
  SERIES_DETAIL:  120,
  /** Chapter list for a series (/api/series/[id]/chapters) */
  CHAPTERS_LIST:  120,
  /** Individual chapter detail (/api/chapters/[id]) */
  CHAPTER_DETAIL: 300,
  /** Chapter banners (/api/banners) */
  BANNERS:        300,
} as const

// ─── Cache store capacity ─────────────────────────────────────────────────────
/** Maximum number of entries kept in memory before LRU eviction kicks in. */
export const CACHE_MAX_SIZE = 500

// ─── Stale-While-Revalidate margin in seconds ────────────────────────────────
/**
 * When a cached entry is older than (TTL - STALE_MARGIN) seconds we still
 * serve it, but kick off a background refresh so the next request gets a
 * fresh copy. Set to 0 to disable SWR behaviour entirely.
 */
export const CACHE_STALE_MARGIN = 10

// ─── Cache-Control headers sent to the browser / CDN ─────────────────────────
/**
 * HTTP Cache-Control header added to cached GET responses.
 * Set to "" to skip the header.
 */
export const CACHE_HTTP_HEADER = "public, s-maxage=30, stale-while-revalidate=60"

// ═══════════════════════════════════════════════════════════════════
//  Implementation — do NOT edit below unless you know what you're doing.
// ═══════════════════════════════════════════════════════════════════

interface CacheEntry<T> {
  data: T
  expiresAt: number   // Date.now() + TTL * 1000
  key: string
}

class LRUCache<T> {
  private store = new Map<string, CacheEntry<T>>()
  private readonly maxSize: number

  constructor(maxSize: number) {
    this.maxSize = maxSize
  }

  get(key: string): CacheEntry<T> | undefined {
    const entry = this.store.get(key)
    if (!entry) return undefined
    // Move to end (most recently used)
    this.store.delete(key)
    this.store.set(key, entry)
    return entry
  }

  set(key: string, entry: CacheEntry<T>) {
    if (this.store.has(key)) this.store.delete(key)
    // Evict oldest entry when at capacity
    if (this.store.size >= this.maxSize) {
      const oldestKey = this.store.keys().next().value
      if (oldestKey) this.store.delete(oldestKey)
    }
    this.store.set(key, entry)
  }

  delete(key: string) { this.store.delete(key) }

  /** Delete all keys that start with the given prefix */
  invalidatePrefix(prefix: string) {
    for (const key of this.store.keys()) {
      if (key.startsWith(prefix)) this.store.delete(key)
    }
  }

  clear() { this.store.clear() }

  get size() { return this.store.size }
}

// Singleton — survives hot-reloads via globalThis
const g = globalThis as unknown as { __apiCache?: LRUCache<unknown> }
export const apiCache: LRUCache<unknown> = g.__apiCache ?? new LRUCache<unknown>(CACHE_MAX_SIZE)
if (!g.__apiCache) g.__apiCache = apiCache

// ─── Public helpers ───────────────────────────────────────────────────────────

/**
 * Wraps an async data-fetcher with cache logic.
 *
 * @param key     Unique cache key (use namespaced strings, e.g. "series:list:page1")
 * @param ttl     TTL in seconds (use a CACHE_TTL.* constant)
 * @param fetcher Async function that returns fresh data when cache misses
 */
export async function withCache<T>(
  key: string,
  ttl: number,
  fetcher: () => Promise<T>
): Promise<T> {
  if (!CACHE_ENABLED) return fetcher()

  const now = Date.now()
  const existing = apiCache.get(key) as CacheEntry<T> | undefined

  if (existing) {
    const ageMs = now - (existing.expiresAt - ttl * 1000)
    const staleAt = existing.expiresAt - CACHE_STALE_MARGIN * 1000

    if (now < existing.expiresAt) {
      // SWR: kick off background refresh when entering stale window
      if (CACHE_STALE_MARGIN > 0 && now >= staleAt) {
        fetcher()
          .then((fresh) => {
            apiCache.set(key, { key, data: fresh, expiresAt: Date.now() + ttl * 1000 })
          })
          .catch(() => {}) // silent — old data is still served
      }
      return existing.data
    }
  }

  // Cache miss or expired — fetch fresh data
  const data = await fetcher()
  apiCache.set(key, { key, data, expiresAt: now + ttl * 1000 })
  return data
}

/**
 * Invalidate all cache entries whose key starts with a prefix.
 * Call this after mutations (POST / PUT / DELETE).
 *
 * @example invalidateCache("series:")   // nukes all series entries
 * @example invalidateCache("banners:")  // nukes all banner entries
 */
export function invalidateCache(prefix: string) {
  if (!CACHE_ENABLED) return;
  (apiCache as LRUCache<unknown>).invalidatePrefix(prefix)
}

/** Blow the entire cache away. Useful after bulk imports. */
export function clearCache() {
  apiCache.clear()
}
