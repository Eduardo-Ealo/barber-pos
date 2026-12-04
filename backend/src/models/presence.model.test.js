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
      return { total: 3 };
    },
  },
};

const presenceModel = require('./presence.model');

test('heartbeats update only the authenticated user row', async () => {
  calls.length = 0;
  await presenceModel.recordHeartbeat(17);

  assert.match(calls[0].sql, /INSERT INTO user_presence \(user_id, last_seen_at\)/);
  assert.match(calls[0].sql, /ON DUPLICATE KEY UPDATE last_seen_at = NOW\(\)/);
  assert.deepEqual(calls[0].params, [17]);
});

test('online user queries enforce the two-minute window and active account scope', async () => {
  calls.length = 0;
  await presenceModel.findOnlineUsers({ search: 'Ana_%', limit: 20, offset: 0 });

  assert.match(calls[0].sql, /p\.last_seen_at >= DATE_SUB\(NOW\(\), INTERVAL 2 MINUTE\)/);
  assert.match(calls[0].sql, /u\.is_active = 1/);
  assert.match(calls[0].sql, /u\.role = 'superadmin' OR s\.is_active = 1/);
  assert.deepEqual(calls[0].params, ['%Ana!_!%%', '%Ana!_!%%', '%Ana!_!%%', '20', '0']);
});

test('terminating an online user invalidates tokens and removes the account from presence', async () => {
  calls.length = 0;
  await presenceModel.terminateOnlineUser(17);

  assert.match(calls[0].sql, /u\.token_version = u\.token_version \+ 1/);
  assert.match(calls[0].sql, /p\.last_seen_at = DATE_SUB\(NOW\(\), INTERVAL 3 MINUTE\)/);
  assert.match(calls[0].sql, /p\.last_seen_at >= DATE_SUB\(NOW\(\), INTERVAL 2 MINUTE\)/);
  assert.deepEqual(calls[0].params, [17]);
});

test('online user response contains only the requested identity and shop details', () => {
  const user = presenceModel.toPublicOnlineUser({
    id: 17,
    name: 'Ana',
    role: 'admin',
    barbershop_id: 8,
    barbershop_name: 'Barbería Centro',
    last_seen_at: '2026-12-05 10:30:00',
    email: 'ana@example.com',
  });

  assert.deepEqual(user, {
    id: 17,
    name: 'Ana',
    role: 'admin',
    barbershop: { id: 8, name: 'Barbería Centro' },
    lastSeenAt: '2026-12-05 10:30:00',
  });
});
