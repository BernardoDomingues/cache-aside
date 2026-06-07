import { Router } from 'express';
import { query } from '../db';
import { HttpError, notFound } from '../http';
import { parseId, requireInt, requireGrade } from '../validate';
import { invalidate, reportCardKey, rankingKey } from '../cacheAside';

const GRADE_COLS = 'id, student_id AS "studentId", subject_id AS "subjectId", value::float8 AS value';

async function courseIdOfStudent(studentId: number): Promise<number | null> {
  const r = await query<{ courseId: number }>(
    'SELECT course_id AS "courseId" FROM student WHERE id = $1',
    [studentId],
  );
  return r.rowCount === 0 ? null : r.rows[0].courseId;
}

export const studentGradesRouter = Router({ mergeParams: true });

studentGradesRouter.post('/', async (req, res) => {
  const studentId = parseId((req.params as { studentId: string }).studentId, 'studentId');
  const body = req.body as Record<string, unknown>;
  const subjectId = requireInt(body, 'subjectId');
  const value = requireGrade(body, 'value');

  const courseId = await courseIdOfStudent(studentId);
  if (courseId === null) throw notFound('student');
  const subj = await query('SELECT 1 FROM subject WHERE id = $1', [subjectId]);
  if (subj.rowCount === 0) throw new HttpError(400, `subject ${subjectId} does not exist`);

  const r = await query(
    `INSERT INTO grade(student_id, subject_id, value) VALUES ($1, $2, $3) RETURNING ${GRADE_COLS}`,
    [studentId, subjectId, value],
  );
  await invalidate(reportCardKey(studentId), rankingKey(courseId));
  res.status(201).json(r.rows[0]);
});

studentGradesRouter.get('/', async (req, res) => {
  const studentId = parseId((req.params as { studentId: string }).studentId, 'studentId');
  const r = await query(`SELECT ${GRADE_COLS} FROM grade WHERE student_id = $1 ORDER BY id`, [
    studentId,
  ]);
  res.json({ data: r.rows });
});

export const gradesRouter = Router();

gradesRouter.patch('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const body = req.body as Record<string, unknown>;
  const value = requireGrade(body, 'value');
  const r = await query<{ studentId: number }>(
    `UPDATE grade SET value = $1 WHERE id = $2 RETURNING ${GRADE_COLS}`,
    [value, id],
  );
  if (r.rowCount === 0) throw notFound('grade');
  const studentId = r.rows[0].studentId;
  const courseId = await courseIdOfStudent(studentId);
  if (courseId !== null) await invalidate(reportCardKey(studentId), rankingKey(courseId));
  res.json(r.rows[0]);
});

gradesRouter.delete('/:id', async (req, res) => {
  const id = parseId(req.params.id);
  const r = await query<{ studentId: number }>(
    'DELETE FROM grade WHERE id = $1 RETURNING student_id AS "studentId"',
    [id],
  );
  if (r.rowCount === 0) throw notFound('grade');
  const studentId = r.rows[0].studentId;
  const courseId = await courseIdOfStudent(studentId);
  if (courseId !== null) await invalidate(reportCardKey(studentId), rankingKey(courseId));
  res.status(204).end();
});
