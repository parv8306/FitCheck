export const DEFAULT_PAGE_SIZE = 24;
export const MAX_PAGE_SIZE = 100;

export function parsePagination(query, { defaultLimit = DEFAULT_PAGE_SIZE } = {}) {
  const page = Math.max(1, parseInt(String(query.page || "1"), 10) || 1);
  const rawLimit = parseInt(String(query.limit || query.take || defaultLimit), 10);
  const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, rawLimit || defaultLimit));
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

export function paginationMeta(page, limit, total) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    page,
    limit,
    total,
    totalPages,
    hasMore: page < totalPages,
  };
}
