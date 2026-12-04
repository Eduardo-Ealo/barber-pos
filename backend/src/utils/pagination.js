const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 20;

const getPagination = ({ page = DEFAULT_PAGE, limit = DEFAULT_LIMIT } = {}) => ({
  page,
  limit,
  offset: (page - 1) * limit,
});

const buildMeta = ({ page, limit }, total) => ({
  page,
  limit,
  total,
  totalPages: Math.ceil(total / limit),
});

module.exports = { getPagination, buildMeta };