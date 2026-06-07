import { query } from './db';
import { notFound } from './http';

export interface ReportCardSubject {
  subjectId: number;
  subject: string;
  average: number;
  gradeCount: number;
}

export interface ReportCard {
  studentId: number;
  name: string;
  courseId: number;
  subjects: ReportCardSubject[];
  overallAverage: number | null;
}

export async function getReportCard(studentId: number): Promise<ReportCard> {
  const student = await query<{ name: string; courseId: number }>(
    'SELECT name, course_id AS "courseId" FROM student WHERE id = $1',
    [studentId],
  );
  if (student.rowCount === 0) throw notFound('student');

  const subjects = await query<ReportCardSubject>(
    `SELECT s.id AS "subjectId", s.name AS subject,
            round(avg(g.value), 2)::float8 AS average,
            count(*)::int AS "gradeCount"
     FROM grade g
     JOIN subject s ON s.id = g.subject_id
     WHERE g.student_id = $1
     GROUP BY s.id, s.name
     ORDER BY s.name`,
    [studentId],
  );

  const overall = await query<{ average: number | null }>(
    'SELECT round(avg(value), 2)::float8 AS average FROM grade WHERE student_id = $1',
    [studentId],
  );

  return {
    studentId,
    name: student.rows[0].name,
    courseId: student.rows[0].courseId,
    subjects: subjects.rows,
    overallAverage: overall.rows[0].average,
  };
}

export interface RankingItem {
  position: number;
  studentId: number;
  name: string;
  average: number | null;
  gradeCount: number;
}

export interface Ranking {
  courseId: number;
  ranking: RankingItem[];
}

// Expensive query: aggregates grades per student of the course, ranks and sorts (stampede hot key).
export async function getRanking(courseId: number): Promise<Ranking> {
  const course = await query('SELECT 1 FROM course WHERE id = $1', [courseId]);
  if (course.rowCount === 0) throw notFound('course');

  const r = await query<RankingItem>(
    `SELECT rank() OVER (ORDER BY avg(g.value) DESC NULLS LAST)::int AS position,
            s.id AS "studentId", s.name,
            round(avg(g.value), 2)::float8 AS average,
            count(g.id)::int AS "gradeCount"
     FROM student s
     LEFT JOIN grade g ON g.student_id = s.id
     WHERE s.course_id = $1
     GROUP BY s.id, s.name
     ORDER BY average DESC NULLS LAST, s.name`,
    [courseId],
  );
  return { courseId, ranking: r.rows };
}
