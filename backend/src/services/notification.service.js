const notificationModel = require('../models/notification.model');
const userModel = require('../models/user.model');

const list = (actor, limit) =>
  notificationModel.listForUser({
    barbershopId: actor.barbershopId,
    userId: actor.id,
    limit,
  });

const markRead = (actor, id) =>
  notificationModel.markRead(id, actor.barbershopId, actor.id);

const markAllRead = (actor) =>
  notificationModel.markAllRead(actor.barbershopId, actor.id);

const createForShop = async (
  conn,
  { barbershopId, excludeUserId = null, type, title, message, appointmentId }
) => {
  const userIds = await userModel.findActiveIdsByShop(barbershopId, { excludeUserId }, conn);
  await notificationModel.createForUsers(
    { barbershopId, type, title, message, appointmentId },
    userIds,
    conn
  );
};

const createForAdmins = async (conn, { barbershopId, type, title, message }) => {
  const userIds = await userModel.findActiveAdminIdsByShop(barbershopId, conn);
  await notificationModel.createForUsers({ barbershopId, type, title, message }, userIds, conn);
};

module.exports = { list, markRead, markAllRead, createForShop, createForAdmins };
