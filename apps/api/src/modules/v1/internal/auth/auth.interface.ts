export interface SignInBody {
  email: string
  password: string
  tenantSlug?: string
}

export interface AuthTokens {
  accessToken: string
}

export interface UserProfile {
  id: string
  email: string
  role: string
  tenantId: string
}
