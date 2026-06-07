// Cache stampede / thundering herd on a single hot key (a course ranking).
//   ./bin/k6 run -e SF=off k6/stampede.js   (no protection → burst of queries on expiry)
//   ./bin/k6 run -e SF=on  k6/stampede.js   (single-flight → flattens the spike)
// Compare dbQueries in /cache/stats and the DB QPS chart in the dashboard.
import http from 'k6/http';
import { check } from 'k6';
import { BASE, JSON_HEADERS } from './lib.js';

const SF = (__ENV.SF || 'off') === 'on';
const COURSE = Number(__ENV.COURSE || 1);
const VUS = Number(__ENV.VUS || 100);
const DURATION = __ENV.DURATION || '20s';
const TTL = Number(__ENV.TTL || 2);

export const options = {
  scenarios: { stampede: { executor: 'constant-vus', vus: VUS, duration: DURATION } },
};

export function setup() {
  http.post(
    `${BASE}/cache/config`,
    JSON.stringify({ cacheEnabled: true, singleFlightEnabled: SF, ttlSeconds: TTL }),
    JSON_HEADERS,
  );
  http.post(`${BASE}/cache/flush`, null, JSON_HEADERS);
  http.post(`${BASE}/cache/reset`, null, JSON_HEADERS);
}

export default function () {
  const res = http.get(`${BASE}/courses/${COURSE}/ranking`, { tags: { endpoint: 'ranking' } });
  check(res, { '200': (r) => r.status === 200 });
}

export function teardown() {
  const stats = http.get(`${BASE}/cache/stats`).json();
  console.log(`\n=== stampede: single-flight ${SF ? 'ON' : 'OFF'}, TTL ${TTL}s, VUs ${VUS} ===`);
  console.log(JSON.stringify(stats));
  console.log('dbQueries: SF OFF bursts on every expiry; SF ON stays low.');
}
