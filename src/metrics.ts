import client from 'prom-client';

export const registry = new client.Registry();
client.collectDefaultMetrics({ register: registry });

const cacheHitsC = new client.Counter({
  name: 'cache_hits_total',
  help: 'Total cache hits',
  registers: [registry],
});
const cacheMissesC = new client.Counter({
  name: 'cache_misses_total',
  help: 'Total cache misses',
  registers: [registry],
});
const dbQueriesC = new client.Counter({
  name: 'db_queries_total',
  help: 'Total database queries',
  registers: [registry],
});

// Server-side histogram: isolates the cache gain from network latency (p50/p95/p99).
export const httpDuration = new client.Histogram({
  name: 'http_request_duration_ms',
  help: 'Handler duration (server-side) in ms',
  labelNames: ['route', 'outcome'] as const,
  buckets: [1, 2, 5, 10, 25, 50, 100, 250, 500, 1000],
  registers: [registry],
});

// Manual counters (experiment-scoped — resettable via /cache/reset).
let cacheHits = 0;
let cacheMisses = 0;
let dbQueries = 0;

export function incCacheHit(): void {
  cacheHits++;
  cacheHitsC.inc();
}
export function incCacheMiss(): void {
  cacheMisses++;
  cacheMissesC.inc();
}
export function incDbQuery(): void {
  dbQueries++;
  dbQueriesC.inc();
}

export interface MetricsSnapshot {
  cacheHits: number;
  cacheMisses: number;
  dbQueries: number;
  hitRatio: number;
}

export function metricsSnapshot(): MetricsSnapshot {
  const total = cacheHits + cacheMisses;
  return {
    cacheHits,
    cacheMisses,
    dbQueries,
    hitRatio: total === 0 ? 0 : Number((cacheHits / total).toFixed(4)),
  };
}

export function resetMetrics(): void {
  cacheHits = 0;
  cacheMisses = 0;
  dbQueries = 0;
}
