const { getPagination, buildMeta } = require('../utils/pagination');
const presenceModel = require('../models/presence.model');
const AppError = require('../utils/AppError');

const heartbeat = (userId) => presenceModel.recordHeartbeat(userId);

const listOnlineUsers = async (query) => {
  const { page, limit, search } = query;
  const pagination = getPagination({ page, limit });
  const [rows, total, onlineCount] = await Promise.all([
    presenceModel.findOnlineUsers({ ...pagination, search }),
    presenceModel.countOnlineUsers(search),
    presenceModel.countAllOnlineUsers(),
  ]);

  return {
    items: rows.map(presenceModel.toPublicOnlineUser),
    meta: { ...buildMeta(pagination, total), onlineCount },
  };
};

const terminateOnlineUser = async (userId) => {
  const result = await presenceModel.terminateOnlineUser(userId);
  if (result.affectedRows === 0) {
    throw AppError.conflict('El usuario ya no está en línea. Actualiza la lista e inténtalo de nuevo');
  }
};

module.exports = { heartbeat, listOnlineUsers, terminateOnlineUser };
