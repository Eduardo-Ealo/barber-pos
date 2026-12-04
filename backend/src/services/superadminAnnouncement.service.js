const { withTransaction } = require('../config/db');
const notificationModel = require('../models/notification.model');
const superadminAuditModel = require('../models/superadminAudit.model');

const send = async (actor, { title, message }) =>
  withTransaction(async (conn) => {
    const result = await notificationModel.createForActiveAdmins({ title, message }, conn);
    const recipientCount = Number(result.affectedRows);

    await superadminAuditModel.insert(
      {
        actorId: actor.id,
        actorName: actor.name,
        action: 'announcement.sent',
        entityType: 'announcement',
        entityLabel: title,
        details: { message, recipientCount },
      },
      conn
    );

    return { recipientCount };
  });

module.exports = { send };
