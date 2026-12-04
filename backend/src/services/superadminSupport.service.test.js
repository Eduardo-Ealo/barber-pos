const test = require('node:test');
const assert = require('node:assert/strict');

const calls = [];
const setStub = (relativePath, exports) => {
  const resolvedPath = require.resolve(relativePath);
  require.cache[resolvedPath] = {
    id: resolvedPath,
    filename: resolvedPath,
    loaded: true,
    exports,
  };
};

const listStub = (name, result = { items: [], meta: { total: 0, summary: {} } }) => ({
  list: async (actorOrShopId, query) => {
    calls.push({ name, actorOrShopId, query });
    return result;
  },
});

setStub('../models/subscription.model', {
  findShopId: async (id) => (id === 17 ? { id } : null),
});
setStub('./saleList.service', listStub('sales'));
setStub('./cashRegister.service', listStub('cashRegisters'));
setStub('./appointment.service', listStub('appointments'));
setStub('./product.service', listStub('inventory'));
setStub('./user.service', listStub('team'));
setStub('./client.service', listStub('clients'));
setStub('./clock.service', { getShopNow: async () => '2026-12-04 10:00' });

const supportService = require('./superadminSupport.service');

test('support reads are scoped to the requested shop', async () => {
  calls.length = 0;
  await supportService.listSales(17, { from: '2026-12-01', to: '2026-12-04' });
  assert.equal(calls[0].name, 'sales');
  assert.equal(calls[0].actorOrShopId.barbershopId, 17);
  assert.equal(calls[0].actorOrShopId.role, 'admin');

  await supportService.listTeam(17, { page: 2 });
  assert.deepEqual(calls[1], { name: 'team', actorOrShopId: 17, query: { page: 2 } });
});

test('support cannot inspect a shop that does not exist', async () => {
  await assert.rejects(
    supportService.listClients(99, {}),
    (error) => error.statusCode === 404 && error.message === 'Barbería no encontrada'
  );
  assert.equal(calls.some((call) => call.name === 'clients'), false);
});
