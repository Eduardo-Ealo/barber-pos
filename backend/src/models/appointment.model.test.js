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

const appointmentModel = require('./appointment.model');

test('appointment queries support all statuses without changing the default status filter', async () => {
  calls.length = 0;
  await appointmentModel.findAll({ barbershopId: 11, status: 'all' }, { limit: 20, offset: 0 });
  const allStatusesWhere = calls[0].sql.split('WHERE')[1].split('ORDER BY')[0];
  assert.doesNotMatch(allStatusesWhere, /a\.status/);

  calls.length = 0;
  await appointmentModel.findAll({ barbershopId: 11 }, { limit: 20, offset: 0 });
  const defaultWhere = calls[0].sql.split('WHERE')[1].split('ORDER BY')[0];
  assert.match(defaultWhere, /a\.status IN \('pending', 'confirmed'\)/);
});

test('appointment client birthday status uses the barbershop current date, not birth year', () => {
  const appointment = appointmentModel.toPublicAppointment(
    {
      id: 21,
      status: 'pending',
      start_at: '2026-12-04 10:00:00',
      end_at: '2026-12-04 11:00:00',
      client_id: 17,
      client_name: 'Ana',
      client_phone: '3001234567',
      birth_date: '1990-12-04',
      barber_id: 8,
      barber_name: 'Luis',
      created_at: '2026-12-01 09:00:00',
    },
    [],
    { showPrices: false, today: '2026-12-04' }
  );

  assert.equal(appointment.client.birthdayToday, true);
});
