const test = require('node:test');
const assert = require('node:assert/strict');

const calls = [];
const dbPath = require.resolve('../config/db');
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    query: async (sql, params) => {
      calls.push({ sql, params });
      return [];
    },
    queryOne: async (sql, params) => {
      calls.push({ sql, params });
      return {};
    },
  },
};

const registerModel = require('./cashRegister.model');

test('barber service totals are scoped to completed sales from one register, not a calendar date', async () => {
  calls.length = 0;
  await registerModel.sumServicesByBarber(42);

  assert.match(calls[0].sql, /s\.cash_register_id = \?/);
  assert.match(calls[0].sql, /s\.status = 'completed'/);
  assert.match(calls[0].sql, /si\.item_type = 'service'/);
  assert.match(calls[0].sql, /COALESCE\(SUM\(si\.commission_amount\), 0\) AS commission_total/);
  assert.doesNotMatch(calls[0].sql, /created_at|CURDATE\(\)/);
  assert.deepEqual(calls[0].params, [42]);
});
