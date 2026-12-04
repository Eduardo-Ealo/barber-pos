const { getPagination, buildMeta } = require('../utils/pagination');
const { addDays } = require('../utils/datetime');
const saleListModel = require('../models/saleList.model');

const list = async (query) => {
  const { page, limit, date, from, to, ...filters } = query;
  const pagination = getPagination({ page, limit });

  let fromDate = date ?? from;
  let toDate = date ?? to;
  if (!fromDate) {
    toDate = new Date().toISOString().slice(0, 10);
    fromDate = addDays(toDate, -29);
  }

  const scope = {
    ...filters,
    fromDateTime: `${fromDate} 00:00:00`,
    toDateTime: `${addDays(toDate, 1)} 00:00:00`,
  };
  const [rows, total] = await Promise.all([
    saleListModel.findAllForAudit(scope, pagination),
    saleListModel.countForAudit(scope),
  ]);

  return {
    items: rows.map(saleListModel.toListItem),
    meta: { ...buildMeta(pagination, total), from: fromDate, to: toDate },
  };
};

module.exports = { list };
