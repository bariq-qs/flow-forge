import { db } from '../../../../config/database'
import { verifyPassword } from '../../../../pkg/hash'
import { signToken } from '../../../../pkg/jwt'
import { HTTP_STATUS } from '../../../../pkg/constant'
import type { SignInInput } from './auth.validation'
import type { AuthTokens, UserProfile } from './auth.interface'

interface UserRow {
  id: string
  email: string
  password_hash: string
  role: string
  tenant_id: string
  is_active: boolean
}

export async function signIn(input: SignInInput): Promise<AuthTokens> {
  let query = db('users').where('email', input.email).where('is_active', true)

  if (input.tenantSlug) {
    query = query
      .join('tenants', 'users.tenant_id', 'tenants.id')
      .where('tenants.slug', input.tenantSlug)
      .where('tenants.is_active', true)
      .select('users.*')
  }

  const user = await query.first<UserRow>()

  if (!user) {
    const err = new Error('Invalid email or password') as Error & { statusCode: number }
    err.statusCode = HTTP_STATUS.UNAUTHORIZED
    throw err
  }

  const valid = await verifyPassword(user.password_hash, input.password)
  if (!valid) {
    const err = new Error('Invalid email or password') as Error & { statusCode: number }
    err.statusCode = HTTP_STATUS.UNAUTHORIZED
    throw err
  }

  const accessToken = signToken({
    sub: user.id,
    tenantId: user.tenant_id,
    role: user.role as 'admin' | 'editor' | 'viewer',
  })

  return { accessToken }
}

export async function getMe(userId: string): Promise<UserProfile> {
  const user = await db('users')
    .where('id', userId)
    .where('is_active', true)
    .first<UserRow>()

  if (!user) {
    const err = new Error('User not found') as Error & { statusCode: number }
    err.statusCode = HTTP_STATUS.NOT_FOUND
    throw err
  }

  return {
    id: user.id,
    email: user.email,
    role: user.role,
    tenantId: user.tenant_id,
  }
}
