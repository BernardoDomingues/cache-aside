import { Router } from 'express';
import { query } from '../db';
import { notFound } from '../http';
import { parseId } from '../validate';
import { getRanking } from '../queries';
import { cacheAside, rankingKey } from '../cacheAside';
import { runtime } from '../runtime';

export const coursesRouter = Router();

coursesRouter.get('/', async (_req, res) => {
  const r = await query('SELECT id, name FROM course ORDER BY id');
  res.json({ data: r.rows });
});

coursesRouter.get('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const r = await query('SELECT id, name FROM course WHERE id = $1', [id]);
  if (r.rowCount === 0) throw notFound('course');
  res.json(r.rows[0]);
});

coursesRouter.get('/:id/subjects', async (req, res) => {
  const id = parseId(req.params.id);
  const r = await query('SELECT id, name FROM subject WHERE course_id = $1 ORDER BY id', [id]);
  res.json({ data: r.rows });
});

coursesRouter.get('/:id/ranking', async (req, res) => {
  const id = parseId(req.params.id);
  const limit = req.query.limit ? parseId(String(req.query.limit), 'limit') : undefined;
  const full = await cacheAside(rankingKey(id), runtime.cacheTtlSeconds, () => getRanking(id));
  res.json(limit ? { ...full, ranking: full.ranking.slice(0, limit) } : full);
});
