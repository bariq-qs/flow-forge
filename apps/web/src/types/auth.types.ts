export interface UserProfile {
  id: string
  email: string
  role: string
  tenantId: string
}

export interface AuthTokens {
  accessToken: string
}

export type Role = 'admin' | 'editor' | 'viewer'
