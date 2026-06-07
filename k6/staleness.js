// Consistency window: time until a reader sees a write.
//   ./bin/k6 run -e MODE=invalidate k6/staleness.js   (window ~0)
//   ./bin/k6 run -e MODE=ttl        k6/staleness.js   (window up to ~TTL)
// Measures staleness_ms: from the grade POST until the report card reflects the change.
import http from 'k6/http';
import { sleep } from 'k6';
import { Trend } from 'k6/metrics';
import { BASE, JSON_HEADERS } from './lib.js';

const MODE = __ENV.MODE || 'invalidate'; // 'invalidate' | 'ttl'
const STUDENT = Number(__ENV.STUDENT || 1);
const ITER = Number(__ENV.ITER || 10);
const TTL = Number(__ENV.TTL || 3);

const staleness = new Trend('staleness_ms', true);

export const options = {
  scenarios: {
    staleness: { executor: 'shared-iterations', vus: 1, iterations: ITER, maxDuration: '180s' },
  },
};

export function setup() {
  const student = http.get(`${BASE}/students/${STUDENT}`).json();
  const subjects = http.get(`${BASE}/courses/${student.courseId}/subjects`).json().data;
  http.post(
    `${BASE}/cache/config`,
    JSON.stringify({
      cacheEnabled: true,
      singleFlightEnabled: true,
      invalidateOnWrite: MODE === 'invalidate',
      ttlSeconds: TTL,
    }),
    JSON_HEADERS,
  );
  http.post(`${BASE}/cache/flush`, null, JSON_HEADERS);
  return { subjectId: subjects[0].id };
}

export default function (data) {
  const value = Math.round(Math.random() * 1000) / 100;
  // 1) warm the report card cache
  const before = http.get(`${BASE}/students/${STUDENT}/report-card`).body;
  // 2) write a new grade (changes the report card)
  const post = http.post(
    `${BASE}/students/${STUDENT}/grades`,
    JSON.stringify({ subjectId: data.subjectId, value }),
    JSON_HEADERS,
  );
  const gradeId = post.json('id');
  // 3) poll until the report card reflects the write
  const t0 = Date.now();
  let ms = -1;
  while (Date.now() - t0 < 10000) {
    const body = http.get(`${BASE}/students/${STUDENT}/report-card`).body;
    if (body !== before) {
      ms = Date.now() - t0;
      break;
    }
    sleep(0.05);
  }
  if (ms < 0) ms = Date.now() - t0;
  staleness.add(ms);
  // clean up the created grade so it doesn't accumulate
  if (gradeId) http.del(`${BASE}/grades/${gradeId}`);
  sleep(0.2);
}

export function teardown() {
  console.log(`\n=== staleness MODE=${MODE} (TTL ${TTL}s) ===`);
  console.log(
    MODE === 'invalidate'
      ? 'Expected: window ~0 (invalidate on write).'
      : `Expected: window up to ~${TTL}s (TTL only, no invalidation).`,
  );
}
