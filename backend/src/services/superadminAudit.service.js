const { getPagination, buildMeta } = require('../utils/pagination');
const superadminAuditModel = require('../models/superadminAudit.model');

const list = async (filters) => {
  const pagination = getPagination(filters);
  const result = await superadminAuditModel.list({
    ...pagination,
    search: filters.search,
    action: filters.action,
  });
  return {
    items: result.items,
    meta: buildMeta(pagination, result.total),
  };
};

module.exports = { list };
