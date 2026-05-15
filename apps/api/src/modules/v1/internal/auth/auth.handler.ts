import type { FastifyRequest, FastifyReply } from 'fastify'
import { signInSchema } from './auth.validation'
import { signIn, getMe } from './auth.repository'
import { successResponse, errorResponse } from '../../../../pkg/response'
import { HTTP_STATUS } from '../../../../pkg/constant'

export async function signInHandler(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  const parsed = signInSchema.safeParse(req.body)
  if (!parsed.success) {
    reply.status(HTTP_STATUS.BAD_REQUEST).send(errorResponse(parsed.error.issues[0].message))
    return
  }

  try {
    const tokens = await signIn(parsed.data)
    reply.status(HTTP_STATUS.OK).send(successResponse(tokens, 'Sign in successful'))
  } catch (err) {
    const error = err as Error & { statusCode?: number }
    reply.status(error.statusCode ?? HTTP_STATUS.INTERNAL).send(errorResponse(error.message))
  }
}

export async function meHandler(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  const profile = await getMe(req.user.sub)
  reply.send(successResponse(profile))
}

export async function signOutHandler(_req: FastifyRequest, reply: FastifyReply): Promise<void> {
  reply.send(successResponse(null, 'Signed out successfully'))
}
