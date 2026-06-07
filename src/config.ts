import 'dotenv/config';

function int(name: string, def: number): number {
  const v = process.env[name];
  return v !== undefined && v !== '' ? parseInt(v, 10) : def;
}

export const config = {
  port: int('PORT', 3000),
  databaseUrl: process.env.DATABASE_URL ?? '',
  redisUrl: process.env.REDIS_URL ?? 'redis://127.0.0.1:6379',
  cacheEnabled: (process.env.CACHE_ENABLED ?? 'true') !== 'false',
  cacheTtlSeconds: int('CACHE_TTL_SECONDS', 60),
  singleFlightEnabled: (process.env.SINGLEFLIGHT_ENABLED ?? 'true') !== 'false',
  seed: {
    courses: int('SEED_COURSES', 20),
    subjectsPerCourse: int('SEED_SUBJECTS_PER_COURSE', 10),
    students: int('SEED_STUDENTS', 10000),
  },
};
