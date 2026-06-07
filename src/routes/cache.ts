import { Router } from 'express';
import { metricsSnapshot, resetMetrics } from '../metrics';
import { resetLatency } from '../latency';
import { runtime } from '../runtime';
import { flushCacheKeys } from '../cacheAside';

export const cacheRouter = Router();

function cacheConfig() {
  return {
    cacheEnabled: runtime.cacheEnabled,
    singleFlightEnabled: runtime.singleFlightEnabled,
    ttlSeconds: runtime.cacheTtlSeconds,
    invalidateOnWrite: runtime.invalidateOnWrite,
  };
}

cacheRouter.get('/stats', (_req, res) => {
  res.json({ ...metricsSnapshot(), ...cacheConfig() });
});

cacheRouter.post('/reset', (_req, res) => {
  resetMetrics();
  resetLatency();
  res.json({ ok: true });
});

cacheRouter.post('/config', (req, res) => {
  const body = req.body as Record<string, unknown>;
  if (typeof body.cacheEnabled === 'boolean') runtime.cacheEnabled = body.cacheEnabled;
  if (typeof body.singleFlightEnabled === 'boolean') {
    runtime.singleFlightEnabled = body.singleFlightEnabled;
  }
  if (typeof body.ttlSeconds === 'number' && body.ttlSeconds > 0) {
    runtime.cacheTtlSeconds = body.ttlSeconds;
  }
  if (typeof body.invalidateOnWrite === 'boolean') {
    runtime.invalidateOnWrite = body.invalidateOnWrite;
  }
  res.json(cacheConfig());
});

cacheRouter.post('/flush', async (_req, res) => {
  const deleted = await flushCacheKeys();
  res.json({ deleted });
});
