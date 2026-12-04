const test = require('node:test');
const assert = require('node:assert/strict');

const auditCalls = [];
const transactionConnection = {};
const dbPath = require.resolve('../config/db');
require.cache[dbPath] = {
  id: dbPath,
  filename: dbPath,
  loaded: true,
  exports: {
    withTransaction: (callback) => callback(transactionConnection),
  },
};

const notificationPath = require.resolve('../models/notification.model');
require.cache[notificationPath] = {
  id: notificationPath,
  filename: notificationPath,
  loaded: true,
  exports: {
    createForActiveAdmins: async (_announcement, conn) => {
      assert.equal(conn, transactionConnection);
      return { affectedRows: 4 };
    },
  },
};

const auditPath = require.resolve('../models/superadminAudit.model');
require.cache[auditPath] = {
  id: auditPath,
  filename: auditPath,
  loaded: true,
  exports: {
    insert: async (entry, conn) => auditCalls.push({ entry, conn }),
  },
};

const announcementService = require('./superadminAnnouncement.service');

test('sending an announcement returns recipient count and writes an audit record atomically', async () => {
  auditCalls.length = 0;
  const result = await announcementService.send(
    { id: 1, name: 'Superadmin' },
    { title: 'Aviso', message: 'Mensaje importante' }
  );

  assert.deepEqual(result, { recipientCount: 4 });
  assert.deepEqual(auditCalls, [
    {
      entry: {
        actorId: 1,
        actorName: 'Superadmin',
        action: 'announcement.sent',
        entityType: 'announcement',
        entityLabel: 'Aviso',
        details: { message: 'Mensaje importante', recipientCount: 4 },
      },
      conn: transactionConnection,
    },
  ]);
});
