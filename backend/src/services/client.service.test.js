const test = require('node:test');
const assert = require('node:assert/strict');

const stub = (relativePath, exports) => {
  const resolvedPath = require.resolve(relativePath);
  require.cache[resolvedPath] = {
    id: resolvedPath,
    filename: resolvedPath,
    loaded: true,
    exports,
  };
};

const clients = [
  { id: 1, name: 'Ana', birth_date: '1990-12-04' },
  { id: 2, name: 'Luis', birth_date: '1985-12-05' },
  { id: 3, name: 'Marta', birth_date: null },
];

stub('../models/client.model', {
  toPublicClient: (row) => ({ id: row.id, name: row.name, birthDate: row.birth_date }),
  findAll: async () => clients,
  count: async () => clients.length,
});
stub('../services/clock.service', { getShopNow: async () => '2026-12-04 10:00' });

const clientService = require('./client.service');

test('client birthday alerts compare month and day against the shop date', async () => {
  const result = await clientService.list(8, {});

  assert.deepEqual(
    result.items.map(({ birthdayToday }) => birthdayToday),
    [true, false, false]
  );
});
