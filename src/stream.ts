import type { Response } from 'express';
import { metricsSnapshot } from './metrics';
import { latencySnapshot } from './latency';
import { runtime } from './runtime';

const clients = new Set<Response>();
let prev = { ts: Date.now(), cacheHits: 0, cacheMisses: 0, dbQueries: 0 };

const round = (x: number): number => Math.round(x * 100) / 100;

export function buildSnapshot() {
  const m = metricsSnapshot();
  const now = Date.now();
  const dt = (now - prev.ts) / 1000 || 1;
  const snap = {
    ts: now,
    cacheEnabled: runtime.cacheEnabled,
    singleFlightEnabled: runtime.singleFlightEnabled,
    totals: {
      cacheHits: m.cacheHits,
      cacheMisses: m.cacheMisses,
      dbQueries: m.dbQueries,
      hitRatio: m.hitRatio,
    },
    rates: {
      hitsPerSec: round((m.cacheHits - prev.cacheHits) / dt),
      missesPerSec: round((m.cacheMisses - prev.cacheMisses) / dt),
      dbQps: round((m.dbQueries - prev.dbQueries) / dt),
    },
    latency: latencySnapshot(),
  };
  prev = { ts: now, cacheHits: m.cacheHits, cacheMisses: m.cacheMisses, dbQueries: m.dbQueries };
  return snap;
}

export function addClient(res: Response): void {
  clients.add(res);
  res.on('close', () => clients.delete(res));
}

export function startBroadcast(): void {
  setInterval(() => {
    const payload = `data: ${JSON.stringify(buildSnapshot())}\n\n`;
    for (const res of clients) res.write(payload);
  }, 1000).unref();
}
