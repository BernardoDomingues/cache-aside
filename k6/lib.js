export const BASE = __ENV.BASE_URL || 'http://localhost:3000';

export const NUM_COURSES = Number(__ENV.NUM_COURSES || 20);
export const NUM_STUDENTS = Number(__ENV.NUM_STUDENTS || 10000);

// 80/20 distribution: 80% of the time pick from the "hot" keys (20% of total).
function skewed(n) {
  const hot = Math.max(1, Math.ceil(n * 0.2));
  if (Math.random() < 0.8) return 1 + Math.floor(Math.random() * hot);
  return hot + 1 + Math.floor(Math.random() * Math.max(1, n - hot));
}

export function pickRanking() {
  return skewed(NUM_COURSES);
}

export function pickReportCard() {
  return skewed(NUM_STUDENTS);
}

export const JSON_HEADERS = { headers: { 'Content-Type': 'application/json' } };
