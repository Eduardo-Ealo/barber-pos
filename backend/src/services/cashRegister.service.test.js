const test = require('node:test');
const assert = require('node:assert/strict');

const registerModelPath = require.resolve('../models/cashRegister.model');
require.cache[registerModelPath] = {
  id: registerModelPath,
  filename: registerModelPath,
  loaded: true,
  exports: {
    findOpenByShop: async () => ({
      id: 42,
      status: 'open',
      opened_by: 1,
      closed_by: null,
      opening_amount: 100,
      expected_amount: null,
      counted_amount: null,
      difference: null,
      notes: null,
      closing_notes: null,
      opened_at: '2026-12-04 18:00:00',
      closed_at: null,
      opener_name: 'Admin',
      closer_name: null,
    }),
    toBaseRegister: (row) => ({
      id: row.id,
      status: row.status,
      openedAt: row.opened_at.slice(0, 16),
      openedBy: { id: row.opened_by, name: row.opener_name },
      openingAmount: row.opening_amount,
      notes: row.notes,
    }),
    sumSales: async () => ({ sales_count: 2, total: 250, tips: 0 }),
    sumPaymentsByMethod: async () => [{ method: 'cash', total: 250 }],
    sumMovements: async () => [],
    sumServicesByBarber: async () => [
      {
        barber_id: 7,
        barber_name: 'Carlos',
        description: 'Corte',
        quantity: 2,
        total: 100,
        commission_total: 20,
      },
      {
        barber_id: 7,
        barber_name: 'Carlos',
        description: 'Barba',
        quantity: 1,
        total: 50,
        commission_total: 10,
      },
      {
        barber_id: 8,
        barber_name: 'Luis',
        description: 'Corte',
        quantity: 1,
        total: 100,
        commission_total: 20,
      },
    ],
  },
};

const cashRegisterService = require('./cashRegister.service');

test('open register summary groups services and totals by barber', async () => {
  const result = await cashRegisterService.getCurrent({
    id: 1,
    role: 'admin',
    barbershopId: 3,
  });

  assert.deepEqual(result.barberWork, [
    {
      barberId: 7,
      barberName: 'Carlos',
      serviceCount: 3,
      services: [
        { name: 'Corte', quantity: 2, total: 100, commission: 20 },
        { name: 'Barba', quantity: 1, total: 50, commission: 10 },
      ],
      serviceTotal: 150,
      commissionTotal: 30,
    },
    {
      barberId: 8,
      barberName: 'Luis',
      serviceCount: 1,
      services: [{ name: 'Corte', quantity: 1, total: 100, commission: 20 }],
      serviceTotal: 100,
      commissionTotal: 20,
    },
  ]);
});

test('cashiers can see service totals but not barber commissions', async () => {
  const result = await cashRegisterService.getCurrent({
    id: 2,
    role: 'cashier',
    barbershopId: 3,
  });

  assert.equal(result.barberWork[0].serviceTotal, 150);
  assert.equal('commissionTotal' in result.barberWork[0], false);
  assert.equal('commission' in result.barberWork[0].services[0], false);
});
