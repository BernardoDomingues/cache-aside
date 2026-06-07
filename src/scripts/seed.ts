import { pool } from '../db';
import { config } from '../config';

async function main(): Promise<void> {
  const { courses, subjectsPerCourse, students } = config.seed;
  console.log(`Seed: ${courses} courses, ${subjectsPerCourse} subjects/course, ${students} students...`);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('TRUNCATE grade, student, subject, course RESTART IDENTITY CASCADE');

    await client.query(`INSERT INTO course(name) SELECT 'Course ' || g FROM generate_series(1, $1) g`, [
      courses,
    ]);

    await client.query(
      `INSERT INTO subject(name, course_id)
       SELECT 'Subject ' || d || ' - ' || c.name, c.id
       FROM course c, generate_series(1, $1) d`,
      [subjectsPerCourse],
    );

    await client.query(
      `INSERT INTO student(name, email, course_id)
       SELECT 'Student ' || g, 'student' || g || '@example.edu', (1 + floor(random() * $1))::int
       FROM generate_series(1, $2) g`,
      [courses, students],
    );

    await client.query(
      `INSERT INTO grade(student_id, subject_id, value)
       SELECT s.id, sub.id, round((random() * 10)::numeric, 2)
       FROM student s JOIN subject sub ON sub.course_id = s.course_id`,
    );

    await client.query('COMMIT');

    const counts = await client.query(
      `SELECT (SELECT count(*) FROM course)  AS courses,
              (SELECT count(*) FROM subject) AS subjects,
              (SELECT count(*) FROM student) AS students,
              (SELECT count(*) FROM grade)   AS grades`,
    );
    console.log('Seed done:', counts.rows[0]);
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((e) => {
  console.error('Seed failed:', e);
  process.exit(1);
});
