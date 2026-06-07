import { Router } from 'express';
import { query } from '../db';
import { HttpError, notFound, isUniqueViolation } from '../http';
import { parseId, requireString, requireInt } from '../validate';
import { getReportCard } from '../queries';
import { cacheAside, invalidate, reportCardKey, rankingKey } from '../cacheAside';
import { runtime } from '../runtime';

export const studentsRouter = Router();

const STUDENT_COLS = 'id, name, email, course_id AS "courseId"';

async function assertCourseExists(courseId: number): Promise<void> {
  const r = await query('SELECT 1 FROM course WHERE id = $1', [courseId]);
  if (r.rowCount === 0) throw new HttpError(400, `course ${courseId} does not exist`);
}

studentsRouter.post('/', async (req, res) => {
  const body = req.body as Record<string, unknown>;
  const name = requireString(body, 'name');
  const email = requireString(body, 'email');
  const courseId = requireInt(body, 'courseId');
  await assertCourseExists(courseId);
  try {
    const r = await query(
      `INSERT INTO student(name, email, course_id) VALUES ($1, $2, $3) RETURNING ${STUDENT_COLS}`,
      [name, email, courseId],
    );
    await invalidate(rankingKey(courseId));
    res.status(201).json(r.rows[0]);
  } catch (e) {
    if (isUniqueViolation(e)) throw new HttpError(409, 'email already registered');
    throw e;
  }
});

studentsRouter.get('/', async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 20, 100);
  const offset = Number(req.query.offset) || 0;
  const courseId = req.query.courseId ? parseId(String(req.query.courseId), 'courseId') : null;

  const params: unknown[] = [];
  let where = '';
  if (courseId !== null) {
    params.push(courseId);
    where = `WHERE course_id = $${params.length}`;
  }
  params.push(limit, offset);
  const r = await query(
    `SELECT ${STUDENT_COLS} FROM student ${where} ORDER BY id LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  res.json({ data: r.rows, limit, offset });
});

studentsRouter.get('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const r = await query(`SELECT ${STUDENT_COLS} FROM student WHERE id = $1`, [id]);
  if (r.rowCount === 0) throw notFound('student');
  res.json(r.rows[0]);
});

studentsRouter.get('/:id/report-card', async (req, res) => {
  const id = parseId(req.params.id);
  const reportCard = await cacheAside(reportCardKey(id), runtime.cacheTtlSeconds, () =>
    getReportCard(id),
  );
  res.json(reportCard);
});

studentsRouter.put('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const body = req.body as Record<string, unknown>;
  const name = requireString(body, 'name');
  const email = requireString(body, 'email');
  const courseId = requireInt(body, 'courseId');
  await assertCourseExists(courseId);

  const before = await query<{ courseId: number }>(
    'SELECT course_id AS "courseId" FROM student WHERE id = $1',
    [id],
  );
  if (before.rowCount === 0) throw notFound('student');

  try {
    const r = await query(
      `UPDATE student SET name = $1, email = $2, course_id = $3 WHERE id = $4 RETURNING ${STUDENT_COLS}`,
      [name, email, courseId, id],
    );
    await invalidate(reportCardKey(id), rankingKey(before.rows[0].courseId), rankingKey(courseId));
    res.json(r.rows[0]);
  } catch (e) {
    if (isUniqueViolation(e)) throw new HttpError(409, 'email already registered');
    throw e;
  }
});

studentsRouter.patch('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const body = req.body as Record<string, unknown>;

  const sets: string[] = [];
  const params: unknown[] = [];
  if (body.name !== undefined) {
    params.push(requireString(body, 'name'));
    sets.push(`name = $${params.length}`);
  }
  if (body.email !== undefined) {
    params.push(requireString(body, 'email'));
    sets.push(`email = $${params.length}`);
  }
  let newCourseId: number | undefined;
  if (body.courseId !== undefined) {
    newCourseId = requireInt(body, 'courseId');
    await assertCourseExists(newCourseId);
    params.push(newCourseId);
    sets.push(`course_id = $${params.length}`);
  }
  if (sets.length === 0) throw new HttpError(400, 'nothing to update');

  const before = await query<{ courseId: number }>(
    'SELECT course_id AS "courseId" FROM student WHERE id = $1',
    [id],
  );
  if (before.rowCount === 0) throw notFound('student');

  params.push(id);
  try {
    const r = await query(
      `UPDATE student SET ${sets.join(', ')} WHERE id = $${params.length} RETURNING ${STUDENT_COLS}`,
      params,
    );
    const keys = [reportCardKey(id), rankingKey(before.rows[0].courseId)];
    if (newCourseId !== undefined) keys.push(rankingKey(newCourseId));
    await invalidate(...keys);
    res.json(r.rows[0]);
  } catch (e) {
    if (isUniqueViolation(e)) throw new HttpError(409, 'email already registered');
    throw e;
  }
});

studentsRouter.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const r = await query<{ courseId: number }>(
    'DELETE FROM student WHERE id = $1 RETURNING course_id AS "courseId"',
    [id],
  );
  if (r.rowCount === 0) throw notFound('student');
  await invalidate(reportCardKey(id), rankingKey(r.rows[0].courseId));
  res.status(204).end();
});
