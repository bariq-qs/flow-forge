import type { Knex } from 'knex'

export interface PaginationParams {
  page: number
  limit: number
}

export interface PaginationResult<T> {
  data: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export async function paginate<T>(
  query: Knex.QueryBuilder,
  { page, limit }: PaginationParams,
): Promise<PaginationResult<T>> {
  const offset = (page - 1) * limit

  const countQuery = query.clone().clearSelect().clearOrder().count('* as count')
  const [countRow] = await countQuery
  const total = Number((countRow as { count: string | number }).count)

  const data = await query.offset(offset).limit(limit) as T[]

  return {
    data,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  }
}

export function tenantScope(query: Knex.QueryBuilder, tenantId: string): Knex.QueryBuilder {
  return query.where('tenant_id', tenantId)
}

export function parsePagination(query: { page?: unknown; limit?: unknown }): PaginationParams {
  const page = Math.max(1, parseInt(String(query.page ?? '1'), 10) || 1)
  const limit = Math.min(100, Math.max(1, parseInt(String(query.limit ?? '20'), 10) || 20))
  return { page, limit }
}
