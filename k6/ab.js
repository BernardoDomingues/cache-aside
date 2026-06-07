// A/B experiment: same load with cache ON vs OFF.
//   ./bin/k6 run -e CACHE=on  k6/ab.js
//   ./bin/k6 run -e CACHE=off k6/ab.js
// Output: p50/p95/p99 (client), DB query count and hit ratio (via /cache/stats).
import http from 'k6/http';
import { check } from 'k6';
import { Trend } from 'k6/metrics';
import { BASE, pickRanking, pickReportCard, JSON_HEADERS } from './lib.js';

const CACHE = (__ENV.CACHE || 'on') !== 'off';
const VUS = Number(__ENV.VUS || 50);
const DURATION = __ENV.DURATION || '30s';

const rankingDur = new Trend('ranking_duration', true);
const reportCardDur = new Trend('report_card_duration', true);

export const options = {
  scenarios: {
    ab: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '10s', target: VUS },
        { duration: DURATION, target: VUS },
        { duration: '5s', target: 0 },
      ],
    },
  },
  thresholds: { http_req_failed: ['rate<0.01'] },
};

export function setup() {
  http.post(
    `${BASE}/cache/config`,
    JSON.stringify({ cacheEnabled: CACHE, singleFlightEnabled: true, ttlSeconds: 60 }),
    JSON_HEADERS,
  );
  http.post(`${BASE}/cache/flush`, null, JSON_HEADERS);
  http.post(`${BASE}/cache/reset`, null, JSON_HEADERS);
  return { cache: CACHE };
}

export default function () {
  // 70% ranking (the more expensive query), 30% report card — keys in an 80/20 distribution.
  if (Math.random() < 0.7) {
    const res = http.get(`${BASE}/courses/${pickRanking()}/ranking`, { tags: { endpoint: 'ranking' } });
    rankingDur.add(res.timings.duration);
    check(res, { 'ranking 200': (r) => r.status === 200 });
  } else {
    const res = http.get(`${BASE}/students/${pickReportCard()}/report-card`, {
      tags: { endpoint: 'reportCard' },
    });
    reportCardDur.add(res.timings.duration);
    check(res, { 'report-card 200': (r) => r.status === 200 });
  }
}

export function teardown() {
  const stats = http.get(`${BASE}/cache/stats`).json();
  console.log(`\n=== cache/stats (cache ${CACHE ? 'ON' : 'OFF'}) ===`);
  console.log(JSON.stringify(stats));
}
