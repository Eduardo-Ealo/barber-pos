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
      return { total: 0 };
    },
  },
};

const saleListModel = require('./saleList.model');
const dateFilters = {
  fromDateTime: '2026-11-01 00:00:00',
  toDateTime: '2026-12-01 00:00:00',
};

test('audit queries can be global or restricted to one shop', async () => {
  calls.length = 0;
  await saleListModel.findAllForAudit({ ...dateFilters, shopId: 7 }, { limit: 20, offset: 0 });
  assert.match(calls[0].sql, /s\.barbershop_id = \?/);
  assert.deepEqual(calls[0].params.slice(0, 3), [
    7,
    dateFilters.fromDateTime,
    dateFilters.toDateTime,
  ]);

  calls.length = 0;
  await saleListModel.findAllForAudit(dateFilters, { limit: 20, offset: 0 });
  assert.doesNotMatch(calls[0].sql, /s\.barbershop_id = \?/);
});

test('regular sale queries require an explicit shop scope', () => {
  assert.throws(
    () => saleListModel.findAll(dateFilters, { limit: 20, offset: 0 }),
    /consulta de ventas requiere un ámbito de barbería/
  );
});

test('sale audit rows include the cashier, voider, reason, and void timestamp', () => {
  const item = saleListModel.toListItem({
    id: 12,
    barbershop_id: 7,
    barbershop_name: 'Barbería Centro',
    status: 'voided',
    created_at: '2026-11-12 09:30:45',
    cashier_id: 3,
    cashier_name: 'Ana',
    voided_by: 4,
    voider_name: 'Luis',
    void_reason: 'Cobro duplicado',
    voided_at: '2026-11-12 10:00:00',
    methods: 'cash,transfer',
  });

  assert.deepEqual(item.cashier, { id: 3, name: 'Ana' });
  assert.deepEqual(item.voidedBy, { id: 4, name: 'Luis' });
  assert.equal(item.voidReason, 'Cobro duplicado');
  assert.equal(item.voidedAt, '2026-11-12 10:00');
  assert.deepEqual(item.paymentMethods, ['cash', 'transfer']);
});
