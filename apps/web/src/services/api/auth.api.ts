import { apiClient } from './client'
import type { ApiResponse } from '../../types/api.types'
import type { AuthTokens, UserProfile } from '../../types/auth.types'

export async function signIn(
  email: string,
  password: string,
  tenantSlug?: string,
): Promise<AuthTokens> {
  const res = await apiClient.post<ApiResponse<AuthTokens>>('/v1/auth/signin', {
    email,
    password,
    ...(tenantSlug ? { tenantSlug } : {}),
  })
  return res.data.data!
}

export async function getMe(): Promise<UserProfile> {
  const res = await apiClient.get<ApiResponse<UserProfile>>('/v1/auth/me')
  return res.data.data!
}

export async function signOut(): Promise<void> {
  await apiClient.post('/v1/auth/signout')
}
