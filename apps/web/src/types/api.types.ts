export interface ApiResponse<T = unknown> {
  status: 'success' | 'error'
  message: string
  data?: T
}

export interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  meta: PaginationMeta
}
