import type { FastifyReply, FastifyRequest } from 'fastify'
import { HTTP_STATUS } from './constant'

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

export function successResponse<T>(data: T, message = 'OK'): ApiResponse<T> {
  return { status: 'success', message, data }
}

export function paginationResponse<T>(
  data: T[],
  meta: PaginationMeta,
  message = 'OK',
): PaginatedResponse<T> {
  return { status: 'success', message, data, meta }
}

export function errorResponse(message: string): ApiResponse {
  return { status: 'error', message }
}

export function notFoundHandler(_req: FastifyRequest, reply: FastifyReply): void {
  reply.status(HTTP_STATUS.NOT_FOUND).send(errorResponse('Route not found'))
}

export function errorHandler(
  error: Error & { statusCode?: number; validation?: unknown[] },
  _req: FastifyRequest,
  reply: FastifyReply,
): void {
  const statusCode = error.statusCode ?? HTTP_STATUS.INTERNAL

  if (statusCode === HTTP_STATUS.UNPROCESSABLE || error.validation) {
    reply.status(HTTP_STATUS.BAD_REQUEST).send(errorResponse(error.message))
    return
  }

  reply.status(statusCode).send(errorResponse(error.message))
}
