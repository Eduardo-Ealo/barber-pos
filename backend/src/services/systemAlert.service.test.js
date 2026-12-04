const test = require('node:test');
const assert = require('node:assert/strict');
const { buildAlertCandidates } = require('./systemAlert.service');

const healthySnapshot = () => ({
  database: { connected: true, responseTimeMs: 1 },
  cpu: { systemPercent: 40, processPercent: 20 },
  memory: { system: { usedPercent: 50 } },
});

test('alerts on MySQL outage and waits for two high-resource samples', () => {
  const snapshot = healthySnapshot();
  snapshot.database.connected = false;
  snapshot.cpu.systemPercent = 85;
  snapshot.memory.system.usedPercent = 85;

  const firstSample = buildAlertCandidates(snapshot, 0, 1, 1);
  assert.deepEqual(firstSample.map((alert) => alert.key), ['database_offline']);

  const secondSample = buildAlertCandidates(snapshot, 0, 2, 2);
  assert.deepEqual(
    secondSample.map((alert) => alert.key),
    ['database_offline', 'cpu_high', 'memory_high']
  );
});

test('alerts after five server errors in the five-minute window, not four', () => {
  const snapshot = healthySnapshot();

  assert.equal(buildAlertCandidates(snapshot, 4, 0, 0).length, 0);
  assert.equal(buildAlertCandidates(snapshot, 5, 0, 0)[0].key, 'server_errors');
});
