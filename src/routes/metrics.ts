import { Router } from 'express';
import { registry } from '../metrics';
import { addClient, buildSnapshot } from '../stream';

export const metricsRouter = Router();

metricsRouter.get('/', async (_req, res) => {
  res.set('Content-Type', registry.contentType);
  res.end(await registry.metrics());
});

metricsRouter.get('/stream', (_req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  res.flushHeaders();
  res.write(`data: ${JSON.stringify(buildSnapshot())}\n\n`);
  addClient(res);
});
