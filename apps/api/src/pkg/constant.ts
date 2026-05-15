export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  UNPROCESSABLE: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL: 500,
} as const

export type Role = 'admin' | 'editor' | 'viewer'

export const ROLES: Record<Role, Role> = {
  admin: 'admin',
  editor: 'editor',
  viewer: 'viewer',
}

export type TriggerType = 'manual' | 'schedule' | 'webhook'

export const TRIGGER_TYPES: Record<TriggerType, TriggerType> = {
  manual: 'manual',
  schedule: 'schedule',
  webhook: 'webhook',
}
