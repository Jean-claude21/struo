// Launch check: load test of staging (TESTS-LANCEMENT.md B). Staging and production share one server,
// so a guard scenario probes production every second and aborts the run if production slows down.
import http from 'k6/http';
import { check, sleep } from 'k6';

const STAGING = 'https://struo-staging.kete.digital';
const PROD = 'https://struo.kete.digital';
const VUS = Number(__ENV.VUS || 10);
const HOLD = __ENV.HOLD || '2m';
const SPIKE = __ENV.SPIKE === '1';

const load = SPIKE
  ? { executor: 'ramping-vus', startVUs: 0, stages: [{ duration: '20s', target: VUS }, { duration: '1m', target: VUS }, { duration: '20s', target: 0 }], exec: 'visitor' }
  : { executor: 'ramping-vus', startVUs: 0, stages: [{ duration: '45s', target: VUS }, { duration: HOLD, target: VUS }, { duration: '15s', target: 0 }], exec: 'visitor' };

export const options = {
  scenarios: {
    load,
    guard: { executor: 'constant-arrival-rate', rate: 1, timeUnit: '1s', duration: __ENV.GUARD || '3m', preAllocatedVUs: 2, exec: 'guard' },
  },
  thresholds: {
    'http_req_duration{zone:prod}': [{ threshold: 'p(95)<1500', abortOnFail: true, delayAbortEval: '20s' }],
    'http_req_failed{zone:staging}': [{ threshold: 'rate<0.10', abortOnFail: true, delayAbortEval: '30s' }],
    'http_req_duration{zone:staging}': ['p(95)<2000'],
  },
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

export function setup() {
  const res = http.get(`${STAGING}/api/demo/start?role=owner`, { redirects: 0 });
  const jar = http.cookieJar().cookiesForURL(STAGING);
  const cookie = Object.entries(jar).map(([name, values]) => `${name}=${values[0]}`).join('; ');
  const ok = http.get(`${STAGING}/app`, { headers: { cookie }, redirects: 0 }).status === 200;
  console.log(`demo session: ${res.status} → /app ${ok ? 'OK' : 'NOT SIGNED IN'}`);
  return { cookie: ok ? cookie : '' };
}

const PUBLIC = ['/', '/tarifs', '/en', '/demo'];
const OFFICE = ['/app', '/app/projects', '/app/finance', '/app/planning', '/app/files', '/app/field'];

export function visitor(data) {
  const office = data.cookie && Math.random() < 0.6;
  const path = office ? OFFICE[Math.floor(Math.random() * OFFICE.length)] : PUBLIC[Math.floor(Math.random() * PUBLIC.length)];
  const res = http.get(`${STAGING}${path}`, { headers: office ? { cookie: data.cookie } : {}, redirects: 0, tags: { zone: 'staging', page: office ? 'office' : 'public' } });
  check(res, { 'status 200': (r) => r.status === 200 });
  sleep(1 + Math.random() * 2);
}

export function guard() {
  http.get(`${PROD}/api/health`, { tags: { zone: 'prod' } });
}

export function teardown() {}
