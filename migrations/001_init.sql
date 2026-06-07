CREATE TABLE IF NOT EXISTS course (
  id   SERIAL PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS student (
  id       SERIAL PRIMARY KEY,
  name     TEXT NOT NULL,
  email    TEXT NOT NULL UNIQUE,
  course_id INTEGER NOT NULL REFERENCES course(id) ON DELETE RESTRICT
);

CREATE TABLE IF NOT EXISTS subject (
  id       SERIAL PRIMARY KEY,
  name     TEXT NOT NULL,
  course_id INTEGER NOT NULL REFERENCES course(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS grade (
  id            SERIAL PRIMARY KEY,
  student_id      INTEGER NOT NULL REFERENCES student(id) ON DELETE CASCADE,
  subject_id INTEGER NOT NULL REFERENCES subject(id) ON DELETE CASCADE,
  value         NUMERIC(4,2) NOT NULL CHECK (value >= 0 AND value <= 10)
);

CREATE INDEX IF NOT EXISTS idx_student_course ON student(course_id);
CREATE INDEX IF NOT EXISTS idx_subject_course ON subject(course_id);
CREATE INDEX IF NOT EXISTS idx_grade_student ON grade(student_id);
CREATE INDEX IF NOT EXISTS idx_grade_subject ON grade(subject_id);
