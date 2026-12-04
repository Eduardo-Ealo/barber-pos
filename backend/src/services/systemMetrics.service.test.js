const test = require('node:test');
const assert = require('node:assert/strict');
const metrics = require('./systemMetrics.service');

test('request rate counts only requests from the last 60 seconds', () => {
  const now = Date.now();
  metrics.recordRequest(now - 60_000);
  metrics.recordRequest(now - 10_000);
  metrics.recordRequest(now);

  assert.equal(metrics.getRequestsPerMinute(now), 2);
});

test('error routes use route templates and omit query strings', () => {
  assert.equal(
    metrics.getRequestRoute({
      baseUrl: '/api/v1/superadmin',
      route: { path: '/shops/:shopId' },
      path: '/api/v1/superadmin/shops/18?token=hidden',
    }),
    '/api/v1/superadmin/shops/:shopId'
  );
  assert.equal(
    metrics.getRequestRoute({
      path: '/api/v1/health',
      originalUrl: '/api/v1/health?secret=hidden',
    }),
    '/api/v1/health'
  );
});

test('recent errors are bounded and returned as copies', () => {
  const before = Date.now();
  for (let index = 0; index < 55; index += 1) {
    metrics.recordServerError({
      method: 'GET',
      route: `/test/${index}`,
      status: 500,
      durationMs: 1,
      occurredAt: new Date(before + index).toISOString(),
    });
  }

  const errors = metrics.getRecentServerErrors(before + 55);
  assert.equal(errors.length, 50);
  assert.equal(errors[0].route, '/test/54');
  errors[0].route = '/changed';
  assert.equal(metrics.getRecentServerErrors(before + 55)[0].route, '/test/54');
});

test('server error counts respect the start of the alert window', () => {
  const now = Date.now();
  metrics.recordServerError({
    method: 'GET',
    route: '/old',
    status: 500,
    durationMs: 1,
    occurredAt: new Date(now - 60_000).toISOString(),
  });
  metrics.recordServerError({
    method: 'GET',
    route: '/recent',
    status: 503,
    durationMs: 1,
    occurredAt: new Date(now + 20_000).toISOString(),
  });

  assert.equal(metrics.getServerErrorCountSince(now + 10_000), 1);
});
