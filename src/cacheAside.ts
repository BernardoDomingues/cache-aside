import { redis } from './cache';
import { runtime } from './runtime';
import { incCacheHit, incCacheMiss } from './metrics';
import { markOutcome } from './requestContext';

export function reportCardKey(studentId: number): string {
  return `report-card:${studentId}`;
}
export function rankingKey(courseId: number): string {
  return `ranking:${courseId}`;
}

const inFlight = new Map<string, Promise<unknown>>();

export async function cacheAside<T>(
  key: string,
  ttlSeconds: number,
  loader: () => Promise<T>,
): Promise<T> {
  if (!runtime.cacheEnabled) {
    markOutcome('disabled');
    return loader();
  }

  const cached = await redis.get(key);
  if (cached !== null) {
    incCacheHit();
    markOutcome('hit');
    return JSON.parse(cached) as T;
  }
  incCacheMiss();
  markOutcome('miss');

  // Single-flight: collapse concurrent misses on the SAME key into one loader run
  // (fixes the cache stampede). N misses -> 1 DB query.
  if (runtime.singleFlightEnabled) {
    const existing = inFlight.get(key) as Promise<T> | undefined;
    if (existing) return existing;

    const p = (async (): Promise<T> => {
      const value = await loader();
      await redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
      return value;
    })();
    inFlight.set(key, p);
    try {
      return await p;
    } finally {
      inFlight.delete(key);
    }
  }

  // No single-flight: every miss recomputes (thundering herd demo).
  const value = await loader();
  await redis.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  return value;
}

export async function invalidate(...keys: string[]): Promise<void> {
  // "TTL-only" mode: writes don't invalidate (consistency-window demo).
  if (!runtime.invalidateOnWrite) return;
  if (keys.length > 0) await redis.del(...keys);
}

// Clears only our namespace keys (used between experiment runs).
export async function flushCacheKeys(): Promise<number> {
  let deleted = 0;
  for (const pattern of ['report-card:*', 'ranking:*']) {
    let cursor = '0';
    do {
      const [next, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 200);
      cursor = next;
      if (keys.length > 0) deleted += await redis.del(...keys);
    } while (cursor !== '0');
  }
  return deleted;
}
