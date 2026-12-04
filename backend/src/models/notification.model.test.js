const test = require('node:test');
const assert = require('node:assert/strict');

const calls = [];
const dbPath = require.resolve('../config/db');
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    query: async (sql, params, conn) => {
      calls.push({ sql, params, conn });
      return { affectedRows: 2 };
    },
    queryOne: async () => null,
  },
};

const notificationModel = require('./notification.model');

test('announcements are inserted only for admins of active shops', async () => {
  calls.length = 0;
  const connection = {};
  const result = await notificationModel.createForActiveAdmins(
    { title: 'Aviso', message: 'Mensaje para administradores' },
    connection
  );

  assert.match(calls[0].sql, /SELECT u\.barbershop_id, u\.id, 'announcement'/);
  assert.match(calls[0].sql, /u\.role = 'admin' AND u\.is_active = 1 AND s\.is_active = 1/);
  assert.deepEqual(calls[0].params, ['Aviso', 'Mensaje para administradores']);
  assert.equal(calls[0].conn, connection);
  assert.equal(result.affectedRows, 2);
});
