import express from 'express';
import cors from 'cors';
import { config } from './config';
import { pingDb } from './db';
import { pingCache } from './cache';
import { studentsRouter } from './routes/students';
import { studentGradesRouter, gradesRouter } from './routes/grades';
import { coursesRouter } from './routes/courses';
import { cacheRouter } from './routes/cache';
import { metricsRouter } from './routes/metrics';
import { errorHandler } from './http';
import { als, type RequestCtx } from './requestContext';
import { httpDuration } from './metrics';
import { recordLatency } from './latency';
import { startBroadcast } from './stream';

const app = express();
app.use(cors());
app.use(express.json());

function classifyRoute(path: string): string {
  if (/^\/students\/\d+\/report-card/.test(path)) return 'reportCard';
  if (/^\/courses\/\d+\/ranking/.test(path)) return 'ranking';
  return 'other';
}

// Measures server-side handler duration (isolates the cache gain from network latency).
app.use((req, res, next) => {
  const route = classifyRoute(req.path);
  if (route === 'other') return next();
  const ctx: RequestCtx = { outcome: 'disabled' };
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    httpDuration.observe({ route, outcome: ctx.outcome }, ms);
    recordLatency(route, ms);
  });
  als.run(ctx, next);
});

app.get('/health', async (_req, res) => {
  const [db, cache] = await Promise.allSettled([pingDb(), pingCache()]);
  const dbOk = db.status === 'fulfilled' && db.value;
  const cacheOk = cache.status === 'fulfilled' && cache.value;
  res.status(dbOk && cacheOk ? 200 : 503).json({
    status: dbOk && cacheOk ? 'ok' : 'degraded',
    db: dbOk ? 'up' : `down${db.status === 'rejected' ? ': ' + db.reason?.message : ''}`,
    cache: cacheOk ? 'up' : `down${cache.status === 'rejected' ? ': ' + cache.reason?.message : ''}`,
    cacheEnabled: config.cacheEnabled,
  });
});

app.use('/students/:studentId/grades', studentGradesRouter);
app.use('/students', studentsRouter);
app.use('/grades', gradesRouter);
app.use('/courses', coursesRouter);
app.use('/cache', cacheRouter);
app.use('/metrics', metricsRouter);

app.use(errorHandler);

app.listen(config.port, () => {
  startBroadcast();
  console.log(
    `API listening on http://localhost:${config.port} (cache ${config.cacheEnabled ? 'ON' : 'OFF'})`,
  );
});
