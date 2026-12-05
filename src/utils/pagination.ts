export interface PaginationInput {
  page: number;
  limit: number;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function paginationArgs(input: PaginationInput): { skip: number; take: number } {
  return {
    skip: (input.page - 1) * input.limit,
    take: input.limit,
  };
}

export function paginationMeta(total: number, input: PaginationInput): PaginationMeta {
  return {
    page: input.page,
    limit: input.limit,
    total,
    totalPages: total === 0 ? 0 : Math.ceil(total / input.limit),
  };
}

export const paginatedResponse = <T>(data: T[], total: number, input: PaginationInput) => ({
  data,
  meta: paginationMeta(total, input),
});
