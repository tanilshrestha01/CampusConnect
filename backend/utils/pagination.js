export function parsePagination(query = {}, defaults = { page: 1, limit: 12, maxLimit: 50 }) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || defaults.page);
  const requestedLimit = Number.parseInt(query.limit, 10) || defaults.limit;
  const limit = Math.min(defaults.maxLimit, Math.max(1, requestedLimit));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

export function buildPaginatedResponse(items, total, { page, limit }) {
  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}
